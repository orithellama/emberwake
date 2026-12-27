// Render the same streets and sprite frames at fixed times for art review.
import {chromium,webkit} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const folder='test-results/'+(process.env.WEBKIT?'webkit-':'')+'architecture'
const url=process.env.GAME_URL||'http://127.0.0.1:4281/'
await mkdir(folder,{recursive:true})
const engine=process.env.WEBKIT?webkit:chromium
const browser=await engine.launch({executablePath:process.env.WEBKIT||process.env.CHROMIUM||undefined,
  args:engine===chromium?['--enable-unsafe-swiftshader']:[]})
try{
  const errors=[]
  const page=await browser.newPage({viewport:{width:1152,height:648}})
  page.on('pageerror',e=>errors.push(e.message))
  await page.route(url,async route=>{
    const response=await route.fetch()
    const body=(await response.text()).replace('<script type="module" src="./main.js"></script>','')
    await route.fulfill({response,body})
  })
  await page.goto(url)
  const sheets=await page.evaluate(async()=>{
    const {wikiArt}=await import('./wiki-art.js')
    const result=[]
    for(const buildings of [['inn','forge','bakery','library','guild','chapel','bank'],['tower','market','house','gate','palace','spire']]){
      const sheet=document.createElement('canvas')
      const stride=buildings.includes('palace')?129:99
      sheet.width=stride*buildings.length*2;sheet.height=4*214
      const c=sheet.getContext('2d')
      c.imageSmoothingEnabled=false
      c.scale(2,2)
      for(let r=0;r<4;r++){
        const base=107*r+99
        c.fillStyle=['#b5646a','#8f4759','#94a8be','#474565'][r]
        c.fillRect(0,107*r,sheet.width/2,107)
        for(const [i,id] of buildings.entries()){
          const img=wikiArt(id,r,r)
          const scale=Math.min(1,99/img.height,(stride-2)/img.width)
          const w=Math.round(img.width*scale),h=Math.round(img.height*scale)
          c.drawImage(img,i*stride+Math.floor((stride-w)/2),base-h,w,h)
        }
      }
      result.push(sheet.toDataURL())
    }
    return result
  })
  for(const [i,data] of sheets.entries())await writeFile(folder+'/buildings-'+i+'.png',Buffer.from(data.split(',')[1],'base64'))
  if(!process.env.SHEET_ONLY){
    await page.evaluate(async()=>{
      const [{View},{Game,newGame}]=await Promise.all([import('./view.js'),import('./game.js')])
      await document.fonts.load('22px Jersey')
      localStorage.setItem('ember:adaptive','off')
      document.querySelector('#landing').hidden=true
      document.querySelector('#hud').hidden=true
      document.querySelector('#loading').hidden=true
      const view=new View()
      window.paint=(minutes,i,j,x,y,r,quality)=>{
        const s=newGame(21)
        localStorage.setItem('ember:quality',String(quality))
        view.updateSize()
        Object.assign(s,{r,i,j,x,y,minutes})
        const game=new Game(s)
        game.time=1.6
        view.render(game,true)
        const lamps=game.zone.objects.filter(o=>o.kind==='lantern')
        const overlap=lamps.some((a,i)=>lamps.slice(i+1).some(b=>Math.abs(a.x-b.x)<20&&Math.abs(a.y-b.y)<25))
        return {doors:game.zone.objects.filter(o=>o.doorway).map(o=>o.kind),overlap,quality:view.quality}
      }
    })
    for(const [name,...args] of [
      ['haven',620,0,-1,-70,-68,0,2],
      ['evening',1145,0,-1,-70,-68,0,2],
      ['harbor',520,0,0,-75,67,0,1],
      ['bank',1305,0,-1,85,130,0,3],
      ['mobile',1081,0,-1,103,-63,0,1]]){
      if(name==='mobile')await page.setViewportSize({width:844,height:390})
      const {doors,overlap,quality}=await page.evaluate(args=>window.paint(...args),args)
      assert.ok(doors.length>0,name)
      assert.equal(quality,args.at(-1))
      assert.equal(overlap,false,name+' has stacked lanterns')
      await page.screenshot({path:folder+'/'+name+'.png'})
    }
  }
  assert.deepEqual(errors,[])
  console.log('Four realms, storefronts and street views rendered in '+folder)
}finally{await browser.close()}
