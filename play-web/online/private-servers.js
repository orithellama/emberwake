import {randomBytes,randomUUID,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {newGame} from '../public/game.js'
import {fail} from './auth.js'
import {drainSaves,hostWorlds} from './worlds.js'
import {initialHero} from './pilot.js'
import {privateMemory} from './private-database.js'

const derive=promisify(scrypt)
let hashing=0
async function passwordHash(password,salt=randomBytes(16).toString('hex')){
  if(typeof password!=='string'||!password.trim()||password.length<8||password.length>80)
    fail(400,'Use a server password of 8–80 characters.')
  if(hashing>=2)fail(429,'Checking other passwords. Try again shortly.')
  hashing++
  try{
    const key=await derive(password,salt,32,{N:32768,r:8,p:1,maxmem:64*1024*1024})
    return salt+':'+key.toString('hex')
  }finally{hashing--}
}
const valid=id=>typeof id==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)
const busy=()=>fail(503,'Private seats are busy. Try again shortly.')
const denied=()=>fail(403,'This server is private. Ask the owner for access.')

// A virtual world gets a dedicated store view. Only its own campaign and
// activity snapshots are writable. No public seats, scores or saves.
function privateStore(db,id,players,store){
  let writer,links
  const sessions=new Map()
  const save=(...args)=>db.save(id,writer,...args)
  return {
    safetyEvent:store.safetyEvent,
    muted:store.muted,
    async acquire(_,host){
      writer=host
      const room=await db.acquire(id,host)
      const names=new Map(room.records.map(p=>[p.id,p.name]))
      links=room.links.map(({source,target,kind})=>({source,target,kind,sender:names.get(source),recipient:names.get(target)}))
      return room
    },
    async release(){},
    async heartbeat(_,host,keys){return keys},
    async join(_,host,key,user){
      const p=players.get(user)
      if(!p||p.room!==id||p.closing)denied()
      const {id:player,name,campaign}=p.profile
      sessions.set(key,player)
      return {id:player,name,campaign,canRename:false}
    },
    async leave(key){sessions.delete(key)},
    async links(){return links},
    async relate(key,target,forward,reverse){
      const source=sessions.get(key)
      if(!source)denied()
      const next=links.filter(l=>!(l.source===source&&l.target===target||l.source===target&&l.target===source))
      const add=(a,b,kind)=>next.push({source:a,target:b,kind})
      if(forward)add(source,target,forward)
      if(reverse)add(target,source,reverse)
      await save('links',next)
      links=next
    },
    async score(){return null},
    async checkpoint(_,host,state){await save('state',state)},
    async saveCampaign(key,data){
      const player=sessions.get(key)
      if(!player)denied()
      await save('campaign',data,player)
    }
  }
}

export function privateServers({store,engine}){
  const db=store.privateRooms??privateMemory()
  const rooms=new Map(),players=new Map()
  let stopped=false

  // Keep the service bounded on the existing machine. Opening a menu or
  // listing servers never allocates a world or starts any simulation.
  async function start(id,{capacity,mode}){
    const previous=rooms.get(id)
    if(previous?.draining||previous?.retryClose)await retire(id,previous)
    if(stopped)busy()
    let room=rooms.get(id)
    if(room?.failed)busy()
    if(!room){
      if(rooms.size>=8)busy()
      room={seats:0}
      rooms.set(id,room)
      const onFault=()=>{
        room.failed=true
        for(const p of players.values())if(p.room===id)p.disconnect()
      }
      room.started=hostWorlds({store:privateStore(db,id,players,store),ids:[1],engine,onFault,mode})
        .catch(error=>{rooms.delete(id);throw error})
    }
    if(room.seats>=capacity)fail(409,'Server full. Wait for a seat to open.')
    room.seats++
    return room.started
  }
  async function retire(id,room){
    // Complete the last checkpoint before any successor loads this room.
    if(!room.draining)room.draining=room.started.then(host=>host.close())
      .then(()=>{rooms.delete(id)},error=>{
        // Keep the writer and unsaved snapshot until a retry succeeds.
        room.retryClose=true
        room.draining=null
        throw error
      })
    return room.draining
  }
  async function join(id,user,_claimedName,disconnect,delta){
    if(!valid(id))denied()
    if(players.has(user))fail(409,'You are already playing on a private server.')
    if(stopped||players.size>=16)busy()
    const player={room:id,disconnect}
    players.set(user,player)
    let room,seat,left=false
    async function leave(){
      if(left)return
      left=true
      try{await seat?.leave()}
      finally{
        players.delete(user)
        if(room&&!--room.seats)await retire(id,room)
      }
    }
    try{
      player.profile=await db.member(id,user)
      const host=await start(id,player.profile)
      room=rooms.get(id)
      const {name,serverName,mode}=player.profile
      seat=await host.worlds.get(1).join(user,name,disconnect,delta)
      if(player.closing)denied()
      return {welcome:{...seat.welcome,serverName,mode},pilotId:seat.pilotId,prepare:seat.prepare,leave,rpc:(body,transport)=>{
        if(player.closing||room.failed||left)denied()
        return seat.rpc(body,transport)
      }}
    }catch(error){await leave();throw error}
  }

  async function request(req,{origin,user,addr,limit}){
    if(!['GET','POST'].includes(req.method))fail(405,'Use GET or POST.')
    const params=new URL(req.url||'/',origin).searchParams
    const q=(params.get('q')||'').trim().slice(0,28),page=Number(params.get('page')||0)
    if(!Number.isInteger(page)||page<0||page>10000)fail(400,'Invalid page.')
    const write=req.method==='POST'
    if(write){
      if(req.headers.origin!==origin||!/^application\/json\b/i.test(req.headers['content-type']))denied()
      limit('private:'+addr,24)
      limit('private-user:'+user,12)
    }
    const pilot=await store.lobbyPilot(user)
    if(!pilot)fail(409,'Create a pilot first.')
    function makeMember(seed){
      const campaign=newGame(seed)
      campaign.hero=initialHero(pilot.name,pilot.hero)
      return {name:pilot.name,id:randomBytes(16).toString('hex'),allowed:true,granted:true,campaign}
    }
    let selected
    if(write){
      const chunks=[]
      let size=0,data
      for await(const part of req){
        if((size+=part.length)>512)fail(413,'Request too large.')
        chunks.push(part)
      }
      try{data=JSON.parse(Buffer.concat(chunks))}catch{fail(400,'Invalid request.')}
      if(data?.op==='create'){
        const name=typeof data.name==='string'?data.name.trim().replace(/ +/g,' '):''
        const {capacity,mode}=data
        const seed=data.seed??413
        if(!/^[A-Za-z0-9][A-Za-z0-9 ._'-]{1,27}$/.test(name))fail(400,'Use 2–28 characters. Begin with a letter or number.')
        if(!Number.isInteger(seed)||seed<1||seed>999999)fail(400,'Choose a seed from 1 to 999999.')
        if(!Number.isInteger(capacity)||capacity<2||capacity>8)fail(400,'Choose a maximum of 2–8 players.')
        if(!['pve','pvp'].includes(mode))fail(400,'Choose PvE or PvP.')
        selected=randomUUID()
        const hash=await passwordHash(data.password)
        await db.create({id:selected,name,seed,owner:user,passwordHash:hash,mode,capacity},makeMember(seed))
      }else if(valid(data?.id)&&data.op==='join'){
        limit('private-attempt:'+user,6)
        const hash=await db.password(data.id)
        const entered=await passwordHash(data.password,hash.split(':')[0])
        if(!timingSafeEqual(Buffer.from(entered),Buffer.from(hash)))fail(403,'Check the server password.')
        await db.accept(data.id,user,hash,makeMember)
        selected=data.id
      }else if(valid(data?.id)&&data.op==='password'){
        await db.changePassword(data.id,user,await passwordHash(data.password))
        for(const [key,p] of players)if(p.room===data.id&&key!==user){
          p.closing=true
          p.disconnect('The server password changed. Enter the new password to rejoin.')
        }
        selected=data.id
      }else if(valid(data?.id)&&data.op==='access'){
        if(typeof data.member!=='string'||!/^[a-f0-9]{32}$/.test(data.member)||typeof data.allow!=='boolean')
          fail(400,'Choose a member and access setting.')
        const target=await db.access(data.id,user,data.member,data.allow)
        const p=players.get(target)
        if(!data.allow&&p?.room===data.id){
          p.closing=true
          p.disconnect('The owner removed your access to this server.')
        }
        selected=data.id
      }else fail(400,'Choose a server action.')
    }
    const [servers,directory]=await Promise.all([db.list(user),db.directory(user,q,page)])
    const more=directory.length>20
    if(more)directory.pop()
    for(const s of [...servers,...directory])s.online=rooms.get(s.id)?.seats??0
    return {pilot:pilot.name,servers,directory,more,page,selected}
  }

  async function prepareUpdate(){
    stopped=true
    // Freeze duels and background checkpoints in all rooms immediately.
    // Share one database writer between them alongside the official world.
    const saves=[]
    for(const [id,room] of rooms){
      if(room.draining||room.retryClose)saves.push(()=>retire(id,room))
      else{
        const host=await room.started
        host.beginUpdate()
        saves.push(host.prepareUpdate)
      }
    }
    await drainSaves(saves)
  }
  return {request,join,prepareUpdate,async close(){
    stopped=true
    await drainSaves([...rooms].map(([id,room])=>()=>retire(id,room)))
  }}
}
