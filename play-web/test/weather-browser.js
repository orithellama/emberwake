// Run against npm start. Use private saves in Playwright and sample the
// ordinary forecast clock so the gallery never needs a forced weather mode.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium,webkit} from 'playwright'
import {Game,newGame} from '../public/game.js'
import {campaign} from '../public/kingdoms.js'
import {enterPlanet} from '../public/frontier.js'
import {Expedition} from '../public/space.js'
import {conditions,outlook,skyIcon} from '../public/forecast.js'
import {forecastLabel,weather} from '../public/climate.js'

const url=process.env.GAME_URL||'http://127.0.0.1:4281/'
const folder='test-results/'+(process.env.WEBKIT?'webkit-':'')+'weather'
const scenes=[
  ['rain',[3,0,4,-116],c=>c.sky==='rain'&&c.intensity<.34],
  ['lightning',[4,0,56,104],c=>c.storm==='Thunderstorm'],
  ['dust',[0,6,11,10],c=>c.storm==='Dust storm'],
  ['snow',[1,1,56,0],c=>c.storm==='Blizzard',1],
  ['solar',[-1,1,0,20],c=>c.storm==='Solar flare',10],
  ['mist',[-1,1,0,20],c=>c.sky==='mist'&&!c.storm,7],
  ['cinders',[1,1,32,0],c=>c.storm==='Cinder storm',null,1],
  ['sea',[1,0,-90,30],c=>c.storm==='Gale'&&c.effect==='sea',0],
  ['ion',[1,0,-90,30],c=>c.storm==='Ion storm',15]
]

function moment([id,point,match,frontier,r=0]){
  let game=new Game({...newGame(413),r})
  const {s}=game
  if(Number.isInteger(frontier)){
    s.journey.step=campaign.length
    s.gear.warp=1
    s.progress[0].boss=true
    s.inOrbit=true
    const run=new Expedition(game)
    s.space.kit.mask=true
    assert.ok(enterPlanet(s,run.bodies.find(o=>o.id==='planet'+frontier)))
    game=new Game(s)
  }
  game.jump(...point)
  s.adventure.water=0
  // Prefer daylight and the middle of a forecast, away from a transition.
  for(let day=0;day<80;day++){
    s.minutes=day*1440+540
    const {hazard,start}=conditions(s)
    const middle=s.minutes+(hazard?2*(start+10):180)
    s.minutes=middle
    if(!match(conditions(s)))continue
    if(id==='lightning'||id==='ion'){
      // Catch the first frame of a distant bolt in the middle of the storm.
      while(s.minutes<middle+42&&!(conditions(s).lightning?.age<.063))s.minutes+=.125
      assert.ok(conditions(s).lightning?.age<.063)
    }
    const c=conditions(s)
    assert.equal(c.sky,weather(s))
    assert.ok(c.wind>=0&&c.wind<=1&&c.intensity>=0&&c.intensity<=1&&Math.abs(c.direction)===1)
    return {id,s,c,place:game.w.name,label:forecastLabel(s)}
  }
  assert.fail('No suitable weather found for '+id)
}

const samples=scenes.map(moment)
const engine=process.env.WEBKIT?webkit:chromium
await mkdir(folder,{recursive:true})
const browser=await engine.launch({executablePath:process.env.WEBKIT||process.env.CHROMIUM,
  args:engine===chromium?['--enable-unsafe-swiftshader']:[]})
const errors=[]
async function open(mobile=false){
  const page=await browser.newPage({isMobile:mobile,hasTouch:mobile,serviceWorkers:'block',
    viewport:mobile?{width:844,height:390}:{width:1152,height:648}})
  page.setDefaultTimeout(10000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  return page
}
async function play({s,id,label},mobile){
  const page=await open(mobile)
  await page.addInitScript(s=>{
    localStorage.setItem('emberwake:slot:1',JSON.stringify(s))
    localStorage.setItem('ember:muted','true')
  },s)
  await page.goto(url)
  const click=button=>mobile?button.tap():button.click()
  await click(page.getByRole('button',{name:'Continue',exact:true}))
  await page.locator('#landing').waitFor({state:'hidden'})
  assert.ok((await page.locator('#region').getAttribute('title')).includes(label),label)
  const skies=outlook(s)
  const hour=Math.floor(s.minutes/60)%24,night=hour<6||hour>=19
  assert.equal(await page.locator('#clock i').getAttribute('data-icon'),night?'moon':'sun')
  await click(page.locator('#clock'))
  const details=page.locator('#clockDetails')
  await details.waitFor()
  assert.equal(await details.locator('#weatherIcon').getAttribute('data-icon'),skyIcon(skies[0],night))
  assert.equal(await details.locator('#forecast').textContent(),label)
  await click(page.locator('#clock'))
  await details.waitFor({state:'hidden'})
  assert.equal(await page.locator('#buff').innerText(),skies[0].storm)
  await page.screenshot({path:folder+'/'+id+'-play.png'})
  await page.keyboard.press('x')
  const panel=page.locator('.survivalBook')
  const card=panel.locator('[data-entry="weather"]')
  await card.getByText(label,{exact:true}).waitFor()
  await click(card)
  const rows=panel.locator('.skyRow')
  assert.equal(await rows.count(),3)
  for(const [i,entry] of skies.entries()){
    const row=rows.nth(i)
    assert.equal(await row.locator('span').innerText(),entry.time)
    assert.ok((await row.innerText()).includes(entry.name),entry.name)
    assert.equal(await row.locator('canvas').count(),1)
    if(entry.hazard)assert.ok((await row.innerText()).includes(entry.ends),entry.ends)
  }
  await page.screenshot({path:folder+'/'+id+'-outlook.png'})
  const overflow=await panel.locator('.skyRow,.pageText,.pageList,[data-entry="weather"]').evaluateAll(nodes=>
    nodes.filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className))
  assert.deepEqual(overflow,[])
  const gear=id==='lightning'?'suit':'mantle'
  await click(panel.getByRole('button',{name:/^View /}))
  await panel.locator('[data-entry="'+gear+'"][aria-pressed="true"]').waitFor()
  await click(page.getByRole('button',{name:'Needs',exact:true}))
  await click(panel.locator('[data-entry="thirst"]'))
  const refill=panel.getByRole('button',{name:'Refill flask',exact:true})
  await page.screenshot({path:folder+'/'+id+'-survival.png'})
  if(id==='lightning'){
    assert.match(await panel.innerText(),/Rain · Refill here/)
    await click(refill)
    await panel.getByText('3 / 3 drinks',{exact:true}).waitFor()
  }else assert.ok(await refill.isDisabled(),'A solar flare must not refill an empty flask')
  await page.close()
}

async function gallery(){
  const page=await open()
  // Use the normal View and both of its layers, replacing only the title
  // screen and animation loop to capture sub-second lightning consistently.
  await page.route('**/main.js',route=>route.fulfill({body:'',contentType:'text/javascript'}))
  await page.goto(url)
  const images=await page.evaluate(async samples=>{
    const [{View},{Game},{conditions},{weatherFX}]=await Promise.all([
      import('./view.js'),import('./game.js'),import('./forecast.js'),import('./climate.js')])
    await document.fonts.load('22px Jersey')
    localStorage.setItem('ember:quality','3')
    localStorage.setItem('ember:adaptive','off')
    const view=new View()
    function canvas(width,height){
      const ctx=Object.assign(document.createElement('canvas'),{width,height}).getContext('2d')
      ctx.imageSmoothingEnabled=false
      return ctx
    }
    const out=canvas(1152,648),sheet=canvas(1728,1080),fx=canvas(view.w,view.h)
    sheet.fillStyle='#211931'
    sheet.fillRect(0,0,1728,1080)
    sheet.font='22px Jersey'
    const frames={}
    for(const [k,{id,s,c,place}] of samples.entries()){
      const game=new Game(s)
      game.time=2.5
      const now=conditions(game.s)
      if(now.name!==c.name||now.lightning?.id!==c.lightning?.id)throw Error('Forecast changed on load for '+id)
      view.render(game)
      out.drawImage(view.stage.canvas,0,0,1152,648)
      out.drawImage(view.layer,0,0,1152,648)
      frames[id]=out.canvas.toDataURL()
      const x=k%3*576,y=Math.floor(k/3)*360
      sheet.drawImage(out.canvas,x,y,576,324)
      sheet.fillStyle='#ffe58c'
      sheet.fillText(now.name,x+12,y+348)
      sheet.fillStyle='#7bf4dc'
      sheet.textAlign='right'
      sheet.fillText(place,x+564,y+348)
      sheet.textAlign='left'
      // Check the weather layer alone so swaying trees and NPCs cannot
      // accidentally satisfy the animation check.
      const layer=()=>{
        fx.clearRect(0,0,view.w,view.h)
        weatherFX(fx,game,view.w,view.h,3)
        return fx.canvas.toDataURL()
      }
      const first=layer()
      if(id==='lightning'||id==='ion'){
        const pixels=fx.getImageData(0,0,view.w,Math.floor(view.h/3)).data
        let bright=0
        for(let i=0;i<pixels.length;i+=4){
          if(pixels[i]>205&&pixels[i+1]>225&&pixels[i+2]>235&&pixels[i+3]>180)bright++
        }
        if(bright<20)throw Error('Missing visible lightning fork over '+place)
      }
      game.time+=.35
      game.s.minutes+=.7
      if(first===layer())throw Error('No visible weather motion for '+id)
    }
    return {...frames,gallery:sheet.canvas.toDataURL()}
  },samples)
  for(const [id,url] of Object.entries(images)){
    const data=Buffer.from(url.split(',')[1],'base64')
    assert.ok(data.length>18000,'Missing scenery in '+id)
    await writeFile(folder+'/'+id+'.png',data)
  }
  await page.close()
}
try{
  await gallery()
  for(const sample of samples)if(['lightning','solar'].includes(sample.id))await play(sample,sample.id==='solar')
  assert.deepEqual(errors,[])
  console.log('Regional forecasts, flask, animated weather and lightning passed. See '+folder+'/gallery.png')
}finally{await browser.close()}
