import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']})
const errors=[]
async function mount(touch){
  const page=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1320,height:800},hasTouch:touch,isMobile:touch})
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
  await page.waitForSelector('#loading',{state:'hidden'})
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
  assert.deepEqual(errors,[])
  console.log('Intercept, boarding, treasury, landing and mobile skip passed.')
}finally{await browser.close()}
