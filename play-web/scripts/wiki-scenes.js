// Run node scripts/wiki-scenes.js from play-web with Playwright's Chromium
// installed, or set CHROMIUM to a local Chromium executable. This temporary
// server only exposes public game modules, the game's font and Three.js.
import {createServer} from 'node:http'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {once} from 'node:events'
import {chromium} from 'playwright'
import {campaign,placeName} from '../public/kingdoms.js'

const root=new URL('../',import.meta.url)
const output=new URL('public/wiki-scenes/',root)
const aliases=new Map([
  ['/jersey.woff2','node_modules/@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2'],
  ['/three.module.js','node_modules/three/build/three.module.js'],
  ['/three.core.js','node_modules/three/build/three.core.js']
])
const server=createServer(async({url},res)=>{
  if(url==='/'){
    res.setHeader('content-type','text/html')
    res.end(`<!doctype html><meta charset="utf-8"><style>
      @font-face{font-family:Jersey;src:url(/jersey.woff2)}
      #world,.atlasCanvas{width:432px;height:264px}
      .atlasCanvas{position:fixed;left:0;top:0;z-index:1}
    </style>
    <div id="world"><canvas id="scene"></canvas><canvas id="effects"></canvas></div>
    <div id="atlas"></div>`)
    return
  }
  const file=aliases.get(url)||(/^\/(art\/)?[a-z0-9-]+\.js$/.test(url)&&'public'+url)
  if(file)try{
    const bytes=await readFile(new URL(file,root))
    res.setHeader('content-type',url.endsWith('woff2')?'font/woff2':'text/javascript')
    res.end(bytes)
    return
  }catch{}
  res.writeHead(404).end()
})

const seed=413
function caption(e,place,capital){
  if(e.name==='Nine days')return 'The child stands beside Moth’s right wing, just west of the stone path in Bloomreach.'
  if(e.name==='A postman for the dead')return 'Look behind the purple tree southwest of the arch in '+place+' for the fuse box.'
  const landmarks={
    harbor:place==='Bloomreach'?'Look for Moth on the round pad west of the stone path in Bloomreach.':
      'Look for Moth on the landing pad west of the main path in '+placeName(e.world)+'.',
    village:'The four paths in '+place+' meet at the village well.',
    orchards:'The well in '+place+' stands just north of the rows of trees.',
    watchpost:'The watchtower at '+place+' stands east of the winding trail.',
    fort:'Follow the paved road north from the statue to the arch at '+place+'.',
    city:'The main square in '+place+' lies directly south of the palace.',
    elfwood:'The path south of the bridge in the '+place+' runs past purple trees.',
    rainforest:'Follow the stream through the broad-leaved trees in '+place+'.',
    quarry:'The low mine entrance at '+place+' sits between the fire and the shrine.',
    tundra:'Look for the snow-covered pines south of the river in '+place+'.',
    observatory:'The tower at '+place+' stands among the glowing shrines.',
    arts:'The streets in '+place+' meet at a statue between two rows of lamps.',
    ward:'The fountain marks the center of the plaza in '+place+'.',
    ruins:'The tall stone arch marks the entrance to '+place+'.',
    dungeon:'The dark arch at '+place+' is the entrance to the vault.',
    quays:'Go one map square south from '+capital+' to the fountain in '+place+'.',
    cave:'The stone arch at '+place+' sits beside the campfire.'
  }
  if(!landmarks[e.place])throw Error('Missing landmark for '+e.place)
  return landmarks[e.place]
}
let browser
try{
  await mkdir(output,{recursive:true})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined})
  const page=await browser.newPage()
  const origin='http://127.0.0.1:'+server.address().port
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort())
  page.on('pageerror',err=>console.error(err.message))
  page.on('response',res=>{if(res.status()===404)console.error('Missing',res.url())})
  await page.goto(origin)
  await page.evaluate(async seed=>{
    const {Game,newGame}=await import('/game.js')
    const {campaign}=await import('/kingdoms.js')
    const {planetSeed}=await import('/frontier.js')
    const {surveys}=await import('/starfields.js')
    const {layout,areaName,region,W,H}=await import('/world.js')
    const {chapter}=await import('/campaign.js')
    const {View}=await import('/view.js')
    const {mapFocus}=await import('/maps.js')
    await document.fonts.load('18px Jersey')
    // Use the renderer's native Canvas2D fallback. The scene layer already
    // includes terrain, shadows and sprites, without the separate HUD labels.
    const scene=document.querySelector('#scene')
    scene.getContext('2d')
    localStorage.setItem('ember:zoom',325/264)
    const view=new View()
    if(view.w!==432||view.h!==264)throw Error('Update the wiki camera for the new renderer scale')
    const atlas=document.querySelector('#atlas')
    // Sample the atlas's quest pulse at the same phase on every redraw.
    const raf=window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame=draw=>raf(time=>draw(Math.ceil(time)*1000))
    const frame=()=>new Promise(resolve=>raf(resolve))
    const encode=c=>c.toDataURL('image/webp',.86).split(',')[1]
    const seen=new Map()
    window.capture=async step=>{
      const e=campaign[step],w=e.world
      const surface=()=>Object.assign(newGame(w<4?seed:planetSeed(seed,w-4)),{
        r:w<4?w:surveys[w-4].palette,frontier:w<4?undefined:w-4,journey:{step},minutes:660
      })
      const s=surface()
      const goals=layout(s.seed,s.r,true)
      const [i,j]=chapter({s,goals}).pos
      const key=[w,i,j].join('/')
      const place=areaName(region(s.seed,s.r,i,j,s.frontier))
      const capital=areaName(region(s.seed,s.r,...goals.city,s.frontier))
      if(e.place==='quays'&&(i!==goals.city[0]||j!==goals.city[1]+1))throw Error('Check route from '+capital)
      // Photograph the approach, never the chamber beyond the entrance.
      // Approach from the side for encounters behind the ship, gate or
      // trees. Let mobile targets emerge using normal simulation ticks.
      const approaches={
        'Burn the embargo':[-73,-110,42],
        'The Ancient Dragon':[-117,-94,36],
        'A postman for the dead':[-117,47,0]
      }
      const [px,py,ticks]=approaches[e.name]||[0,e.place==='harbor'?-15:42,0]
      const game=new Game(Object.assign(s,{i,j,x:px,y:py,dir:2}))
      const offsets={harbor:[-36,-45],city:[0,-42],fort:[0,-60],quarry:[0,-44],
        dungeon:[0,-48],cave:[0,-44],ruins:[0,-48],observatory:[0,-35]}
      const [x,y]=offsets[e.place]||[0,e.waves||e.boss?-43:-10]
      game.buildCamera={x,y}
      game.time=2-ticks/30
      for(let t=0;t<ticks;t++)game.tick(1/30)
      game.hurt=0
      view.render(game,true)
      // Keep just the game's gold arrow above the current chapter target.
      // Discard all dialogue, combat labels, switch names and other UI.
      const target=game.target(),item=view.list.find(entry=>entry.o===target)
      const top=item?.y-item?.image.height-10
      if(!item||item.offscreen||top<15||item.y>=view.h-12||item.x<10||item.x>=view.w-10)
        throw Error('Target outside the frame in chapter '+(step+1))
      view.g.clearRect(0,0,view.w,view.h)
      view.text('▼',item.x,top,'#ffdd61',16)
      scene.getContext('2d').drawImage(view.layer,0,0)
      const data={image:encode(scene),x:i,y:-j,place,capital}
      if(seen.has(key))return {...data,reuse:seen.get(key)}
      seen.set(key,step)
      // Keep the selected cell and the landing pad in the same frame.
      const route=new Game(surface())
      mapFocus(route,atlas,()=>{},i,j)
      const c=atlas.querySelector('.atlasCanvas')
      const zoom=!i&&!j?24:Math.min(64,296/Math.abs(i),184/Math.abs(j)*W/H)
      // The label of the adjacent capital overlaps the quest diamond on
      // long routes to the quays. Use the same layer switch as players.
      if(e.place==='quays'&&zoom<48)atlas.querySelector('[data-layer="towns"]').click()
      c.dispatchEvent(new WheelEvent('wheel',{deltaY:Math.log(125/zoom)/.002}))
      return {...data,dx:Math.round(i*zoom/2),dy:Math.round(j*zoom*H/W/2)}
    }
    window.chart=async()=>{
      const c=atlas.querySelector('.atlasCanvas')
      const deadline=performance.now()+15000
      do{
        await frame()
        if(performance.now()>deadline)throw Error('Atlas did not finish drawing')
      }while(c.getAttribute('aria-busy')!=='false')
      const map=encode(c)
      atlas.replaceChildren()
      return map
    }
  },seed)

  const records={}
  const id=step=>'kingdoms-chapter-'+(step+1)
  for(const [step,e] of campaign.entries()){
    const data=await page.evaluate(step=>window.capture(step),step)
    const {image,x,y,place,capital,dx,dy,reuse}=data
    const name=id(step)
    const scene=name+'.webp',chart=id(reuse??step)+'-map.webp'
    await writeFile(new URL(scene,output),Buffer.from(image,'base64'))
    if(reuse===undefined){
      if(dx||dy){
        await page.mouse.move(216,132)
        await page.mouse.down()
        await page.mouse.move(216+dx,132+dy)
        await page.mouse.up()
      }
      const map=await page.evaluate(()=>window.chart())
      await writeFile(new URL(chart,output),Buffer.from(map,'base64'))
    }
    records[name]={src:'/wiki-scenes/'+scene,map:'/wiki-scenes/'+chart,caption:caption(e,place,capital),x,y}
    console.log(name,place,x,y)
  }
  const manifest='// Generated by scripts/wiki-scenes.js, seed '+seed+'. Coordinates use map north.\n'+
    'export const wikiScenes = {\n'+Object.entries(records).map(([name,data])=>'  '+JSON.stringify(name)+': '+JSON.stringify(data)).join(',\n')+'\n}\n'
  await writeFile(new URL('public/wiki-scenes.js',root),manifest)
}finally{
  await browser?.close()
  server.close()
}
