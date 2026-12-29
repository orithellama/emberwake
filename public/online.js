import {fingerprint} from './campaign-input.js'
import {updatePeers} from './friends.js'
import {enterFrontier} from './shared.js'
import {icon} from './art/icons.js'
import {courierPortrait} from './art/courier.js'
import {socialPanel} from './online-social.js'
import {duelPanel} from './duel.js'
import {localBiome} from './forecast.js'

const prefix='emberwake:online:'
const interrupted='Connection lost. Rejoin a world to resume your last saved campaign.'

// Official play is a separate page lifecycle. Never fall back to a local
// slot, even if the world is full, the token expires or a save is rejected.
export function officialWorld({world,current,correct,show,activity,back,toast,el,btn}){
  let socket,session,serial=0,closed=false,leaving=false,syncing=false
  let foundPit=false,seq=0,inputTimer
  let inputs=[]
  // Predict locally, then send compact input batches in socket order. Never
  // send a save, rewards, or an asserted player position to the server.
  function input(command){
    if(closed||leaving||!session)return
    if(command[4]==='pointermove'&&inputs.at(-1)?.[4]==='pointermove')inputs.pop()
    inputs.push(command)
    if(inputs.length>=45)sendInputs()
    else inputTimer??=setTimeout(sendInputs,100)
  }
  function sendInputs(){
    clearTimeout(inputTimer)
    inputTimer=null
    if(closed||!inputs.length)return
    const batch=inputs
    inputs=[]
    const check=++seq%20===0?fingerprint(current().s):undefined
    void rpc({op:'play',seq,inputs:batch,check}).then(reply=>{
      if(!closed&&!leaving&&reply.state)correct(reply.state)
    }).catch(error=>lobby(error.message))
  }
  let poll,autosave,roster,exitFrontier,writing,saveHint='',social,next
  const waiting=new Map()
  const rosters={sync:new Map(),frontier:new Map()}
  const loading=document.querySelector('#loading')
  function lobby(message='',expired=false){
    if(closed)return
    closed=true
    clearTimeout(inputTimer)
    clearTimeout(poll)
    clearTimeout(autosave)
    for(const task of waiting.values()){
      clearTimeout(task.timer)
      task.reject(Error(message||interrupted))
    }
    waiting.clear()
    socket?.close()
    try{
      if(expired){
        sessionStorage.removeItem(prefix+'token')
        sessionStorage.removeItem(prefix+'name')
      }
      if(message)sessionStorage.setItem(prefix+'error',message)
    }catch{}
    location.replace('/worlds.html')
  }
  function rpc(data){
    if(data.op==='frontier'||data.op==='duel')sendInputs()
    return new Promise((resolve,reject)=>{
      if(closed||socket.readyState!==WebSocket.OPEN)return reject(Error(interrupted))
      const requestId=++serial
      const payload=JSON.stringify({...data,requestId})
      socket.send(payload)
      const timer=setTimeout(()=>lobby(interrupted),15000)
      waiting.set(requestId,{resolve,reject,timer,op:data.op})
    })
  }
  function receive(event){
    let reply
    try{reply=JSON.parse(event.data)}catch{return lobby(interrupted)}
    const task=waiting.get(reply?.requestId)
    if(!task)return
    waiting.delete(reply.requestId)
    clearTimeout(task.timer)
    if(reply.error){
      task.reject(Error(reply.error))
      if(reply.status===401)lobby(reply.error,true)
    }else{
      const result=reply.result
      if(task.op==='frontier'&&current()){
        if(result.earned)current().xp(result.earned)
        if(result.me?.skullUntil)current().s.skullUntil=result.me.skullUntil
      }
      if(result.updates){
        const view=rosters[task.op]
        for(const id of result.gone)view.delete(id)
        for(const p of result.updates)view.set(p.id,p)
        result.players=[...view.values()]
      }
      task.resolve(result)
    }
  }

  async function join(start){
    loading.textContent='Joining World '+world+'…'
    try{
      // The lobby lists the enabled worlds. The socket server checks the
      // selected world is still hosted and has a seat when we arrive.
      if(!/^([1-9]|10)$/.test(world))return lobby('Select an official world.')
      // Only the loopback demo uses a name as a test token.
      const token=sessionStorage.getItem(prefix+'token')||undefined
      const name=sessionStorage.getItem(prefix+'name')
      if(!name)return lobby('Sign in to join a world.')
      const url=new URL('/ws/'+world,location.origin)
      url.protocol=url.protocol==='https:'?'wss:':'ws:'
      socket=new WebSocket(url)
      socket.onmessage=receive
      socket.onclose=event=>lobby(event.reason||interrupted,event.code===4401)
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error('World took too long to answer.')),12000)
        socket.onopen=()=>{clearTimeout(timer);resolve()}
        socket.onerror=()=>{clearTimeout(timer);reject(Error('Could not connect to this world.'))}
      })
      const result=await rpc({op:'join',world:Number(world),token,name,delta:true})
      if(result.world!==Number(world)||!Number.isInteger(result.seed))throw Error('Unexpected world. Please try again.')
      const {campaign,...info}=result
      session=info
      social=socialPanel({rpc,session,toast,el,btn,onRename:({name,canRename})=>{
        if(sessionStorage.getItem(prefix+'token')===session.name)sessionStorage.setItem(prefix+'token',name)
        sessionStorage.setItem(prefix+'name',name)
        Object.assign(session,{name,canRename})
        current().s.hero.name=name
      }})
      try{start(result.seed,campaign)}catch{
        return lobby('Could not open this campaign. Your previous checkpoint was kept.')
      }
      // A tab restored from the back/forward cache must obtain a fresh seat.
      window.addEventListener('pageshow',e=>{if(e.persisted)location.replace('/worlds.html')})
      window.addEventListener('pagehide',()=>{
        if(!closed&&!leaving)void flush().catch(()=>{})
        closed=true
        clearTimeout(autosave)
        clearTimeout(poll)
        socket.close()
      })
      void sync()
    }catch(error){lobby(error.message)}
  }
  async function sync(){
    if(closed||leaving||syncing)return
    syncing=true
    try{
      const {players,online,events,revision}=await rpc({op:'sync'})
      if(closed||leaving)return
      updatePeers(current(),players)
      social.sync(events,revision)
      const g=current()
      if(!foundPit&&!g.s.inside&&localBiome(g.s,g.zone)==='desert'){
        foundPit=true
        toast('Desert duels · M → Teleports → Duel Arena')
      }
      if(roster?.root.isConnected)roster.paint(online)
      else roster=null
      poll=setTimeout(sync,document.hidden?2500:250)
    }catch(error){lobby(error.message)}
    finally{syncing=false}
  }

  // Coalesce frequent game events, serialize saves, and wait for the latest
  // confirmed checkpoint before surrendering a seat to another player.
  async function flush(){
    clearTimeout(autosave)
    autosave=null
    sendInputs()
    if(writing)return writing
    if(closed)return
    writing=rpc({op:'save'})
    try{
      await writing
      saveHint=''
    }finally{writing=null}
  }
  function checkpoint(){
    if(!autosave&&!leaving&&!closed)autosave=setTimeout(()=>saveNow(false),15000)
  }
  async function saveNow(manual=true){
    try{
      await flush()
      if(manual)toast('Campaign saved to your account')
    }catch(error){
      saveHint=error.message
      toast('Save failed · '+saveHint)
      checkpoint()
    }
  }
  async function leave(discard=false){
    if(leaving||closed)return
    leaving=true
    clearTimeout(poll)
    loading.textContent='Saving campaign…'
    loading.hidden=false
    try{
      if(!discard)await flush()
      await rpc({op:'leave'})
      lobby()
    }catch(error){
      if(closed)return
      leaving=false
      loading.hidden=true
      saveHint=error.message
      show()
      checkpoint()
      void sync()
    }
  }

  function travel(place,buyer){
    roster=null
    exitFrontier?.()
    exitFrontier=null
    const arena=place==='arena',wilderness=place==='wild'
    const body=activity(arena?'Duel Arena':wilderness?'Wilderness':'Lantern Quay')
    body.classList.add('friends')
    if(arena)duelPanel(body,{rpc,session,show:back,el,btn})
    else exitFrontier=enterFrontier(body,rpc,back,{social,buyer,wilderness})
  }
  function destinations(body){
    const paths=el('div','waystoneRoutes')
    for(const [id,title,art,desc] of [
      ['town','Trade & raids','coin','Meet other players at Lantern Quay. Trade, join a guild or start a raid.'],
      ['arena','Duel Arena','sun','Challenge another player in Sunscar Pit. Ranked duels use equal gear.'],
      ['wild','Wilderness','skull','Open PvP. Attack another player and city guards hunt you for one hour.']
    ]){
      const route=btn('',()=>travel(id),'waystoneRoute')
      route.setAttribute('aria-label',title)
      const label=el('span')
      label.append(el('strong','',title),el('small','',desc))
      route.append(icon(art),label,el('span','routeArrow','›'))
      paths.append(route)
    }
    body.append(paths)
  }
  function panel(body){
    body.classList.add('friends')
    const head=el('div','row')
    const who=el('div','info',session.name+' · World '+world)
    const count=el('div','desc','Connecting…')
    who.append(count)
    head.append(courierPortrait(current().s),who,btn('Leave world',()=>leave()))
    const scores=el('a','action','Highscores ↗')
    scores.href='/highscores.html';scores.target='_blank';scores.rel='noopener'
    head.insertBefore(scores,head.lastChild)
    body.append(head)
    if(saveHint){
      const retry=btn('Retry save',async()=>{
        await saveNow()
        if(body.isConnected)show()
      })
      const abandon=btn('Leave without saving',()=>{
        abandon.textContent='Discard unsaved changes?'
        abandon.onclick=()=>leave(true)
      })
      body.append(el('p','serverNotice','Save failed · '+saveHint),retry,abandon)
    }
    const pilots=el('div')
    body.append(pilots)
    social.mount(pilots,{trade:buyer=>travel('town',buyer),...next})
    next=null
    roster={root:body,paint(online){
      const summary=online+' online'
      if(count.textContent!==summary)count.textContent=summary
    }}
  }
  function contact(pilot){
    next=pilot?{pilot}:{chat:true}
    show()
  }
  return {join,leave,panel,destinations,contact,input,checkpoint,saveNow,settings:body=>social.settings(body),world,connected:true}
}
