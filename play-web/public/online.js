import {stepsPerSecond,checkInterval} from './campaign-input.js'
import {predictionCheck} from './encounter.js'
import {surfaceReplica} from './living.js'
import {applyExchange} from './exchange-goods.js'
import {medicineAid} from './specialist-skills.js'
import {socketWindow} from './socket-window.js'
import {inputPacer,syncDelay} from './game-traffic.js'
import {updatePeers} from './friends.js'
import {applyRoster} from './peer-wire.js'
import {enterFrontier,openExchange,visitHouse} from './shared.js'
import {icon} from './art/icons.js'
import {courierPortrait} from './art/courier.js'
import {socialPanel} from './online-social.js'
import {duelPanel} from './duel.js'
import {localBiome} from './forecast.js'
import {updateNotice} from './update-notice.js'

const prefix='emberwake:online:'
const interrupted='Connection lost. Rejoin a world to resume your last saved campaign.'

// Official play is a separate page lifecycle. Never fall back to a local
// slot, even if the world is full, the token expires or a save is rejected.
export function officialWorld({world,current,correct,show,activity,back,toast,el,btn,pause}){
  const server=new URLSearchParams(location.search).get('server')??undefined
  const demo=document.querySelector('meta[name="emberwake-online"]')?.dataset.auth==='local'
  const destination=server===undefined?'/worlds':'/my-servers'
  let socket,session,serial=0,closed=false,leaving=false,syncing=false
  const population=document.getElementById('worldOnline')
  const surface=server===undefined?surfaceReplica():null
  let lastCount,starfall=false,lastSent
  let foundPit=false,seq=0,inputTimer
  let inputs=[],ahead=0,lagNotice,recheck=false,confirming=0
  const outbound=socketWindow(payload=>socket.send(payload))
  let pacing=inputPacer(),deadline=Infinity,activityUntil=0
  const stalled=()=>confirming!==0||ahead>=stepsPerSecond||waiting.size>=16
  // Predict locally, then send compact input batches in socket order. Never
  // send a save, rewards, or an asserted player position to the server.
  function input(command){
    if(closed||leaving||recovering||!session)return
    if(command[4]==='pointermove'&&inputs.at(-1)?.[4]==='pointermove')inputs.pop()
    if(command[0]==='pilot'&&command[1]==='stick'&&inputs.at(-1)?.[1]==='stick')inputs.pop()
    inputs.push(command)
    if(command[0]==='step'&&++ahead===stepsPerSecond){
      clearTimeout(lagNotice)
      lagNotice=setTimeout(()=>{
        if(stalled()&&!closed&&!leaving&&!recovering)toast('Waiting for the world…')
      },400)
    }
    const now=performance.now()
    const due=pacing.deadline(command,now,outbound.congested)
    if(inputs.length>=45)sendInputs()
    else if(due<deadline){
      clearTimeout(inputTimer)
      deadline=due
      inputTimer=setTimeout(sendInputs,due-now)
    }
  }
  function sendInputs(){
    clearTimeout(inputTimer)
    inputTimer=null
    deadline=Infinity
    if(closed||!inputs.length)return
    pacing.sent(performance.now())
    const batch=inputs
    inputs=[]
    seq++
    lastSent=surface?.checkpoint(current())
    const baseline=lastSent
    if(recheck){confirming=seq;recheck=false}
    const check=seq%checkInterval===0||confirming===seq?predictionCheck(current()):undefined
    void rpc({op:'play',seq,inputs:batch,check}).then(reply=>{
      if(reply.seq===confirming)confirming=0
      if(closed||leaving)return
      if(!reply.state){
        if(reply.area)surface?.receive(current(),reply.area,baseline)
        return
      }
      // Never replace newer predicted steps with an earlier snapshot.
      // Pause prediction only during the one follow-up to a late correction.
      if(seq!==reply.seq||inputs.length){
        if(reply.seq%checkInterval===0)recheck=true
        return
      }
      correct(reply.state,undefined,reply.hurt)
      surface?.attach(current(),reply.area)
    }).catch(error=>lobby(error.message))
  }
  let poll,autosave,roster,exitFrontier,writing,saveHint='',social,next
  const waiting=new Map()
  const rosters={sync:new Map(),frontier:new Map()}
  const loading=document.querySelector('#loading')
  let islandController
  function stop(message){
    closed=true
    islandController?.abort()
    clearTimeout(inputTimer)
    clearTimeout(poll)
    clearTimeout(autosave)
    rejectWaiting(message||interrupted)
  }
  const updates=updateNotice({
    container:document.getElementById('hud'),
    onHold(){
      // Stop predicting and sending input. The host owns the last save and
      // closes the seat only after committing it. Keep the account cookie.
      stop('World update in progress')
      inputs=[]
      exitFrontier?.()
      document.getElementById('panel').replaceChildren()
      loading.hidden=true
      pause()
    },
    onReady:()=>location.replace(destination)
  })
  function lobby(message='',expired=false){
    if(closed||recovering&&!expired)return
    stop(message)
    socket?.close()
    try{
      if(expired){
        sessionStorage.removeItem(prefix+'token')
        sessionStorage.removeItem(prefix+'name')
      }
      if(message)sessionStorage.setItem(prefix+'error',message)
    }catch{}
    location.replace(destination)
  }
  function rpc(data){
    if(['exchange','rally','aid'].includes(data.op))sendInputs()
    if(data.op==='frontier'||data.op==='duel'){
      activityUntil=data.exit?0:performance.now()+700
      sendInputs()
    }
    return new Promise((resolve,reject)=>{
      if(closed||recovering&&data.op!=='join')return reject(Error(interrupted))
      if(socket.readyState!==WebSocket.OPEN||waiting.size>=48){
        if(session&&!leaving)void recover()
        return reject(Error(interrupted))
      }
      const requestId=++serial
      const payload=JSON.stringify({...data,requestId})
      const steps=data.op==='play'?data.inputs.filter(a=>a[0]==='step').length:0
      const timer=setTimeout(()=>{
        if(recovering)rejectWaiting()
        else if(session&&!leaving)void recover()
        else lobby(interrupted)
      },15000)
      waiting.set(requestId,{resolve,reject,timer,op:data.op,steps})
      outbound.enqueue(requestId,payload)
    })
  }
  function receive(event){
    let reply
    try{reply=JSON.parse(event.data)}catch{return lobby(interrupted)}
    if(reply?.update){
      updates.receive(reply.update)
      if(!reply.requestId||updates.held)return
    }
    const task=waiting.get(reply?.requestId)
    if(!task)return
    // A rejected batch leaves a gap in the input sequence. Discard unsent
    // requests before freeing a slot, then resume from the host checkpoint.
    if(reply.error&&reply.status===429&&task.op==='play'&&!leaving)return void recover()
    if(reply.error&&reply.status===401)return lobby(reply.error,true)
    // Sample the regular roster sync, which runs even when standing still.
    // Joining, saving and replaying inputs involve extra server work.
    if(!outbound.acknowledge(reply.requestId,task.op==='sync'&&!reply.error&&!document.hidden,reply.timing))return
    waiting.delete(reply.requestId)
    clearTimeout(task.timer)
    ahead-=task.steps
    if(reply.error){
      task.reject(Object.assign(Error(reply.error),{status:reply.status}))
    }else{
      const result=reply.result
      if((task.op==='frontier'||task.op==='exchange')&&current()){
        if(result.exchangeDelta)applyExchange(current().s,result.exchangeDelta)
        if(result.earned)current().xp(result.earned)
        if(result.me?.skullUntil)current().s.skullUntil=result.me.skullUntil
      }
      if(task.op==='aid'&&current()){
        current().s.adventure.mana=result.mana
        current().s.aidReady=result.aidReady
        if(result.trained)medicineAid(current())
      }
      if(task.op==='rally'&&current()){
        const {s}=current()
        if(s.pin?.fish!==undefined)s.fishing.track=null
        s.pin=result.pin
      }
      if(result.updates)result.players=applyRoster(rosters[task.op],result)
      task.resolve(result)
    }
  }

  let recovering=false
  function rejectWaiting(message=interrupted){
    outbound.clear()
    clearTimeout(lagNotice)
    ahead=0
    recheck=false
    confirming=0
    for(const task of waiting.values()){
      clearTimeout(task.timer)
      task.reject(Error(message))
    }
    waiting.clear()
  }
  async function connect(){
      // A fresh tab has no cached name. The official host resolves the
      // pilot from its session cookie. Only the local demo needs a token.
      const token=demo?sessionStorage.getItem(prefix+'token')||undefined:undefined
      const name=demo?sessionStorage.getItem(prefix+'name')||token:undefined
      if(demo&&!name)throw Error('Choose a local pilot.')
      const url=new URL('/ws/'+world,location.origin)
      url.protocol=url.protocol==='https:'?'wss:':'ws:'
      const connection=socket=new WebSocket(url)
      connection.onmessage=e=>{if(socket===connection)receive(e)}
      connection.onclose=event=>{
        if(socket!==connection||closed)return
        if(event.code===4412)return updates.disconnected()
        if(recovering){rejectWaiting();return}
        if(session&&!leaving&&[1001,1006,1011,1012,1013].includes(event.code))void recover()
        else lobby(event.reason||interrupted,event.code===4401)
      }
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error('World took too long to answer.')),12000)
        socket.onopen=()=>{clearTimeout(timer);resolve()}
        socket.onerror=()=>{clearTimeout(timer);reject(Error('Could not connect to this world.'))}
      })
      if(!recovering)loading.textContent='Loading your pilot…'
      const result=await rpc({op:'join',world:Number(world),server,token,name,delta:true})
      if(result.world!==Number(world)||!Number.isInteger(result.seed))throw Error('Unexpected world. Please try again.')
      return result
  }
  // Acquire a new seat and restore the host checkpoint. Never retry a trade,
  // attack, or any other unconfirmed request from the previous connection.
  async function recover(){
    if(closed||recovering||leaving)return
    recovering=true
    clearTimeout(poll);clearTimeout(autosave);clearTimeout(inputTimer)
    poll=autosave=inputTimer=null
    pacing=inputPacer()
    deadline=Infinity
    activityUntil=0
    rejectWaiting()
    socket?.close()
    inputs=[]
    loading.hidden=false
    loading.textContent='Connection lost · Reconnecting…'
    exitFrontier?.()
    exitFrontier=roster=null
    for(const delay of [600,1300,2500,5000,9000,12000]){
      await new Promise(resolve=>setTimeout(resolve,delay+Math.random()*250))
      if(closed)return
      try{
        const {campaign,area,...info}=await connect()
        if(closed)return socket.close()
        if(!campaign||info.id!==session.id||info.seed!==session.seed)break
        Object.assign(session,info)
        rosters.sync.clear();rosters.frontier.clear()
        seq=0
        lastSent=undefined
        correct(campaign,'reconnect')
        surface?.attach(current(),area??null)
        recovering=false
        loading.hidden=true
        toast('Reconnected · Last server save restored')
        void sync()
        return
      }catch(error){
        if(closed)return
        socket?.close()
        if([401,403].includes(error.status))break
      }
    }
    recovering=false
    lobby(interrupted)
  }

  async function join(start){
    loading.textContent=server?'Joining private server…':'Joining World '+world+'…'
    try{
      // The lobby lists the enabled worlds. The socket server checks the
      // selected world is still hosted and has a seat when we arrive.
      if(!/^([1-9]|10)$/.test(world))return lobby('Select an official world.')
      const result=await connect()
      if(closed)return
      if(result.island){
        loading.textContent='Sailing to Gullwake Isle…'
        const {visitIsland}=await import('./island.js')
        if(closed)return
        islandController=new AbortController()
        const {signal}=islandController
        window.addEventListener('pageshow',e=>{if(e.persisted)location.replace(destination)},{signal})
        window.addEventListener('pagehide',()=>socket.close(),{signal})
        const arrival=await visitIsland({rpc,signal,leave:()=>lobby(),landing:result.island,firstVisit:result.firstVisit,hero:result.campaign.hero})
        if(closed)return
        islandController.abort()
        islandController=null
        result.campaign=arrival.campaign
        result.area=arrival.area
        delete result.island
        delete result.firstVisit
      }
      const {campaign,area,...info}=result
      session=info
      social=socialPanel({rpc,session,toast,el,btn,onRename:({name,canRename})=>{
        if(demo){
          if(sessionStorage.getItem(prefix+'token')===session.name)sessionStorage.setItem(prefix+'token',name)
          sessionStorage.setItem(prefix+'name',name)
        }
        Object.assign(session,{name,canRename})
        current().s.hero.name=name
      }})
      try{
        start(result.seed,campaign,()=>surface?.attach(current(),area))
        if(server)toast(session.mode==='pvp'?'PvP everywhere · Attack nearby rivals. Banks are exposed.':'PvE only · Player attacks disabled')
      }catch{
        return lobby('Could not open this campaign. Your previous checkpoint was kept.')
      }
      // A tab restored from the back/forward cache must obtain a fresh seat.
      window.addEventListener('pageshow',e=>{if(e.persisted)location.replace(destination)})
      document.addEventListener('visibilitychange',()=>{
        if(!document.hidden&&!syncing&&!recovering&&!closed&&!leaving){
          clearTimeout(poll)
          void sync()
        }
      })
      window.addEventListener('pagehide',()=>{
        if(!closed&&!leaving)void flush().catch(()=>{})
        closed=true
        clearTimeout(autosave)
        clearTimeout(poll)
        rejectWaiting()
        socket.close()
      })
      void sync()
    }catch(error){lobby(error.message)}
  }
  async function sync(deferredAt){
    if(closed||leaving||syncing||recovering)return
    const started=performance.now()
    // Reserve slots for ordered input under pressure, but never starve
    // incoming damage and roster updates on a slow link.
    deferredAt??=started
    if(outbound.congested&&started-deferredAt<250){
      poll=setTimeout(sync,35,deferredAt)
      return
    }
    syncing=true
    try{
      const baseline=lastSent??{retired:0}
      const {players,online,events,revision,wounded,area,assist}=await rpc({op:'sync',motion:true})
      if(closed||leaving)return
      if(assist){
        // A late sync must not rewind newer movement. The next replay
        // checkpoint also reconciles loot if prediction has moved ahead.
        if(!ahead&&!inputs.length)correct(assist)
        toast('Assist · Hunt XP earned')
      }
      surface?.receive(current(),area,baseline)
      if(area&&starfall!==area.starfall){
        starfall=area.starfall
        population?.classList.toggle('starfall',starfall)
        if(starfall)toast('Starfall · Check the Bloomreach hunt under P → World board')
      }
      if(wounded){
        correct(wounded,'hit')
        surface?.attach(current())
      }
      updatePeers(current(),players)
      if(population&&online!==lastCount&&Number.isSafeInteger(online)){
        lastCount=online
        population.textContent=online+' online'
        document.querySelector('#worldStats .playerTotal').textContent=online
        population.title=server===undefined?'Players in World '+world:'Players on this private server'
        population.hidden=false
      }
      social.sync(events,revision)
      const g=current()
      if(session.mode!=='pve'&&!foundPit&&!g.s.inside&&localBiome(g.s,g.zone)==='desert'){
        foundPit=true
        toast('Sunscar Pit · P → Duel Arena')
      }
      if(roster?.root.isConnected)roster.paint(online)
      else roster=null
      const now=performance.now()
      poll=setTimeout(sync,syncDelay(now-started,pacing.active(now)||g.cd>0||g.hurt>0,document.hidden,now<activityUntil))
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
    if(!recovering&&!autosave&&!leaving&&!closed)autosave=setTimeout(()=>saveNow(false),15000)
  }
  async function saveNow(manual=true){
    try{
      await flush()
      if(manual)toast('Campaign saved to your account')
    }catch(error){
      if(closed)return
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

  function travel(place,buyer,returnTo=back){
    roster=null
    exitFrontier?.()
    exitFrontier=null
    const arena=place==='arena',wilderness=place==='wild',backLabel=returnTo===show?'‹ Players':'‹ Teleports'
    const body=activity(arena?'Duel Arena':wilderness?'Wilderness':'Lantern Quay')
    body.classList.add('friends')
    if(arena)duelPanel(body,{rpc,session,show:returnTo,el,btn,opponent:buyer,backLabel})
    else exitFrontier=enterFrontier(body,rpc,returnTo,{social,buyer,wilderness,initial:place,backLabel})
  }
  function shop(owner,buyer){
    const root=activity(buyer?'Direct trade':'Player exchange')
    root.classList.add('friends')
    openExchange(root,rpc,owner,show,buyer)
  }
  function visit(owner=session){
    const root=activity(owner===session?'My house':owner.name+' · House visit')
    root.classList.add('friends')
    visitHouse(root,rpc,owner,owner===session,show)
  }
  async function board(){
    const body=activity('World board')
    body.classList.add('friends')
    body.append(btn('‹ Players',show))
    const row=(title,detail,action)=>{
      const block=el('div','row'),copy=el('div','info',title)
      copy.append(el('div','desc',detail))
      block.append(copy)
      if(action)block.append(action)
      body.append(block)
    }
    try{
      const data=await rpc({op:'board'})
      if(!body.isConnected)return
      const time=t=>new Date(t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})
      const e=data.schedule
      if(e){
        const {i,j}=e.site
        const state=e.defeated?'Defeated · Next hunt at '+time(e.until+600000):e.active?'Live until '+time(e.until):'Appears at '+time(e.until)
        row('World boss · '+e.name,state+' · Bloomreach '+i+', '+(-j)+' · Every 15 minutes for 5 minutes. Strike alongside other hunters to share rewards.',btn('Pin clearing',async()=>{
          try{await rpc({op:'rally'});toast('Starfall clearing pinned')}catch(error){toast(error.message)}
        }))
      }
      row('Eight-player parties','Invite teammates from Players or right-click a pilot. Clear one Expedition guardian to open the three-floor Eclipse raid for your party.',btn('Join raid',()=>travel('raid')))
      row('Party dungeon · Eclipse','Enter an instance shared only by your party. Unqualified pilots start in Expedition.',btn('Group dungeon',()=>travel('eclipse')))
      body.append(el('h3','','Weekly raid cup'))
      row('Your score · '+data.score+'   ★ '+data.titles+' titles','Ends '+new Date(data.until).toLocaleString()+'. Paid guardian kills score 1 in Raid, 2 in Expedition and 3 in Eclipse. Winner earns 25 Quay crowns.')
      for(const [i,p] of data.standings.entries())row((i+1)+' · '+p.name,p.score+' points')
      if(!server){
        body.append(el('h3','','Wanted · Wilderness'))
        row(data.wanted.length?'12 crowns per bounty':'No posted bounties','Only active outlaws outside your party and alliance are posted. Each pays once an hour. Attacking a player marks you too.',btn('Wilderness',()=>travel('wild')))
        for(const p of data.wanted)row(p.name,'Wanted until '+time(p.until))
      }
      body.append(btn('Refresh board',board))
    }catch(error){toast(error.message)}
  }
  function destinations(body){
    const paths=el('div','waystoneRoutes')
    for(const [id,title,art,caption,desc] of [
      ['town','Trade & raids','coin','Lantern Quay','Meet other players at Lantern Quay. Trade, join a guild or start a raid.'],
      ['arena','Duel Arena','sun',server?'Private duels':'Ranked duels','Challenge another player in Sunscar Pit. Ranked duels use equal gear.'],
      ['wild','Wilderness','skull','Open PvP','Open PvP. Attack another player and city guards hunt you for one hour.']
    ]){
      if(session.mode==='pve'&&id!=='town')continue
      const route=btn('',()=>travel(id),'waystoneRoute')
      route.setAttribute('aria-label',title)
      route.dataset.activity=id
      route.title=server&&id==='arena'?'Private duel · No official ranking.':session.mode==='pvp'&&id==='wild'?'Every zone allows PvP. No skull penalty.':desc
      const label=el('span')
      label.append(el('strong','',title),el('small','',caption))
      route.append(icon(art),label,el('span','routeArrow','›'))
      paths.append(route)
    }
    body.append(paths)
  }
  function panel(body){
    body.classList.add('friends')
    const head=el('div','row')
    const who=el('div','info',session.name+' · '+(session.serverName?session.serverName+' · '+(session.mode==='pvp'?'PvP everywhere':'PvE only'):'World '+world))
    const count=el('div','desc','Connecting…')
    who.append(count)
    head.append(courierPortrait(current().s),who,btn('Leave world',()=>leave()))
    const scores=el('a','action','Highscores ↗')
    scores.href='/highscores';scores.target='_blank';scores.rel='noopener'
    if(!server)head.insertBefore(scores,head.lastChild)
    body.append(head)
    const shortcuts=el('div','actions')
    if(!server)shortcuts.append(btn('Exchange',()=>shop()))
    if(session.mode!=='pve')shortcuts.append(btn('Duel Arena',()=>travel('arena',null,show)),btn('Wilderness',()=>travel('wild',null,show)))
    shortcuts.append(btn('World board',board),btn('Raid',()=>travel('raid')),btn('My house',()=>visit()))
    body.append(shortcuts)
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
    social.mount(pilots,{
      trade:server?buyer=>travel('town',buyer,show):buyer=>shop(null,buyer),
      challenge:session.mode==='pve'?null:opponent=>travel('arena',opponent,show),
      shop:server?null:shop,visit,
      aid:async p=>'Restored '+(await rpc({op:'aid',target:p.id})).hp+' HP to '+p.name+'.',...next})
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
  return {
    get pingMs(){return outbound.pingMs},
    get serverMs(){return outbound.serverMs},
    get queueMs(){return outbound.queueMs},
    get syncMs(){return outbound.syncMs},
    get recovering(){return recovering},
    get updating(){return updates.held},
    get stalled(){return stalled()},
    join,leave,panel,destinations,contact,input,checkpoint,saveNow,settings:body=>social.settings(body),world,connected:true
  }
}
