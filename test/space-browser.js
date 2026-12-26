import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { newGame } from '../public/game.js'

const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM||undefined,
  args:['--enable-unsafe-swiftshader']
})
const errors=[]
const key='emberwake:slot:1'
const saved=page=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
const button=(page,name)=>page.getByRole('button',{name,exact:true})
const shot=(page,name)=>page.screenshot({path:'test-results/space-'+name+'.png'})

async function play(touch){
  const page=await browser.newPage({
    viewport:touch?{width:844,height:390}:{width:1320,height:800},
    hasTouch:touch,isMobile:touch
  })
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
  page.setDefaultTimeout(20000)
  const press=locator=>touch?locator.tap():locator.click()
  const save=newGame(413)
  save.bag.coin=220
  await page.addInitScript(([k,save])=>{
    localStorage.setItem(k,JSON.stringify(save))
    localStorage.setItem('ember:muted','true')
  },[key,save])
  await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
  await page.waitForSelector('#loading',{state:'hidden'})
  await page.evaluate(()=>document.fonts.ready)
  await press(page.getByText('Continue',{exact:true}))
  async function launch(){
    if(touch){
      await button(page,'Backpack (B)').tap()
      await page.getByText('Ships',{exact:true}).tap()
    }else await page.keyboard.press('l')
    await press(button(page,'Free flight'))
    await page.locator('.voyageScene').waitFor()
  }
  const command=name=>button(page.locator('.voyageCommands'),name)
  const use=pattern=>press(page.locator('.voyageUse').filter({hasText:pattern}))
  const destination=id=>press(page.locator('[data-destination="'+id+'"]'))
  await launch()
  await page.locator('.voyageUse').filter({hasText:'Copper Ring'}).waitFor()
  await shot(page,touch?'mobile':'orbit')
  if(touch){
    await command('Chart').tap()
    await shot(page,'mobile-chart')
    await destination('rock0')
    await use(/Mine.*Glass seam/)
  }else await page.keyboard.down('Space')
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).space?.glass===1,key)
  if(!touch)await page.keyboard.up('Space')
  const mined=await saved(page)
  assert.equal(mined.bag.ore,save.bag.ore+1)
  if(touch)await command('Ship').tap()
  else await page.keyboard.press('b')
  const panel=page.locator('.voyagePanel')
  await press(button(panel,'Decor'))
  await press(button(panel,'Buy Moon garden'))
  await button(panel,'Store Moon garden').waitFor()
  await shot(page,touch?'mobile-decor':'decor')
  await press(button(panel,'Resume flight'))
  if(!touch){
    await page.keyboard.press('m')
    await shot(page,'chart')
    await destination('planet0')
    await use(/Land/)
    await page.locator('.voyageTitle').filter({hasText:'Survey 0/3'}).waitFor()
    await shot(page,'survey')
    assert.equal((await saved(page)).space.location,'planet0')
    await command('Launch').click()
  }
  await press(command('Return'))
  await page.locator('.voyage').waitFor({state:'detached'})
  const after=await saved(page)
  for(const field of ['i','j','r','inside'])assert.equal(after[field],mined[field])
  assert.equal(after.space.location,'')
  assert.ok(after.space.fuel<100&&after.space.engine<100)
  assert.ok(after.bag.coin<mined.bag.coin)
  assert.equal(after.space.decor,1)
  await launch()
  await press(command('Chart'))
  await panel.waitFor()
  assert.equal(await panel.locator('[data-destination="rock0"]').count(),0)
  await press(button(panel,'Resume flight'))
  await press(command('Return'))
  assert.equal((await saved(page)).space.glass,1)
  await page.close()
}

try{
  await play(false)
  await play(true)
  assert.deepEqual(errors,[])
  console.log('Free flight, autopilot, mining, decor, survey landing, return and touch controls passed.')
}finally{await browser.close()}
