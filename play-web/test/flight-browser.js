import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']})
const errors=[]
async function mount(touch){
  const page=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1320,height:800},hasTouch:touch,isMobile:touch})
  page.setDefaultTimeout(6500)
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
  await page.waitForSelector('#loading',{state:'hidden'})
  const art=await page.evaluate(async()=>{
    const {vessel,shipNames}=await import('./flight.js')
    const {cabin}=await import('./art/cabin.js')
    const images=shipNames.map((_,i)=>vessel(i))
    const silhouette=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.filter((_,j)=>j%4===3).join(',')
    return {
      hulls:new Set(images.map(silhouette)).size,
      decks:new Set(images.map((_,i)=>cabin(i).toDataURL())).size,
      animated:images.every((c,i)=>c.toDataURL()!==vessel(i,2).toDataURL()),
      retract:images.every((c,i)=>silhouette(c)!==silhouette(vessel(i,0,0)))
    }
  })
  assert.deepEqual(art,{hulls:7,decks:7,animated:true,retract:true})
  await page.evaluate(async()=>{
    await document.fonts.ready
    const {Game,newGame}=await import('./game.js')
    const {flight}=await import('./flight.js')
    // Drive only this fixture's animation frames with a predictable clock.
    const native=window.requestAnimationFrame.bind(window)
    let step,clock=performance.now()
    const schedule=fn=>{step=fn;return 0}
    window.fly=ms=>{
      window.requestAnimationFrame=schedule
      try{
        for(let i=0;i<ms;i+=20)step(clock+=Math.min(20,ms-i))
      }finally{window.requestAnimationFrame=native}
    }
    const game=new Game(newGame(413))
    game.s.r=1
    game.s.journey.step=(await import('./kingdoms.js')).engineStep
    game.s.progress[0].boss=true
    game.s.gear.warp=1
    game.s.inOrbit=true
    game.s.shipIndex=6
    game.s.fleet.push(6)
    game.s.upgrades.plating=3
    window.prize=()=>[game.s.bag.coin,game.s.money.darkMatter]
    window.requestAnimationFrame=schedule
    flight(game,()=>{})
    window.requestAnimationFrame=native
    window.fly(100)
  })
  return page
}
try{
  const page=await mount(false)
  assert.equal(await page.locator('.flight-cells i').count(),14)
  const fly=ms=>page.evaluate(ms=>window.fly(ms),ms)
  const shot=name=>page.screenshot({path:'test-results/'+name+'.png'})
  const hold=async(k,ms)=>{await page.keyboard.down(k);await fly(ms);await page.keyboard.up(k)}
  await page.keyboard.down('Space')
  await fly(2300)
  await shot('dogfight')
  await fly(14000)
  await page.keyboard.up('Space')
  await shot('board')
  assert.equal(await page.locator('.flight-title').textContent(),'Pirates disabled')
  await page.getByText('Board',{exact:true}).click()
  assert.equal(await page.locator('.flight-cells i').count(),5)
  await page.keyboard.down('Space')
  await hold('w',600)
  await hold('d',1650)
  await shot('raid')
  await hold('s',1100)
  await hold('d',1800)
  await hold('w',500)
  await page.keyboard.up('Space')
  await shot('pirate-loot')
  assert.equal(await page.locator('.flight-title').textContent(),'Treasury secured')
  const payout=await page.evaluate(()=>window.prize())
  assert.ok(payout[0]>24&&payout[1]===1)
  await fly(2500)
  await page.getByText('Land',{exact:true}).click()
  assert.deepEqual(await page.evaluate(()=>window.prize()),payout)
  assert.equal(await page.locator('.flight').count(),0)
  const phone=await mount(true)
  await phone.locator('.flight-dash').tap()
  await phone.evaluate(()=>window.fly(100))
  await phone.screenshot({path:'test-results/flight-mobile.png'})
  await phone.locator('.flight-skip').tap()
  assert.deepEqual(await phone.evaluate(()=>window.prize()),[24,0])
  for(const p of [page,phone]){
    await p.evaluate(async()=>{
      const {newGame}=await import('./game.js')
      const s=newGame(413)
      Object.assign(s.bag,{coin:7500,crystal:80})
      localStorage.setItem('emberwake:slot:1',JSON.stringify(s))
    })
    await p.reload()
    const press=name=>{
      const button=p.getByRole('button',{name,exact:true})
      return p===phone?button.tap():button.click()
    }
    await press('Continue')
    await p.keyboard.press('n')
    await press('Ships')
    await press('Preview Aurelia')
    const shot=name=>p.screenshot({path:'test-results/'+name+(p===phone?'-mobile':'')+'.png'})
    await shot('hangar')
    await press('View cabin')
    await shot('hangar-cabin')
    assert.equal(await p.locator('.flight-card').count(),7)
    assert.ok(await p.locator('#panel .body').evaluate(n=>n.scrollWidth<=n.clientWidth+1))
    await press('Buy Aurelia')
    const save=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('emberwake:slot:1')))
    assert.equal((await save()).shipIndex,6)
    await press('Preview Brindle')
    assert.equal(await p.getByRole('button',{name:'Buy Brindle'}).isDisabled(),true)
    await press('Preview Moth')
    await press('Select Moth')
    assert.equal((await save()).shipIndex,0)
    assert.deepEqual((await save()).fleet,[0,6])
  }
  assert.deepEqual(errors,[])
  console.log('Intercept, boarding, treasury, landing and mobile skip passed.')
}finally{await browser.close()}
