// Exercise fixed moments in the real renderer without touching a player's
// save. Optionally set FFMPEG to export a silent preview of these sequences.
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {once} from 'node:events'

const url=process.env.GAME_URL||'http://127.0.0.1:4281/'
const browser=process.env.WEBKIT
  ?await webkit.launch({executablePath:process.env.WEBKIT})
  :await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']})
const errors=[]
const folder='test-results/'+(process.env.WEBKIT?'webkit-':'')+'living'
await mkdir(folder,{recursive:true})
async function open(mobile,canvas=false){
  const page=await browser.newPage({hasTouch:mobile,isMobile:mobile,viewport:mobile?{width:844,height:390}:{width:1152,height:648}})
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  await page.route(url,async route=>{
    const response=await route.fetch()
    const body=(await response.text()).replace('<script type="module" src="./main.js"></script>','')
    await route.fulfill({response,body})
  })
  await page.goto(url)
  await page.evaluate(async noGL=>{
    if(noGL){
      const get=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:get.call(this,type,...args)}
    }
    const [{View},{Game,newGame},{layout},{fish},{pointTo,follow},{bridgeHeight,riverDepth,continent,surfacePalette}]=await Promise.all([
      import('./view.js'),import('./game.js'),import('./world.js'),import('./fishing.js'),import('./path.js'),import('./art/continents.js')])
    await document.fonts.load('22px Jersey')
    localStorage.setItem('ember:adaptive','off')
    const view=new View()
    const out=document.createElement('canvas')
    out.width=1152;out.height=648
    const g=out.getContext('2d',{alpha:false})
    g.imageSmoothingEnabled=false
    let game,scene,tree
    window.checkWarmup=async()=>{
      const g=new Game(newGame(413)),save=JSON.stringify(g.s),size=g.zones.size
      const first=new Game(newGame(414))
      view.warmTitle(first,()=>true)
      view.warmTitle(g,()=>true) // a new title cancels the pending older save
      const deadline=performance.now()+10000
      while(view.tiles.size<3&&performance.now()<deadline)
        await new Promise(resolve=>setTimeout(resolve,30))
      // No spawning new encounters while the title is on screen.
      if(g.zones.size!==size||JSON.stringify(g.s)!==save||view.tiles.size!==3)return false
      const prepared=new Set(view.tiles.values())
      return [-1,0,1].every(i=>{
        const z=g.at(i,0),image=view.tile(z)
        if(!prepared.has(image)||!surfacePalette(z))return false
        const read=c=>new Uint32Array(c.getContext('2d').getImageData(0,0,c.width,c.height).data.buffer)
        const cold=read(continent(z))
        return read(image).every((pixel,n)=>pixel===cold[n])
      })
    }
    window.begin=(id,q)=>{
      scene=id
      const seed=id==='dusk'?1:id==='fish'?21:id==='silver'?2:id==='farm'?335:413
      const state=newGame(seed)
      if(id==='silver')Object.assign(state,{i:-1,j:6,x:-8,y:50})
      if(id==='farm'){
        const [i,j]=layout(seed,0,true).village
        Object.assign(state,{i:i+1,j,x:0,y:112})
      }
      if(id==='dusk'||id==='rain'){
        const [i,j]=layout(seed,0,true).city
        Object.assign(state,{i,j,x:-112,y:-1,minutes:id==='dusk'?1060:1225})
      }
      if(id==='river')Object.assign(state,{i:3,j:0,x:4,y:-116})
      if(id==='combat')Object.assign(state,{i:4,j:0,x:56,y:104})
      if(id==='crossing')Object.assign(state,{i:-2,j:1,x:-32,y:196})
      if(id==='lake')Object.assign(state,{i:-1,j:2,x:-25,y:-1})
      if(id==='sea')Object.assign(state,{i:3,j:3,x:26,y:109})
      if(id==='stream')Object.assign(state,{i:-3,j:-1,x:-15,y:60})
      if(id==='cliffs')Object.assign(state,{i:-5,j:-2,x:-15,y:-12})
      if(id==='chop')Object.assign(state,{x:152,y:-40,slot:1})
      if(id==='fish')Object.assign(state,{x:63,y:58})
      if(id==='snow')Object.assign(state,{r:2,minutes:930})
      state.companions={active:'fox',roster:[{kind:'fox',name:'Rune',order:'follow'}]}
      localStorage.setItem('ember:quality',String(q))
      localStorage.setItem('ember:zoom',id==='fish'||id==='chop'?'1.2':'1')
      view.updateSize()
      game=new Game(state,()=>{})
      if(id==='river')pointTo(game,{x:50,y:133},null,game.at(3,-1))
      tree=game.zone.objects.filter(o=>o.kind==='tree').sort((a,b)=>Math.hypot(a.x-state.x,a.y-state.y)-Math.hypot(b.x-state.x,b.y-state.y))[0]
      return {quality:view.budget.detail,renderer:view.stage.ctx?'canvas':'webgl',w:view.w,h:view.h}
    }
    window.bridgeTap=()=>{
      // Aim across the region seam at a plank projecting six pixels above the channel.
      const x=32.25,y=-228.75,r=view.layer.getBoundingClientRect()
      const [p,o,z]=view.pick(game,{clientX:r.left+r.width*(view.ox+x)/view.w,
        clientY:r.top+r.height*(view.oy+y-6)/view.h,pointerType:'touch'})
      return !o&&z===game.at(3,-1)&&riverDepth(z,x,y+440)===0&&bridgeHeight(z,x,y+440)===6&&
        Math.hypot(p.x-x,p.y-y-440)<.01
    }
    window.draw=(i,video=false)=>{
      const t=i/24
      if(scene==='dusk')game.s.minutes=1031+t*35
      if(scene==='rain')game.s.minutes=1170+t*18
      if(scene==='fish'){
        if(i===1||i===18||i===36)fish(game)
        if(i===50&&game.s.fishing.lines.length)game.s.fishing.lines[0].remaining=0
        if(i===77)fish(game)
      }
      if(scene==='chop'&&tree&&tree.kind==='tree'&&i%13===3)game.gather(tree)
      if(scene==='combat'&&i%13===2)game.attack()
      const axes=scene==='river'?follow(game,1/24):[scene==='dusk'&&t>.2&&t<2.25?1:0,0]
      game.tick(1/24,...axes)
      view.render(game)
      g.drawImage(view.stage.canvas,0,0,1152,648)
      g.drawImage(view.layer,0,0,1152,648)
      return video?out.toDataURL('image/jpeg',.96):out.toDataURL()
    }
    window.state=()=>({y:game.s.y,cuts:tree?.cuts,fish:game.s.fishing.lines.length,held:game.s.fishing.held.reduce((a,b)=>a+b,0)})
  },canvas)
  return page
}
const shot=async(page,id,i)=>{
  const data=await page.evaluate(i=>window.draw(i),i)
  const pixels=Buffer.from(data.split(',')[1],'base64')
  assert.ok(pixels.length>18000,'The scene must be populated')
  await writeFile(folder+'/'+id+'.png',pixels)
  return data
}
try{
  const page=await open(false)
  for(const [scene,q] of [['silver',3],['farm',3],['river',3],['crossing',2],['lake',2],['sea',3],['stream',3],['cliffs',3],['dusk',3],['rain',2],['snow',1],['fish',2],['chop',2],['combat',3]]){
    const mode=await page.evaluate(([s,q])=>window.begin(s,q),[scene,q])
    assert.equal(mode.quality,q)
    const a=await shot(page,scene,1)
    const b=await shot(page,scene+'-later',scene==='dusk'?72:29)
    assert.notEqual(a,b)
    if(scene==='river')assert.ok(await page.evaluate(()=>window.bridgeTap()),'Tap the raised deck')
    if(scene==='fish')assert.equal((await page.evaluate(()=>window.state())).fish,1)
    if(scene==='chop')assert.equal((await page.evaluate(()=>window.state())).cuts,1)
  }
  for(const fallback of [false,true]){
    const phone=await open(true,fallback)
    assert.ok(await phone.evaluate(()=>window.checkWarmup()),'Title loads the same terrain as play without advancing the save')
    const mode=await phone.evaluate(()=>window.begin('rain',2))
    if(fallback)assert.equal(mode.renderer,'canvas')
    await shot(phone,'phone-'+mode.renderer,12)
    await phone.close()
  }
  assert.deepEqual(errors,[])
  console.log('Rivers, bridges, dusk, rain, snow, fishing, harvesting, combat, touch and Canvas fallback rendered.')
  if(process.env.FFMPEG){
    const movie=spawn(process.env.FFMPEG,['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','pipe:0','-pix_fmt','yuv420p','-c:v','libvpx-vp9','-b:v','3M','-deadline','realtime','-cpu-used','5',folder+'/Emberwake.webm'],{stdio:['pipe','ignore','inherit']})
    const ended=once(movie,'close')
    movie.stdin.on('error',err=>console.error(err.message))
    try{
      for(const [scene,frames] of [['dusk',108],['river',76],['stream',40],['lake',42],['sea',50],['combat',56],['rain',54],['chop',85],['fish',100]]){
        await page.evaluate(s=>window.begin(s,3),scene)
        for(let i=0;i<frames;i++){
          const str=await page.evaluate(i=>window.draw(i,true),i)
          if(movie.stdin.destroyed)throw Error('Preview encoder stopped')
          if(!movie.stdin.write(Buffer.from(str.split(',')[1],'base64')))await once(movie.stdin,'drain')
        }
        if(scene==='river')assert.ok((await page.evaluate(()=>window.state())).y>100)
        if(scene==='fish')assert.equal((await page.evaluate(()=>window.state())).held,1)
      }
    }finally{movie.stdin.end()}
    assert.equal((await ended)[0],0)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
