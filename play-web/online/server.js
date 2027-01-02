import {readFile} from 'node:fs/promises'
import {setImmediate as yieldToSockets} from 'node:timers/promises'
import {isIP} from 'node:net'
import {WebSocketServer,WebSocket} from 'ws'
import {localAuth,supabaseAuth,fail,validName} from './auth.js'
import {scoreMetric} from '../public/score-skills.js'
import {drainSaves,hostWorlds} from './worlds.js'
import {worldUpdate} from './update.js'
import {devicePairs} from './device-pair.js'
import {browserSessions} from './sessions.js'
import {latencyMonitor} from './metrics.js'
import {privateServers} from './private-servers.js'

const maxPayload=12000
const record=x=>!!x&&typeof x==='object'&&!Array.isArray(x)
function publicError(error){
  if([400,401,403,404,405,409,413,429,503].includes(error.status))return {status:error.status,error:error.message}
  console.error('Online request failed',error.code??error.name)
  return {status:503,error:'Service unavailable. Try again shortly.'}
}

function limiter(){
  const rates=new Map()
  return (key,limit,ms=60000)=>{
    const now=Date.now()
    if(rates.size>=10000){
      for(const [k,v] of rates)if(v.until<=now)rates.delete(k)
      if(rates.size>=10000&&!rates.has(key))fail(429,'Server busy. Please wait.')
    }
    if(!rates.has(key)||rates.get(key).until<=now)rates.set(key,{count:0,until:now+ms})
    if(++rates.get(key).count>limit)fail(429,'Please wait before trying again.')
  }
}

function api({store,auth,origin,limit,ip,sessions,privateHost,metrics,update,mutations}){
  const pair=sessions&&devicePairs({sessions,store})
  const notice=()=>{
    const status=update.status()
    return status.phase==='online'?{}:{update:status}
  }
  // Share simultaneous public reads during lobby and ranking refreshes.
  // Never reuse a response across users for account or friend data.
  const reads=new Map()
  function publicRead(key,load){
    if(reads.has(key))return reads.get(key)
    if(reads.size>=128)fail(503,'Server busy. Try again shortly.')
    const request=Promise.resolve().then(load).finally(()=>reads.delete(key))
    reads.set(key,request)
    return request
  }
  async function route(req,res){
    const {pathname,searchParams:q}=new URL(req.url,origin)
    const addr=ip(req)
    if(pathname==='/api/update'&&req.method==='GET'){
      limit('notice:'+addr,2400)
      return update.status()
    }
    const command=/^\/api\/update\/(start|check|cancel|verify)$/.exec(pathname)
    if(command&&req.method==='POST'){
      limit('release:'+addr,60)
      return update.control(command[1],req.headers)
    }
    limit('api:'+addr,240)
    if(update.blocked()&&!['/api/worlds','/api/auth/status','/api/auth/logout','/api/performance','/api/highscores'].includes(pathname)){
      res.statusCode=503
      res.setHeader('Retry-After','5')
      return {status:503,error:'World update in progress.',...notice()}
    }
    const create=pathname==='/api/pilot'&&req.method==='POST'
    const identity=(name)=>sessions?sessions.user(req):auth.verify(/^Bearer (.+)$/.exec(req.headers.authorization)?.[1],name)
    if(pathname==='/api/my-servers'){
      if(req.method!=='GET'&&(req.method!=='POST'||req.headers.origin!==origin))fail(403,'Invalid request.')
      return {...await privateHost.request(req,{origin,user:await identity(),addr,limit}),...notice()}
    }
    const pairing=!!sessions&&pathname==='/api/auth/pair'
    if(create||pairing||sessions&&['/api/auth/otp','/api/auth/verify','/api/auth/logout'].includes(pathname)){
      if(req.method!=='POST')fail(405,'POST required.')
      if(req.headers.origin!==origin||!/^application\/json\b/i.test(req.headers['content-type']))fail(403,'Invalid request.')
      if(pathname==='/api/auth/logout'){
        await sessions.logout(req,res)
        return {ok:true}
      }
      const sending=pathname==='/api/auth/otp'
      if(!pairing)limit((create?'create:':sending?'mail:':'verify:')+addr,sending?10:30,600000)
      const data=[]
      let size=0
      for await(const chunk of req){
        if((size+=chunk.length)>1024)fail(413,'Request too large.')
        data.push(chunk)
      }
      let input
      try{input=JSON.parse(Buffer.concat(data))}catch{fail(400,'Invalid request.')}
      if(!record(input))fail(400,'Invalid request.')
      if(pairing){
        if(input.action!=='watch')limit('pair:'+addr,40)
        return pair(req,res,input)
      }
      if(create){
        const user=await identity(input.name)
        if(!record(input.hero)||Object.keys(input).some(k=>!['name','hero'].includes(k))||
           Object.keys(input.hero).some(k=>!['mask','dye','eyes'].includes(k)))fail(400,'Invalid appearance.')
        return store.createPilot(user,input.name,input.hero)
      }
      if(!sending&&typeof input.hash==='string'&&/^[\w-]{32,256}$/.test(input.hash)){
        await sessions.login(req,res,{hash:input.hash})
        return {ok:true}
      }
      const email=typeof input.email==='string'&&input.email.trim().toLowerCase()
      if(!email||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail(400,'Check your email address.')
      if(sending){
        limit('email:'+email,1)
        await auth.otp(email)
      }else{
        if(typeof input.code!=='string'||!/^\d{6,8}$/.test(input.code))fail(400,'Enter the code from your email.')
        limit('attempt:'+email,6,600000)
        await sessions.login(req,res,{email,code:input.code})
      }
      return {ok:true}
    }
    if(req.method!=='GET')fail(405,'GET required.')
    if(pathname==='/api/performance')return metrics.report()
    if(pathname==='/api/performance/history')return metrics.history()
    if(pathname==='/api/auth/status')return {authenticated:sessions?await sessions.signedIn(req):false,...notice()}
    if(pathname==='/api/worlds'){
      const list=await publicRead('worlds',()=>store.worlds())
      return {auth:auth.public,seed:list[0].seed,...notice(),
        worlds:list.map(({seed,...row})=>update.blocked()?{...row,available:false}:row)}
    }
    if(pathname==='/api/auth/session'&&sessions){
      try{
        const user=await sessions.user(req)
        const pilot=await store.lobbyPilot(user)
        return {authenticated:true,name:null,...pilot,...(await sessions.paired(req)?{paired:true}:{})}
      }catch(error){
        if(error.status===401)return {authenticated:false}
        throw error
      }
    }
    if(pathname==='/api/pilot'){
      return await store.lobbyPilot(await identity())??{name:null}
    }
    if(pathname==='/api/friends/online'){
      const user=sessions?await sessions.user(req,null,false):await identity()
      return {friends:await store.onlineFriends(user)}
    }
    if(pathname==='/api/highscores'){
      if(q.has('pilot')){
        const name=q.get('pilot')
        if(!validName(name))fail(400,'Invalid pilot name.')
        const profile=await publicRead('pilot/'+name.toLowerCase(),()=>store.rankedPilot(name))
        if(!profile)fail(404,'Pilot is not ranked.')
        return {profile}
      }
      const metric=q.get('metric')??'xp'
      const number=(key,min,max,fallback)=>{
        if(!q.has(key))return fallback
        const val=q.get(key)
        if(!/^\d+$/.test(val)||Number(val)<min||Number(val)>max)fail(400,'Invalid '+key+'.')
        return Number(val)
      }
      if(!scoreMetric(metric)&&!['xp','wins','clears','depth','duels'].includes(metric))fail(400,'Invalid ranking.')
      const args=[metric,number('world',1,10,null),number('limit',1,100,50),number('offset',0,1000000,0)]
      return {auth:auth.public,rows:await publicRead(args.join('/'),()=>store.highscores(...args))}
    }
    fail(404,'Unknown API.')
  }
  return async (req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Type','application/json; charset=utf-8')
    const start=performance.now()
    res.once('finish',()=>metrics.record('api',start))
    const task=route(req,res)
    // A private-room mutation already accepted at the cutoff can affect seats.
    const writing=req.method==='POST'&&!update.blocked()&&!req.url.startsWith('/api/update/')
    if(writing)mutations.add(task)
    try{res.end(JSON.stringify(await task))}
    catch(error){
      const problem=publicError(error)
      res.writeHead(problem.status).end(JSON.stringify(problem))
    }finally{if(writing)mutations.delete(task)}
  }
}

function connect(ws,id,world,authenticate,privateHost,metrics,store,update,clients,prepare){
  let seat,closed=false,queue=Promise.resolve(),queued=0,bytes=0
  const transport={metrics,check(){
    if(closed||ws.readyState!==WebSocket.OPEN)fail(409,'Connection closed.')
  }}
  const deadline=setTimeout(()=>ws.terminate(),10000)
  const limit=limiter()
  ws.on('pong',payload=>{
    if(ws.probeAt===undefined||!payload.equals(ws.probe))return
    metrics.record('heartbeat',ws.probeAt)
    ws.probeAt=undefined
  })
  ws.on('error',()=>ws.terminate())

  let strikes=0
  async function run(raw,start){
    let requestId,op
    const dequeued=performance.now()
    try{
      const body=JSON.parse(raw)
      if(!record(body)||!Number.isSafeInteger(body.requestId)||body.requestId<1)fail(400,'Invalid request.')
      ;({requestId,op}=body)
      if(raw.length>maxPayload)fail(413,'Request too large.')
      let result
      if(!seat){
        if(op!=='join'||body.world!==id)fail(401,'Join this world first.')
        if(body.server!==undefined&&(id!==1||typeof body.server!=='string'))fail(400,'Invalid private server.')
        const {user,name}=await authenticate(body)
        if(closed)return
        const args=[user,name,reason=>reason?ws.close(4403,reason):ws.terminate(),body.delta===true]
        seat=body.server===undefined?await world.join(...args):await privateHost.join(body.server,...args)
        clearTimeout(deadline)
        if(body.delta===true){
          try{
            await prepare(()=>{transport.check();seat.prepare()})
          }catch(error){
            const failed=seat
            seat=undefined
            await failed.leave()
            throw error
          }
        }
        result=seat.welcome
        delete seat.welcome
      }else if(op==='leave'){
        await seat.leave()
        result={ok:true}
      }else{
        if(op==='save')limit('save',8,30000)
        if(op==='island')limit('lessons',10,1000)
        if(op==='chat')limit('chat',5,5000)
        if(op==='report')limit('report',3,300000)
        if(op==='partyInvite')limit('partyInvite',6)
        if(['board','exchange','rally','visit','doors'].includes(op))limit('boards',10,1000)
        if(op==='tradeInvite')limit('tradeInvite',1,10000)
        if(op==='duel')limit('duel',8,1000)
        if(op==='inspect')limit('inspect',6,3000)
        if(['request','accept','decline','remove','block','unblock','rename'].includes(op))limit('social',15,30000)
        if((op==='frontier'||op==='exchange')&&body.command||op==='aid')limit('actions',12,1000)
        result=await seat.rpc(body,transport)
      }
      const packet={requestId,result}
      if(op==='sync'||op==='play'){
        // Measure the ordered per-player queue separately from handler
        // time. No timestamps or client-provided timing values are needed.
        const work=performance.now()-dequeued
        metrics.record(op==='play'?'actionWork':'syncWork',dequeued)
        if(op==='sync')packet.timing=[Math.round((dequeued-start)*10)/10,Math.round(work*10)/10]
      }
      if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(packet))
      if(op==='join'&&update.status().phase!=='online'&&ws.readyState===WebSocket.OPEN)
        ws.send(JSON.stringify({update:update.status()}))
      if(op==='leave')ws.close(1000)
      metrics.record(op==='frontier'||op==='duel'?'activity':
        ['join','play','sync','save'].includes(op)?op:'other',start)
    }catch(error){
      const problem=error instanceof SyntaxError?{status:400,error:'Malformed request.'}:publicError(error)
      if(op==='play'&&problem.status===429)metrics.record('inputRejected',start)
      if(seat&&(problem.status===400||problem.status===429)){
        if(++strikes===5&&store.safetyEvent)void store.safetyEvent('validation',seat.pilotId,null,'Repeated invalid or excessive actions').catch(()=>console.warn('Could not record validation event.'))
        if(strikes>=12)return ws.close(4400,'Too many invalid actions.')
      }
      if(ws.readyState===WebSocket.OPEN){
        ws.send(JSON.stringify({requestId,...problem}))
        if(!seat||problem.status===401)ws.close(problem.status===401?4401:4400,problem.error.slice(0,80))
      }
    }
  }
  ws.on('message',(raw,binary)=>{
    if(ws.readyState!==WebSocket.OPEN||update.blocked())return
    try{limit('frames',36,1000)}catch{return ws.close(1008,'Too many requests.')}
    if(binary||queued>=12||bytes+raw.length>maxPayload+65536||ws.bufferedAmount>2*1024*1024)return ws.terminate()
    queued++
    bytes+=raw.length
    const start=performance.now()
    queue=queue.then(()=>{
      metrics.record('queue',start)
      return run(raw,start)
    }).finally(()=>{queued--;bytes-=raw.length})
  })
  const client={settled:()=>queue,leave:async()=>{await queue;await seat?.leave()}}
  clients.add(client)
  ws.once('close',()=>{
    closed=true
    clearTimeout(deadline)
    // During the save barrier even a vanished tab keeps its seat until its
    // authoritative campaign is durable. Otherwise clean up in socket order.
    if(!update.blocked()&&!client.retiring)queue=queue.then(()=>seat?.leave()).catch(publicError).finally(()=>clients.delete(client))
  })
}

// One trusted proxy per deployment. Fly terminates HTTPS directly when the
// Cloudflare record is DNS-only. On a standalone VM NGINX overwrites XFF.
export function visitorIP(req,{local,fly}){
  const peer=req.socket.remoteAddress
  if(local)return peer
  const value=fly?req.headers['fly-client-ip']:req.headers['x-forwarded-for']?.trim()
  return isIP(value)?value:peer
}

export async function startOnline({server,origin,local,fly=false,env=process.env}){
  const ids=(env.EMBER_WORLDS??'1').split(',').map(id=>id.trim())
  if(ids.some(id=>!/^([1-9]|10)$/.test(id))||new Set(ids).size!==ids.length)
    throw Error('Set EMBER_WORLDS to a comma-separated list of unique world IDs from 1 to 10.')
  const worlds=ids.map(Number)
  const auth=local?localAuth():supabaseAuth({origin,url:env.SUPABASE_URL,key:env.SUPABASE_PUBLISHABLE_KEY})
  const store=local?(await import('./memory.js')).memoryStore(worlds):
    (await import('./postgres.js')).postgresStore({
      connectionString:env.EMBER_DATABASE_URL,
      ssl:{rejectUnauthorized:true,ca:env.EMBER_DB_CA?await readFile(env.EMBER_DB_CA,'utf8'):undefined}
    })
  let stopping
  function onFault(id,error){
    if(stopping)return
    console.error('World persistence failed, shutting down safely.',id,error.code??error.status)
    process.exitCode=1
    server.close()
    void close()
  }
  if(local&&!process.argv.includes('--dist'))await (await import('../scripts/build-authority.js')).buildAuthority()
  const engine=await import('../release/engine.mjs')
  const tutorial=!local||process.argv.includes('--tutorial')
  const hosted=await hostWorlds({store,ids:worlds,onFault,engine,tutorial}).catch(async error=>{await store.close();throw error})
  const sockets=new WebSocketServer({noServer:true,perMessageDeflate:false,maxPayload})
  const sessions=local?null:browserSessions(auth,store.logins)
  const metrics=latencyMonitor(undefined,local?{}:{
    emit:row=>console.log(JSON.stringify({event:'gameLatency',...row}))
  })
  const privateHost=privateServers({store,engine})
  // Build at most one new engine per turn. While players are on the join
  // screen, established connections can keep processing combat between
  // each initialization, even during a mass reconnect after maintenance.
  let opening=Promise.resolve()
  function prepare(start){
    const ready=opening.then(()=>yieldToSockets()).then(start)
    opening=ready.catch(()=>{})
    return ready
  }
  const clients=new Set(),mutations=new Set(),limit=limiter()
  let saved=false,retiring
  function retire(){
    return retiring??=drainSaves([privateHost.close,hosted.close],2).catch(error=>{retiring=null;throw error})
  }
  async function drain(){
    if(!saved){
      // No more frames or joins can enter. Finish everything admitted before
      // cutoff, including a slow join or trade, then persist before disconnect.
      await Promise.allSettled([...mutations,...Array.from(clients,c=>c.settled())])
      await drainSaves([hosted.prepareUpdate,privateHost.prepareUpdate],2)
      saved=true
    }
    await drainSaves([...clients].map(c=>c.leave),3)
    clients.clear()
    // Only after releasing the database leases can a replacement take over.
    await retire()
  }
  function announce(status){
    const packet=JSON.stringify({update:status})
    for(const ws of sockets.clients)if(ws.readyState===WebSocket.OPEN){
      ws.send(packet)
      if(status.phase==='maintenance')ws.close(4412,'World update in progress.')
    }
  }
  const update=worldUpdate({key:env.EMBER_UPDATE_KEY,notify:announce,drain,
    warning:local&&/^[1-9]\d{0,5}$/.test(env.EMBER_LOCAL_WARNING_MS)?Number(env.EMBER_LOCAL_WARNING_MS):undefined})
  const ip=req=>visitorIP(req,{local,fly})
  const host=new URL(origin).host
  function upgrade(req,socket,head){
    socket.on('error',()=>socket.destroy())
    const reject=()=>socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
    const id=Number(/^\/ws\/([1-9]|10)$/.exec(req.url)?.[1])
    const world=hosted.worlds.get(id)
    if(stopping||!world||req.headers.host!==host||req.headers.origin!==origin||req.headers['sec-websocket-protocol'])return reject()
    if(!local)try{limit('join:'+ip(req),60)}catch{return reject()}
    sockets.handleUpgrade(req,socket,head,ws=>{
      if(update.blocked()){
        ws.on('error',()=>ws.terminate())
        ws.send(JSON.stringify({update:update.status()}))
        return ws.close(4412,'World update in progress.')
      }
      connect(ws,id,world,async body=>{
        if(!sessions){
          if(!validName(body.name))fail(400,'Invalid pilot name.')
          return {user:await auth.verify(body.token,body.name),name:body.name}
        }
        const user=await sessions.user(req,ws)
        const pilot=await store.pilot(user)
        if(!pilot)fail(409,'Create a courier first.')
        return {user,name:pilot.name}
      },privateHost,metrics,store,update,clients,prepare)
    })
  }
  server.on('upgrade',upgrade)
  // Control frames bypass the action queue. Keep one outstanding probe per
  // socket and allow the full heartbeat timeout even on a stalled radio.
  const ping=setInterval(()=>{
    for(const ws of sockets.clients){
      const now=performance.now()
      if(ws.readyState!==WebSocket.OPEN)continue
      if(ws.probeAt!==undefined){
        if(now-ws.probeAt>=15000)ws.terminate()
        continue
      }
      ws.probeAt=now
      ws.probe=Buffer.from(String(now))
      ws.ping(ws.probe)
    }
  },3000)
  let expected=performance.now()+250
  const loop=setInterval(()=>{
    const now=performance.now()
    if(sockets.clients.size)metrics.record('loopDelay',Math.min(now,expected))
    expected=now+250
  },250)

  function close(){
    return stopping??=(async()=>{
      clearInterval(ping)
      clearInterval(loop)
      server.off('upgrade',upgrade)
      await update.stop()
      sessions?.close()
      hosted.stopDuels()
      for(const client of clients)client.retiring=true
      for(const ws of sockets.clients)ws.terminate()
      sockets.close()
      try{
        try{await drainSaves([...clients].map(c=>c.leave),3)}
        finally{await retire()}
      }catch(error){console.error('Could not flush every world',error.code??error.status);process.exitCode=1}
      finally{metrics.close();await store.close()}
    })()
  }
  return {http:api({store,auth,origin,ip,limit,sessions,privateHost,metrics,update,mutations}),close,
    signedIn:req=>sessions?.signedIn(req)??false}

}
