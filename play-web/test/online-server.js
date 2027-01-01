// Real local HTTP + WebSocket checks. Never contact a deployed server.
import {execFile,fork} from 'node:child_process'
import {once} from 'node:events'
import {readFile} from 'node:fs/promises'
import {setTimeout as sleep} from 'node:timers/promises'
import {promisify} from 'node:util'
import {randomBytes,randomUUID} from 'node:crypto'
import {release} from '../online/release.js'
import assert from 'node:assert/strict'
import {WebSocket} from 'ws'
import {newGame} from '../public/game.js'
import {community} from '../online/social.js'
import {W} from '../public/world.js'

const soak=process.argv.includes('--soak')
const load=soak||process.argv.includes('--load')
const port=load?4364:4363
const origin='http://127.0.0.1:'+port
const updateKey=randomBytes(32).toString('hex')
const server=fork('./server.js',['--online-local','--dist'],{silent:true,env:{
  PORT:String(port),EMBER_UPDATE_KEY:updateKey,EMBER_LOCAL_WARNING_MS:'2500'
}})
server.stderr.pipe(process.stderr)
const clients=new Set()
let serial=0
const move=(key,n=1)=>[['key',true,key,false],...Array(n).fill(['step',0,0,false]),['key',false,key,false]]

async function connect(world,from=origin){
  const ws=new WebSocket(origin.replace('http','ws')+'/ws/'+world,{origin:from})
  await once(ws,'open',{signal:AbortSignal.timeout(8000)})
  clients.add(ws)
  ws.once('close',()=>clients.delete(ws))
  return async (op,params={})=>{
    const requestId=++serial
    const reply=once(ws,'message',{signal:AbortSignal.timeout(10000)})
    ws.send(JSON.stringify({op,requestId,...params}))
    const [raw]=await reply
    const message=JSON.parse(raw)
    assert.equal(message.requestId,requestId)
    if(message.error)throw Object.assign(Error(message.error),{status:message.status})
    return message.result
  }
}

async function join(world,name,delta=false){
  const rpc=await connect(world)
  const info=await rpc('join',{world,name,token:name,delta})
  assert.equal(info.world,world)
  assert.equal(info.seed,413)
  if(delta){
    assert.ok(Array.isArray(info.area.down))
    assert.ok(Array.isArray(info.area.foes))
    assert.ok(info.area.nearby)
  }
  rpc.campaign=info.campaign
  rpc.id=info.id
  rpc.canRename=info.canRename
  return rpc
}
async function get(path,status=200,headers={}){
  const response=await fetch(origin+'/api/'+path,{headers})
  assert.equal(response.status,status)
  assert.equal(response.headers.get('cache-control'),'no-store')
  return response.json()
}

// Exercise exact radius boundaries independently. Socket clients never
// choose their positions, world sectors or interiors.
async function localChat(){
  const people=await community({links:async()=>[]},1,new Map())
  const frontier={active:()=>false}
  const a={id:1,name:'Robin'},b={id:2,name:'Lark'}
  people.enter(a)
  people.enter(b)
  const pos={x:10,y:40,r:0,i:0,j:0,frontier:0,inside:''}
  async function hears(from,to,expected){
    a.pos={...pos,...from}
    b.pos={...pos,...to}
    await people.rpc(null,a,{op:'chat',text:'Hello'},frontier)
    assert.deepEqual(people.sync(b,frontier).events.map(e=>e.text),expected?['Hello']:[])
  }
  await hears({},{x:150},true)
  await hears({},{x:151},false)
  await hears({},{x:110,y:140},false)
  await hears({},{inside:'cave'},false)
  await hears({},{r:1},false)
  await hears({},{frontier:1},false)
  await hears({x:W/2-5},{i:1,x:-W/2+5},true)
  await hears({x:W/2-5,inside:'cave'},{i:1,x:-W/2+5,inside:'cave'},false)
}

async function smoke(){
  await localChat()
  const assets=new Set()
  for(const [legacy,clean] of [
    ['/worlds.html?next=create','/worlds?next=create'],
    ['/my-servers.html','/my-servers'],
    ['/highscores.html?metric=duels&pilot=A%20B','/highscores?metric=duels&pilot=A%20B'],
    ['/index.html?world=1','/?world=1'],['/title.html','/'],
    ['/worlds/','/worlds'],['/my-servers/','/my-servers'],['/highscores/','/highscores']
  ]){
    const moved=await fetch(origin+legacy,{redirect:'manual'})
    assert.equal(moved.status,308,legacy)
    assert.equal(moved.headers.get('location'),clean)
  }
  for(const path of ['/','/?menu=1','/?world=1','/?solo=1','/worlds','/highscores','/my-servers']){
    const res=await fetch(origin+path,{redirect:'manual'})
    assert.equal(res.status,200,path)
    assert.match(res.headers.get('content-type'),/^text\/html/)
    const html=await res.text()
    assert.doesNotMatch(html,/href="\/(?:worlds|highscores|my-servers)\.html/)
    assert.doesNotMatch(res.headers.get('cache-control'),/immutable/)
    if(['/', '/?menu=1','/?solo=1'].includes(path)){
      assert.match(html,/id="titlePlay"/)
      assert.match(html,/Play online/)
      assert.doesNotMatch(html,/Play solo|Resume solo|New solo game|Host a private world/i)
    }
    if(path==='/?world=1'){
      assert.match(html,/name="emberwake-online"/)
      assert.doesNotMatch(html,/id="titlePlay"/)
    }
    if(path==='/worlds'||path==='/highscores'){
      assert.match(html,/href="\/" aria-label="Emberwake game menu"/)
      assert.doesNotMatch(html,/menu=1/)
    }
    if(path==='/worlds'){
      for(const field of ['email','code','createPilot','friends','choices'])assert.ok(html.includes('id="'+field+'"'))
    }
    if(html.includes('/ew-')){
      assert.ok(html.includes('href="https://wiki.emberwake.world/"'),path)
      assert.doesNotMatch(html,/href="\.?\/wiki\.html/)
      assert.equal(html.match(/rel="stylesheet"/g)?.length,1)
      assert.doesNotMatch(html,/three\.(core|module)\.js/)
      for(const [,asset] of html.matchAll(/(?:href|src)="(\/ew-[\w-]+\.(?:css|js))"/g))assets.add(asset)
    }
  }
  for(const path of assets){
    const res=await fetch(origin+path)
    assert.equal(res.status,200)
    assert.match(res.headers.get('cache-control'),/immutable/)
    await res.arrayBuffer()
  }
  assert.equal((await fetch(origin+'/.env')).status,404)
  assert.equal((await fetch(origin+'/sw.js')).status,404)
  assert.equal((await fetch(origin+'/party')).status,404)
  await get('pilot',401)
  await get('friends/online',401)
  const firstAuth={Authorization:'Bearer First'}
  const otherAuth={Authorization:'Bearer Other'}
  const profile={name:'Other',hero:{eyes:5,mask:4,dye:2}}
  async function create(body,status,headers=otherAuth,from=origin){
    const res=await fetch(origin+'/api/pilot',{method:'POST',
      headers:{'Content-Type':'application/json',Origin:from,...headers},body:JSON.stringify(body)})
    assert.equal(res.status,status)
    assert.equal(res.headers.get('cache-control'),'no-store')
    return res.json()
  }
  assert.deepEqual(await get('pilot',200,otherAuth),{name:null})
  await create(profile,401,{})
  await create(profile,403,otherAuth,'https://example.org')
  await create({...profile,hero:{...profile.hero,mask:5}},400)
  await create({...profile,hero:{...profile.hero,path:5}},400)
  await create({...profile,xp:500},400)
  assert.deepEqual(await create(profile,200),profile)
  await create(profile,409)
  assert.deepEqual(await get('pilot',200,otherAuth),profile)
  assert.deepEqual((await get('highscores?limit=1')).auth,{mode:'local'})
  await get('highscores?metric=cheat',400)
  await get('highscores?metric=skill-secret',400)
  await get('highscores?pilot=%3Cscript%3E',400)
  await get('highscores?pilot=Unknown',404)
  await get('highscores?world=11',400)
  await get('highscores?limit=200',400)
  await assert.rejects(connect(11),/403/)
  await assert.rejects(connect(1,'https://example.org'),/403/)
  const bad=await connect(1)
  await assert.rejects(bad('join',{world:2,name:'Pilot',token:'Pilot'}),{status:401})
  const first=await join(1,'First'),second=await join(1,'Second'),other=await join(1,'Other')
  assert.deepEqual(first.campaign,newGame(413))
  assert.deepEqual(second.campaign,first.campaign)
  assert.equal(other.campaign.hero.name,profile.name)
  for(const [key,value] of Object.entries(profile.hero))assert.equal(other.campaign.hero[key],value)
  assert.notEqual(first.id,second.id)
  await assert.rejects(join(1,'FIRST'),{status:409})
  assert.deepEqual(await get('pilot',200,firstAuth),{name:'First',hero:{dye:0,mask:0,eyes:0}})
  await first('sync')
  await other('sync')
  const update=await second('sync')
  assert.equal(update.online,3)
  assert.deepEqual(update.players.map(p=>p.name).sort(),['First','Other'])
  const original=update.players.find(p=>p.id===first.id).pos
  assert.equal(original.x,first.campaign.x)
  await assert.rejects(first('sync',{pos:{...original,x:original.x+1}}),{status:400})
  await assert.rejects(first('play',{seq:1,inputs:[['step',2,0,false]]}),{status:400})
  await assert.rejects(first('play',{seq:1,inputs:[['xp',10000]]}),{status:400})
  await assert.rejects(first('play',{seq:2,inputs:move('d')}),{status:409})
  await assert.rejects(first('play',{seq:1,inputs:move('d',40)}),{status:429})
  assert.deepEqual(await first('play',{seq:1,inputs:move('d')}),{seq:1})
  await assert.rejects(first('play',{seq:1,inputs:move('d')}),{status:409})
  await first('sync')
  const walked=(await second('sync')).players.find(p=>p.id===first.id).pos
  assert.ok(walked.x>original.x)
  assert.equal(walked.y,original.y)

  const target=second.id
  const events=async rpc=>(await rpc('sync')).events
  await first('chat',{text:'Hello nearby pilots'})
  assert.equal((await events(second))[0].text,'Hello nearby pilots')
  assert.equal((await events(other))[0].text,'Hello nearby pilots')
  await assert.rejects(first('chat',{target,text:'Private'}),{status:403})
  await first('request',{target})
  assert.ok((await second('social')).players.find(p=>p.id===first.id).incoming)
  assert.deepEqual(await get('friends/online',200,firstAuth),{friends:[]})
  await second('accept',{target:first.id})
  assert.deepEqual(await get('friends/online',200,firstAuth),{friends:[{name:'Second',world:1}]})
  await events(second)
  await first('chat',{target,text:'Whisper'})
  assert.equal((await events(second))[0].kind,'dm')
  await first('chat',{text:'Public again'})
  await first('chat',{text:'Good luck'})
  await assert.rejects(first('chat',{text:'Spam'}),{status:429})
  await events(second)
  await first('tradeInvite',{target})
  assert.match((await events(second))[0].text,/wants to trade/)
  await second('block',{target:first.id})
  assert.deepEqual(await get('friends/online',200,firstAuth),{friends:[]})
  assert.ok(!(await first('social')).players.find(p=>p.id===target))
  await assert.rejects(first('inspect',{target}),{status:404})
  await assert.rejects(second('chat',{target:first.id,text:'Blocked'}),{status:404})
  await second('unblock',{target:first.id})
  await assert.rejects(second('rename',{name:'First'}),{status:409})
  assert.equal((await second('rename',{name:'New Name'})).canRename,false)
  await assert.rejects(second('rename',{name:'Last Name'}),{status:409})

  const campaign=newGame(413)
  campaign.journey.step=1
  campaign.xp=100000
  campaign.armory={equipped:{sword:0,secret:'invisible'}}
  campaign.skill.wood=192
  await assert.rejects(first('save',{campaign:{...campaign,seed:67}}),{status:400})
  await assert.rejects(first('save',{campaign}),{status:400})
  await assert.rejects(first('save',{campaign:newGame(413)}),{status:400})
  assert.ok((await first('save')).ok)
  await assert.rejects(first('restart'),{status:400})
  const look=await second('inspect',{target:first.id})
  assert.deepEqual(Object.keys(look).sort(),['gear','highscores','levels','name','totalLevel'])
  assert.equal(look.gear.length,0)
  assert.equal(look.levels.length,36)
  assert.equal(look.totalLevel,36)
  assert.equal(look.highscores.xp,0)
  await assert.rejects(first('score',{xp:999999}),{status:400})
  const me=await first('frontier',{xp:8000})
  assert.equal(me.me.exp,0)
  assert.equal((await second('frontier')).players.length,2)
  assert.equal((await other('frontier')).players.length,3)
  await second('chat',{text:'In Lantern Quay'})
  assert.equal((await events(other)).at(-1).text,'In Lantern Quay')
  const command={sequence:1,kind:'travel',zone:'raid'}
  await first('frontier',{command})
  await second('chat',{text:'Raiders should not hear this'})
  assert.ok(!(await events(first)).some(e=>e.text==='Raiders should not hear this'))
  let result
  for(let i=0;i<45;i++){
    await sleep(145)
    result=await first('frontier',{move:{x:207,y:85},attack:true})
    if(result.me.exp>0)break
  }
  assert.ok(result.me.exp>0,'raid damage must earn XP')
  for(let i=0;i<15;i++){
    if((await get('highscores')).rows[0]?.xp)break
    await sleep(250)
  }
  const {rows}=await get('highscores?world=1')
  assert.equal(rows[0].name,'First')
  assert.equal(rows[0].xp,result.me.exp)
  assert.ok(!('id' in rows[0]))
  assert.equal(rows.length,3)
  assert.equal((await get('highscores?world=2')).rows.length,0)
  assert.equal((await get('highscores?metric=clears&limit=1&offset=1')).rows.length,1)
  const {profile:ranked}=await get('highscores?pilot=first')
  assert.equal(ranked.name,'First')
  assert.equal(ranked.skills.length,36)
  assert.equal(ranked.total,ranked.skills.reduce((n,skill)=>n+skill.level,0))
  assert.ok(!('id' in ranked)&&!('hero' in ranked)&&!('bag' in ranked))
  const mining=(await get('highscores?metric=skill-mining')).rows.find(row=>row.name==='First')
  assert.equal(mining['skill-mining'],ranked.skills.find(t=>t.id==='mining').xp)
  await first('leave')
  await assert.rejects(second('save',{campaign:{...second.campaign,journey:{step:4}}}),{status:400})
  await second('save')
  await second('leave')
  const peer=await join(1,'New Name')
  assert.equal(peer.id,second.id)
  assert.equal(peer.campaign.journey.step,0)
  assert.equal(peer.campaign.x,original.x)
  const moved=await join(1,'First')
  assert.equal(moved.id,first.id)
  assert.equal(moved.campaign.x,walked.x)
  assert.equal(moved.campaign.y,walked.y)
  assert.equal(moved.campaign.journey.step,0)
  assert.equal(moved.campaign.xp,first.campaign.xp+result.me.exp)
  assert.equal(moved.campaign.skill.wood,0)
  assert.ok((await moved('frontier')).me.exp>0)
  // A correction must keep the new name and the original appearance
  // even when a rename follows the first authoritative simulation step.
  await other('frontier',{exit:true})
  const renamed='Snow.Lynx_1234567890'
  await other('play',{seq:1,inputs:move('d')})
  await other('rename',{name:renamed})
  for(let seq=2;seq<20;seq++)await other('play',{seq,inputs:[['release']]})
  const corrected=await other('play',{seq:20,inputs:[['release']],check:Number.MAX_SAFE_INTEGER})
  assert.equal(corrected.state.hero.name,renamed)
  assert.equal(corrected.state.hero.dye,profile.hero.dye)
  await other('leave')
  const returning=await join(1,renamed)
  assert.equal(returning.id,other.id)
  assert.equal(returning.campaign.hero.name,renamed)
  assert.equal(returning.canRename,false)
  await Promise.all([moved,peer,returning].map(rpc=>rpc('leave')))
  console.log('Passed HTTP, identity, chat radius, friends, blocking, rename, inspect, raid XP, rankings and saves.')
}

async function memory(stage){
  // Sample the forked game server, excluding all 100 client sockets in
  // the runner. Linux slim images have /proc but may not have ps.
  const kib=process.platform==='linux'
    ? (await readFile('/proc/'+server.pid+'/status','utf8')).match(/^VmRSS:\s+(\d+)/m)?.[1]
    : (await promisify(execFile)('ps',['-o','rss=','-p',String(server.pid)])).stdout
  const rss=Number(kib)/1024
  assert.ok(rss>0)
  console.log('Server RSS '+stage+': '+rss.toFixed(1)+' MiB')
}

async function measure(all,label,frames,period,send){
  const durations=[]
  const began=performance.now()
  for(let frame=0;frame<frames;frame++){
    const start=performance.now()
    await Promise.all(all.map(async(rpc,i)=>{
      const sent=performance.now()
      await send(rpc,i,frame)
      durations.push(performance.now()-sent)
    }))
    const remaining=period-(performance.now()-start)
    if(remaining>0)await sleep(remaining)
  }
  const elapsed=(performance.now()-began)/1000
  reportTimes(label,durations,elapsed)
  await memory('after '+label)
}

function reportTimes(label,durations,elapsed){
  durations.sort((a,b)=>a-b)
  const percentile=p=>durations[Math.ceil(p*durations.length/100)-1].toFixed(1)
  console.log(label+' · '+durations.length+' individual replies in '+elapsed.toFixed(2)+'s · '+
    'RTT ms p50 '+percentile(50)+', p95 '+percentile(95)+', p99 '+percentile(99)+', max '+percentile(100))
  return Number(percentile(99))
}

// Keep all 100 pilots moving and attacking in the same cell. Use a
// separate clock for each pilot so a single slow response doesn't stall
// everyone else or conceal time spent waiting behind other players.
async function crowdedCombat(all,seq){
  // Four minutes take a fresh campaign past the 15:00 caravan departure.
  // That route surveys multiple bridges on the same tick for all pilots.
  const frames=soak?3000:210
  const play=[],sync=[],gaps=[],saves=[]
  let worstAt=0,longest=0
  let moves=0
  const began=performance.now()
  await Promise.all(all.map(async(rpc,i)=>{
    let nextPlay=began+i*.8,nextSync=began+((i*37)%140),previous
    let frame=0
    while(frame<frames){
      const acting=nextPlay<=nextSync
      const delay=(acting?nextPlay:nextSync)-performance.now()
      if(delay>0)await sleep(delay)
      const sent=performance.now()
      if(acting){
        // 30 steps/sec in 80ms batches. Move in small loops so pilots
        // keep seeing one another while weapons and snapshots update.
        const steps=Math.floor((frame+1)*2.4)-Math.floor(frame*2.4)
        const dir=(Math.floor(frame/7)+i)%4
        const inputs=Array(steps).fill(['step',[1,0,-1,0][dir],[0,1,0,-1][dir],true])
        const result=await rpc('play',{seq:seq+(++frame),inputs})
        play.push(performance.now()-sent)
        assert.equal(result.seq,seq+frame)
        if(soak&&frame%188===0){
          const start=performance.now()
          await rpc('save')
          saves.push(performance.now()-start)
        }
        nextPlay=Math.max(nextPlay+80,performance.now())
      }else{
        const result=await rpc('sync',{motion:true})
        const received=performance.now()
        sync.push(received-sent)
        assert.equal(result.online,100)
        moves+=result.motion?.length??0
        if(previous){
          const gap=received-previous
          gaps.push(gap)
          if(gap>longest){longest=gap;worstAt=received-began}
        }
        previous=received
        nextSync=Math.max(nextSync+140,received)
      }
    }
  }))
  const elapsed=(performance.now()-began)/1000
  if(soak){
    assert.equal(saves.length,1500)
    reportTimes('Player saves',saves,elapsed)
    const {minutes}=await get('performance/history')
    assert.ok(minutes.filter(m=>m.milliseconds.play?.count>50000).length>=3,
      'Expected three complete minutes of active gameplay in the history')
  }
  console.log('Delivery gaps over 200 ms:',gaps.filter(ms=>ms>200).length,
    'of',gaps.length,'· longest gap ended at',Math.round(worstAt),'ms')
  reportTimes('Crowded combat input',play,elapsed)
  reportTimes('Crowded combat sync',sync,elapsed)
  const p99=reportTimes('Crowded combat delivery interval',gaps,elapsed)
  const {milliseconds}=await get('performance')
  assert.ok(moves>10000,'Expected moving peers in compact packets')
  console.log('Compact peer updates',moves)
  assert.ok(milliseconds.sync&&milliseconds.queue&&milliseconds.actionWork&&milliseconds.heartbeat)
  console.log('Server timing',JSON.stringify(milliseconds))
  assert.ok(sync.length>10000&&p99<200,'Crowded world missed the 200ms local delivery target')
  assert.equal((await get('performance/history')).intervalSeconds,60)
  await memory('after crowded combat')
}

async function capacity(){
  await memory('at startup')
  const veteran=await join(1,'Player 0',true)
  const began=performance.now(),duringJoin=[],joins=[]
  await Promise.all([
    ...Array.from({length:99},async(_,i)=>{
      joins.push(await join(1,'Player '+(i+1),true))
    }),
    (async()=>{
      while(joins.length<99){
        const sent=performance.now()
        await veteran('sync')
        duringJoin.push(performance.now()-sent)
        await sleep(50)
        assert.ok(performance.now()-began<15000,'World join deadline missed')
      }
    })()
  ])
  const seconds=(performance.now()-began)/1000
  console.log('99 pilots joined an active world in',seconds.toFixed(2),'s')
  reportTimes('Existing player during mass join',duringJoin,seconds)
  const all=[veteran,...joins]
  const {worlds}=await get('worlds')
  assert.ok(worlds.every(w=>w.online===100))
  await Promise.all(worlds.map(w=>assert.rejects(join(w.id,'Extra '+w.id),{status:409})))
  for(let round=0;round<4;round++){
    const start=performance.now()
    const results=await Promise.all(all.map(rpc=>rpc('sync')))
    assert.ok(results.every(v=>v.online===100))
    if(round>1)assert.ok(results.every(v=>!v.updates.length&&!v.gone.length))
    console.log('100 simultaneous same-cell presence RPCs, ms:',Math.round(performance.now()-start))
    await sleep(250)
  }
  await measure(all,'First movement after join',1,0,async rpc=>{
    assert.deepEqual(await rpc('play',{seq:1,inputs:move('d')}),{seq:1})
  })
  await measure(all,'Campaign movement',96,105,async(rpc,i,frame)=>{
    const key='dasw'[(Math.floor(frame/6)+i)%4]
    const seq=frame+2
    const result=await rpc('play',{seq,inputs:move(key,3)})
    assert.equal(result.seq,seq)
    if(seq%20===0)assert.ok(Number.isInteger(result.check))
  })
  await crowdedCombat(all,97)
  await Promise.all(all.map(rpc=>rpc('save')))
  await Promise.all(all.map(rpc=>rpc('frontier')))
  const group=await Promise.all(all.map(rpc=>rpc('frontier',{command:{sequence:1,kind:'travel',zone:'raid'}})))
  assert.ok(group.every(v=>v.updates.length>0&&v.zone==='raid'))
  await measure(all,'Raid',45,145,async(rpc,i)=>{
    const data=await rpc('frontier',{move:{x:176+i%15,y:85+i%100},attack:true})
    assert.ok(data.me.hp>=0)
  })
  await Promise.all(all.map(rpc=>rpc('leave')))
  console.log('Passed 100 sockets, 101st refused, raid travel and disconnect.')
}

async function scheduledUpdate(){
  const headers={authorization:'Bearer '+updateKey,'x-update-id':randomUUID()}
  const start=h=>fetch(origin+'/api/update/start',{method:'POST',headers:h})
  assert.equal((await start({})).status,403)
  assert.equal((await start({...headers,origin})).status,403)
  assert.equal((await get('update')).phase,'online')
  const player=await join(1,'Ferry')
  await player('play',{seq:1,inputs:move('d')})
  const seen=[]
  const watch=ws=>{
    ws.on('message',raw=>{
      const {update}=JSON.parse(raw)
      if(update)seen.push(update)
    })
    return once(ws,'close',{signal:AbortSignal.timeout(12000)})
  }
  const [socket]=clients
  const left=watch(socket)
  const first=await start(headers)
  assert.equal(first.status,200)
  const {shutdownAt,readyAt}=await first.json()
  assert.equal(readyAt-shutdownAt,300000)
  assert.equal((await get('worlds')).update.shutdownAt,shutdownAt)
  const late=new WebSocket(origin.replace('http','ws')+'/ws/1',{origin})
  const lateExit=watch(late)
  await once(late,'open')
  late.send(JSON.stringify({requestId:1,op:'join',world:1,name:'Brook',token:'Brook'}))
  for(const exit of [left,lateExit])assert.equal((await exit)[0],4412)
  assert.equal(seen.filter(s=>s.phase==='countdown').length,2)
  assert.ok(seen.every(s=>s.shutdownAt===shutdownAt))
  assert.equal(seen.filter(s=>s.phase==='saving').length,2)
  assert.equal(seen.filter(s=>s.phase==='maintenance').length,2)
  for(const path of ['auth/session','pilot','my-servers']){
    const data=await get(path,503)
    assert.equal(data.update.phase,'maintenance')
    assert.equal(data.update.readyAt,readyAt)
  }
  for(const path of ['otp','verify']){
    assert.equal((await fetch(origin+'/api/auth/'+path,{method:'POST'})).status,503)
  }
  const newSocket=new WebSocket(origin.replace('http','ws')+'/ws/1',{origin})
  assert.equal((await watch(newSocket))[0],4412)
  assert.ok((await get('worlds')).worlds.every(w=>!w.available&&!w.online))
  await release({origin,key:updateKey})
  console.log('Update timing, late join, logout, auth gate and confirmed lease handoff passed.')
}

try{
  const [banner]=await once(server.stdout,'data',{signal:AbortSignal.timeout(15000)})
  assert.ok(banner.toString().includes(origin))
  const directory=await get('worlds')
  assert.equal(directory.auth.mode,'local')
  assert.equal(directory.seed,413)
  assert.equal(directory.worlds.length,1)
  assert.ok(directory.worlds.every(w=>w.online===0&&w.available&&w.capacity===100))
  if(load)await capacity()
  else await smoke()
  assert.ok((await get('worlds')).worlds.every(w=>w.online===0))
  if(!load)await scheduledUpdate()
}finally{
  for(const ws of clients)ws.terminate()
  if(server.exitCode===null){
    server.kill('SIGTERM')
    const [exit]=await once(server,'exit',{signal:AbortSignal.timeout(12000)})
    assert.equal(exit,0)
  }
}
