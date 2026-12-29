import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { existsSync } from 'node:fs'
import { worldStore } from './world-store.js'
import { createFrontier } from './frontier.js'

// Release archives contain the built assets in dist instead of public.
const fromSource=existsSync(new URL('./public/trials-host.js',import.meta.url))
const {createTrialHost}=await import(fromSource?'./public/trials-host.js':'./dist/trials-host.js')
const {trialById,trialLayers}=await import(fromSource?'./public/trials.js':'./dist/trials.js')

const code=()=>randomBytes(24).toString('base64url')
const digest=b=>createHash('sha256').update(b).digest()
const reject=(status,message)=>{throw Object.assign(new Error(message),{status})}
const text=(v,max)=>{
  if(typeof v!=='string'||!v.trim()||v.length>max||/[\p{Cc}\p{Cf}]/u.test(v))reject(400,'Invalid text')
  return v.trim()
}
const idPattern=/^[0-9a-f]{32}$/
const namePattern=/^[\p{L}\p{N} _.-]{2,20}$/u
const pilotId=id=>typeof id==='string'&&idPattern.test(id)
const distinct=ids=>Array.isArray(ids)&&new Set(ids).size===ids.length&&ids.every(pilotId)
function validRoster(rows){
  if(!Array.isArray(rows)||rows.length>512)return false
  const people=new Map()
  for(const row of rows){
    if(!pilotId(row?.id)||people.has(row.id)||typeof row.name!=='string'||!namePattern.test(row.name)||
      !distinct(row.friends)||!distinct(row.blocked))return false
    people.set(row.id,row)
  }
  return rows.every(p=>p.blocked.every(id=>id!==p.id&&people.has(id))&&
    p.friends.every(id=>id!==p.id&&!p.blocked.includes(id)&&people.get(id)?.friends.includes(p.id)))
}
function validScores(rows){
  if(!Array.isArray(rows))return false
  const teams=new Set()
  for(const row of rows){
    if(!trialById(row?.mode)||!distinct(row.ids)||row.ids.length<1||row.ids.length>4||
      !Number.isSafeInteger(row.score)||row.score<0||!Number.isInteger(row.cleared)||row.cleared<1||row.cleared>trialLayers)return false
    const team=row.mode+':'+[...row.ids].sort().join(',')
    if(teams.has(team))return false
    teams.add(team)
  }
  return true
}
export function position(input){
  if(!input||typeof input!=='object')reject(400,'Position missing')
  const {x,y,i,j,r,frontier,inside,dir,style}=input
  if(!Number.isFinite(x)||Math.abs(x)>280||!Number.isFinite(y)||Math.abs(y)>220||
    (frontier!==undefined&&(!Number.isInteger(frontier)||frontier<0||frontier>=16))||
    ![i,j].every(a=>Number.isInteger(a)&&Math.abs(a)<=1e7)||![r,dir].every(a=>Number.isInteger(a)&&a>=0&&a<4)||
    typeof inside!=='string'||!/^(|moon|cabin|cave|dungeon|deep[1-5]|room-[a-z]{2,12})$/.test(inside)||
    !['gun','staff','sword','bow','axe','pick'].includes(style))reject(400,'Invalid location')
  return {x,y,i,j,r,frontier,inside,dir,style,walking:input.walking===true,swing:input.swing===true}
}
export const statement=(origin,id,name,nonce)=>Buffer.from(JSON.stringify(['Emberwake/v1/login',origin,id,name,nonce]))
export const fingerprint=publicKey=>digest(publicKey).toString('hex').slice(0,32)
export function createParty({ml,invite,origin,seed=413,dir,now=Date.now}){
  if(typeof invite!=='string'||invite.length<16||invite.length>128)throw Error('Use an invite of 16 to 128 characters.')
  if(!Number.isSafeInteger(seed)||seed<0||seed>4294967295)throw Error('Invalid world seed.')
  const records=new Map(),pending=new Map(),sessions=new Map(),rates=new Map()
  const roster=worldStore(dir,seed,'roster',validRoster)
  for(const {id,name,friends,blocked} of roster.value||[]){
    records.set(id,{id,name,friends,blocked,events:[],pos:null,login:null})
  }
  function save(){
    if(!dir)return
    roster.save([...records.values()].map(({id,name,friends,blocked})=>({id,name,friends,blocked})))
  }
  const enqueue=(who,event)=>{
    who.events.push({...event,id:code()})
    if(who.events.length>50)who.events.shift()
  }
  const hidden=(p,q)=>p.blocked.includes(q.id)||q.blocked.includes(p.id)
  const frontier=createFrontier({dir,seed,now,records,hidden})
  const board=worldStore(dir,seed,'trials',validScores)
  const trials=createTrialHost({now,code,records,hidden,scores:board.value,save:board.save})
  const disconnect=p=>{
    sessions.delete(p.login);p.login=null;p.pos=null
    frontier.leave(p.id);trials.leave(p.id)
  }
  const online=p=>p.login&&p.last>now()-15000
  function take(key,cap,ms){
    let bucket=rates.get(key)
    if(!bucket||bucket.end<=now())rates.set(key,bucket={count:0,end:now()+ms})
    if(++bucket.count>cap)reject(429,'Slow down and try again shortly.')
  }
  function processMessage(data,token,ip){
    if(!data||typeof data!=='object')reject(400,'Expected an object')
    for(const [key,c] of pending)if(c.until<=now())pending.delete(key)
    for(const [key,c] of rates)if(c.end<=now())rates.delete(key)
    for(const p of sessions.values())if(p.last<now()-60000)disconnect(p)
    if(rates.size>4096)reject(503,'Server busy')
    take('ip:'+ip,250,1000)
    const {op}=data
    if(op==='challenge'){
      take('inv:'+ip,24,60000)
      if(!timingSafeEqual(digest(invite),digest(text(data.invite,128))))reject(403,'Check the server invite.')
      const name=text(data.name,20)
      if(!namePattern.test(name))reject(400,'Use 2–20 letters, digits or spaces.')
      const pub=Buffer.from(text(data.publicKey,2700),'base64')
      if(pub.length!==ml.lengths.publicKey)reject(400,'Invalid player key')
      if(pending.size>=96)reject(503,'Server busy')
      const id=fingerprint(pub),nonce=code()
      pending.set(nonce,{id,name,pub,ip,until:now()+30000})
      return {id,nonce}
    }
    if(op==='login'){
      take('login:'+ip,24,60000)
      const c=pending.get(data.nonce)
      if(!c||ip!==c.ip)reject(403,'Login expired. Reconnect.')
      pending.delete(data.nonce)
      const {id,name,pub}=c,sig=Buffer.from(text(data.signature,4500),'base64')
      if(sig.length!==ml.lengths.signature||!ml.verify(sig,statement(origin,id,name,data.nonce),pub))
        reject(403,'Player verification failed.')
      if(!records.has(id)&&records.size>=512)reject(403,'Server roster full.')
      if([...sessions.values()].filter(p=>online(p)&&p.id!==id).length>=16)reject(403,'Server full.')
      const p=records.get(id)||{id,friends:[],blocked:[],requests:[],events:[]}
      if(p.login)disconnect(p)
      p.requests??=[]
      Object.assign(p,{name,login:code(),last:now(),pos:null})
      records.set(id,p);sessions.set(p.login,p);save()
      return {token:p.login,id,name,seed}
    }
    const p=sessions.get(token)
    if(!p)reject(401,'Session expired. Join again.')
    p.last=now()
    take('player:'+p.id,18,1000)
    if(op==='leave'){disconnect(p);return {}}
    if(op==='trials'){
      if(frontier.active(p.id))reject(409,'Leave Lantern Quay before entering a trial.')
      return trials.handle(p,data)
    }
    if(op==='frontier'){
      trials.leave(p.id)
      if(data.command)take('frontier:'+p.id,8,1000)
      return frontier.handle(p,data)
    }
    if(op==='sync'){
      p.pos=position(data.pos)
      if(Array.isArray(data.ack))p.events=p.events.filter(e=>!data.ack.slice(0,50).includes(e.id))
      const players=[]
      for(const q of records.values()){
        if(q.id===p.id||hidden(p,q)||(!online(q)&&!p.friends.includes(q.id)))continue
        const shared=frontier.active(q.id)
        players.push({id:q.id,name:q.name,online:!!online(q),pos:online(q)&&!shared?q.pos:null,shared,
          friend:p.friends.includes(q.id),incoming:p.requests.includes(q.id),sent:!!q.requests?.includes(p.id)})
      }
      return {players,events:p.events,blocked:p.blocked.map(id=>({id,name:records.get(id)?.name||'Player'}))}
    }
    take('action:'+p.id,12,10000)
    const q=records.get(data.to)
    if(!q||q===p)reject(400,'Unknown player')
    q.requests??=[]
    if(op==='unblock'){p.blocked=p.blocked.filter(id=>id!==q.id);save();return {}}
    if(hidden(p,q))reject(403,'Player unavailable.')
    const clear=()=>{
      p.requests=p.requests.filter(id=>id!==q.id);q.requests=q.requests.filter(id=>id!==p.id)
      p.friends=p.friends.filter(id=>id!==q.id);q.friends=q.friends.filter(id=>id!==p.id)
      p.events=p.events.filter(e=>e.from!==q.id);q.events=q.events.filter(e=>e.from!==p.id)
    }
    if(op==='block'||op==='remove'||op==='decline'){
      if(op!=='decline')trials.leave(p.id)
      clear()
      if(op==='block')p.blocked.push(q.id)
      save();return {}
    }
    if(op==='request'){
      if(!online(q)||q.requests.includes(p.id)||p.friends.includes(q.id))reject(409,'Player unavailable or request pending.')
      q.requests.push(p.id)
      enqueue(q,{kind:'request',from:p.id,name:p.name})
      return {}
    }
    if(op==='accept'){
      if(!p.requests.includes(q.id))reject(403,'No request to accept.')
      clear();p.friends.push(q.id);q.friends.push(p.id);save()
      enqueue(q,{kind:'accepted',from:p.id,name:p.name})
      return {}
    }
    if(!p.friends.includes(q.id)||!q.friends.includes(p.id)||!online(q))reject(403,'Both players must be online friends.')
    if(op==='message'){
      enqueue(q,{kind:'message',from:p.id,name:p.name,text:text(data.text,240)})
      return {}
    }
    if(op==='pulse'){
      if(frontier.active(p.id)||frontier.active(q.id))reject(409,'Both pilots must be in the campaign.')
      const a=p.pos,b=q.pos
      if(!a||!b||a.r!==b.r||a.frontier!==b.frontier||a.inside!==b.inside||a.i!==b.i||a.j!==b.j||Math.hypot(a.x-b.x,a.y-b.y)>90)
        reject(409,'Move within 90 steps of your friend.')
      if(p.pulse>now())reject(429,'Your healing pulse needs 30 seconds to recharge.')
      p.pulse=now()+30000
      for(const player of [p,q])enqueue(player,{kind:'pulse',from:p.id,name:p.name})
      return {}
    }
    reject(400,'Unknown action')
  }
  return async function handle(req,res){
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Type','application/json')
    const reply=(status,data)=>{res.writeHead(status);res.end(JSON.stringify(data))}
    try{
      if(req.headers.origin!==origin||req.headers.host!==new URL(origin).host)reject(403,'Open the game at the server’s own address.')
      if(req.method!=='POST'||req.headers['content-type']!=='application/json')reject(415,'JSON required')
      let size=0,body=''
      for await(const part of req){
        size+=part.length
        if(size>8192)reject(413,'Message too large')
        body+=part.toString('latin1')
      }
      const data=JSON.parse(Buffer.from(body,'latin1').toString('utf8'))
      reply(200,processMessage(data,req.headers.authorization?.replace(/^Bearer /,''),req.socket.remoteAddress))
    }catch(error){
      reply(error.status||400,{error:error.status?error.message:'Could not accept this request.'})
    }
  }
}
