import {actor} from './art/actors.js'
import {icon} from './art/icons.js'

// Paint the stone ring once. Only the standards, dust and fighters animate.
function sunscar(canvas){
  const w=canvas.width=360,h=canvas.height=106
  const scene=document.createElement('canvas')
  scene.width=w;scene.height=h
  const art=scene.getContext('2d')
  const box=(x,y,width,height,color)=>{
    art.fillStyle=color
    art.fillRect(x,y,width,height)
  }
  const ellipse=(x,y,a,b,color)=>{
    for(let i=-b;i<=b;i++){
      const span=Math.round(a*Math.sqrt(1-i*i/(b*b)))
      box(x-span,y+i,2*span+1,1,color)
    }
  }
  const sky=['#654272','#904c70','#bb5a6c','#db6862','#f9855e','#ffad64','#ffd780']
  sky.forEach((c,i)=>box(0,i*8,360,10,c))
  ellipse(180,35,23,23,'#ffc460')
  ellipse(180,35,19,19,'#fff6ab')
  for(let i=0;i<17;i++)box((83*i)%360,(25*i)%44+5,9+i*2,1,'#ffb56690')
  for(let i=0;i<3;i++)box(164-3*i,34+i*4,35+i*3,1+i,'#ffad64')
  for(const [x,y,a] of [[58,24,44],[112,33,26],[272,19,48],[312,31,37]]){
    for(let j=0;j<a;j++){
      box(x-j,y+j,j+1,1,'#ffae63')
      box(x+1,y+j,j,1,'#aa5061')
    }
  }
  for(let x=0;x<w;x++){
    const dune=Math.round(51+5*Math.sin(x*.027)+4*Math.cos(x*.05))
    box(x,dune,1,55,'#df6954')
    box(x,dune+2,1,55,'#b74a51')
    box(x,Math.round(56+6*Math.cos(x*.035)),1,56,'#ffa448')
    box(x,Math.round(62+2*Math.cos(x*.07)),1,51,'#d56b41')
  }
  for(const x of [18,77,283,342]){
    const y=x===77||x===283?43:29
    box(x-6,y,13,72-y,'#643448')
    box(x-5,y,7,72-y,'#a34542')
    box(x-4,y,2,72-y,'#e3844e')
    for(const dy of [0,5,68-y]){
      box(x-9,y+dy,19,4,'#592d41')
      box(x-9,y+dy,13,2,'#dc7946')
      box(x-9,y+dy,7,1,'#ffe07d')
    }
    box(x-1,y-22,2,22,'#461f39')
    box(x-2,y-22,4,3,'#ffda65')
  }
  ellipse(180,87,152,23,'#73364a')
  ellipse(180,84,152,23,'#ffcb71')
  ellipse(180,84,146,21,'#ad5041')
  ellipse(180,84,138,19,'#ffac53')
  ellipse(180,84,75,11,'#ffce7b')
  ellipse(180,84,71,10,'#ffac53')
  for(let i=0;i<125;i++)box((i*97)%360,68+(i*11)%40,1+i%4,1,i%3?'#ac493639':'#ffe98775')
  const ctx=canvas.getContext('2d')
  ctx.imageSmoothingEnabled=false
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const sprites=new Map()
  let previous=-Infinity,start=-Infinity,played
  return (time,state)=>{
    if(!canvas.isConnected)return
    if(state?.last&&state.last.round!==played){
      played=state.last.round
      start=time
    }else if(!state?.last){played=null;start=-Infinity}
    if(time-previous<(reduced?500:50))return
    previous=time
    ctx.drawImage(scene,0,0)
    const t=reduced?0:time/220
    for(const x of [18,77,283,342]){
      const y=x===77||x===283?43:29
      for(let j=0;j<20;j++){
        const wave=Math.round(Math.sin(j*.33-t)*1.5)
        ctx.fillStyle=x<180?'#136879':'#982951'
        ctx.fillRect(x+j+1,y-19+wave,1,11-Math.floor(j/3))
        ctx.fillStyle='#ffdc7e'
        ctx.fillRect(x+j+1,y-18+wave,1,1)
      }
    }
    for(let i=0;i<36;i++){
      ctx.fillStyle=i%2?'#ffedab':'#ffd893'
      ctx.fillRect(Math.floor((i*97+t*7)%360),Math.round(56+37*Math.sin(i*53+t*.14)),1+i%2,1)
    }
    const progress=reduced?1:Math.min(1,(time-start)/820)
    for(const side of [0,1]){
      const x=Math.round(180+(side?1:-1)*(65-47*Math.sin(progress*Math.PI)))
      const move=side?state?.last?.rival:state?.last?.move
      const pose=progress===1?'idle:sword':({guard:'brace:shield',strike:'strike:sword',feint:'thrust:sword'}[move]||'hurt:sword')
      const frame=progress===1?Math.floor(t*1.35)%12:Math.floor(progress*12)
      const key=[side,pose,frame].join('.')
      if(!sprites.has(key))sprites.set(key,actor('hero',side+1,frame,side?3:1,pose))
      const image=sprites.get(key)
      ctx.fillStyle='#78374288'
      ctx.fillRect(x-13,87,27,3)
      ctx.drawImage(image,x-Math.floor(image.width/2),92-image.height)
    }
    if(progress>.4&&progress<.8){
      ctx.fillStyle='#fff9af'
      for(let i=0;i<15;i++){
        const radius=(progress-.4)*70
        ctx.fillRect(180+Math.round(Math.cos(i*3)*radius),70+Math.round(Math.sin(i*3)*radius),2,2)
      }
    }
  }
}

export function duelPanel(body,{rpc,session,show,el,btn,opponent,backLabel='‹ Teleports'}){
  document.querySelector('#heading').replaceChildren(icon('sun'),'Sunscar Pit')
  body.classList.add('pitView')
  const scene=el('canvas','pitScene'),draw=sunscar(scene)
  const bar=el('div','row'),stats=el('div','pitStats'),scores=el('a','action','Ranks ↗')
  scores.href='/highscores?metric=duels';scores.target='_blank';scores.rel='noopener'
  const privateWorld=session.mode==='pvp'
  bar.append(btn(backLabel,show),stats,privateWorld?el('small','','Private'):scores)
  const content=el('div','pitContent','Entering the ring…'),warning=el('div','serverNotice')
  warning.setAttribute('role','status')
  body.replaceChildren(bar,scene,content,warning)
  let timer,state,expires,clock,key,busy=false,queued,acting=false,started=-Infinity
  const cancelSearch=token=>rpc({op:'duel',action:'cancelSearch',token}).catch(()=>{})
  function visibility(){
    if(!scene.isConnected)return
    if(document.hidden&&state?.phase==='searching')cancelSearch(state.token)
    if(!document.hidden)send()
  }
  function pick(event){
    if(!scene.isConnected||state?.phase!=='duel'||state.mine||acting||event.repeat||
      event.ctrlKey||event.altKey||event.metaKey||event.shiftKey||event.defaultPrevented||
      !/^[123]$/.test(event.key)||event.target.closest?.('input,select,textarea,[contenteditable]'))return
    event.preventDefault()
    content.querySelectorAll('.pitMoves button')[Number(event.key)-1]?.click()
  }
  window.addEventListener('keydown',pick)
  document.addEventListener('visibilitychange',visibility)
  function frame(t){
    if(!scene.isConnected){
      window.removeEventListener('keydown',pick)
      document.removeEventListener('visibilitychange',visibility)
      clearTimeout(timer)
      if(state?.phase==='searching')cancelSearch(state.token)
      return
    }
    draw(t,state)
    if(clock){
      const seconds=Math.max(0,Math.ceil((expires-t)/1000))+'s'
      if(clock.textContent!==seconds)clock.textContent=seconds
      clock.classList.toggle('urgent',expires-t<=3000)
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  function submit(command){
    if(acting||!scene.isConnected)return
    acting=true
    queued=command
    content.setAttribute('aria-busy','true')
    for(const b of content.querySelectorAll('button'))b.disabled=true
    if(command.action==='move')warning.textContent='Locking '+command.move+'…'
    send()
  }
  async function send(){
    if(!scene.isConnected)return
    if(busy)return
    clearTimeout(timer)
    // Keep a turn submitted during a poll ahead of the next refresh.
    // Allow at most eight duel requests in a rolling second.
    const now=performance.now()
    if(now-started<140){
      timer=setTimeout(send,Math.ceil(started+140-now))
      return
    }
    started=now
    const command=queued??(state?.phase==='searching'&&!document.hidden?{token:state.token}:{})
    queued=null
    busy=true
    try{
      const data=await rpc({op:'duel',...command})
      if(!scene.isConnected){
        if(data.phase==='searching'&&command.action==='queue')cancelSearch(data.token)
        return
      }
      if(document.hidden&&data.phase==='searching'&&command.action==='queue')cancelSearch(data.token)
      if(command.action)warning.textContent=''
      if(data.phase!==state?.phase)body.scrollTop=0
      state=data
      expires=data.remaining==null?Infinity:started+(performance.now()-started)/2+data.remaining
      const next=JSON.stringify({...data,remaining:undefined})
      if(!queued&&(key!==next||command.action)){render(data);key=next}
      if(opponent){
        const {id,name}=opponent
        opponent=null
        // Inspect the host's current phase first. A crossed invitation
        // always goes through the normal Accept or Decline controls.
        if(data.phase==='lobby'){
          if(data.opponents.some(o=>o.id===id))submit({action:'challenge',target:id})
          else warning.textContent=name+' is unavailable for a duel.'
        }
      }
    }catch(error){
      warning.textContent=error.message
      if(command.action&&state&&scene.isConnected)render(state)
    }
    finally{
      busy=false
      if(command.action){
        acting=false
        content.removeAttribute('aria-busy')
      }
      if(queued)send()
      else if(scene.isConnected){
        // A hidden rival choice cannot change our view until both lock or
        // time runs out. Poll quickly only while waiting on that choice.
        const pace=state?.phase==='duel'?(state.mine?200:1000):
          state?.phase==='waiting'||state?.phase==='searching'?450:1000
        const delay=Math.max(6,Math.min(started+pace,expires||Infinity)-performance.now())
        timer=setTimeout(send,document.hidden?2500:delay)
      }
    }
  }
  function render(s){
    const {duels,losses,draws}=s.stats
    stats.textContent=duels+' W · '+losses+' L · '+draws+' D'
    content.replaceChildren()
    clock=null
    const action=(title,act,params,primary=false)=>btn(title,()=>submit({action:act,token:s.token,...params}),primary?'action primary':'action')
    const mode=ranked=>ranked?privateWorld?'Private':'Ranked':'Practice'
    if(s.phase==='lobby'){
      const quick=el('div','row pitQuick')
      quick.append(action('Quick match','queue',{},true),el('div','desc',s.ready?
        s.ready+' waiting · Starts immediately':'Fight the next pilot who joins the queue.'))
      content.append(quick,el('div','desc','Equal gear · 100 HP · 12s per turn. Rematches within 5 minutes are practice.'))
      if(s.opponents.length)content.append(el('h3','','Choose a rival'))
      else if(!s.ready)content.append(el('p','pitEmpty','No rivals available. Queue up or invite a friend to this world.'))
      for(const q of s.opponents){
        const row=el('div','row pitPilot')
        row.append(el('span','info',q.name),el('small','',mode(q.ranked)),action('Challenge','challenge',{target:q.id}))
        content.append(row)
      }
      return
    }
    const top=el('div','row pitBanner')
    top.append(el('strong','',s.phase==='searching'?'Quick match':mode(s.ranked)))
    if(s.phase==='finished')top.append(el('span','',s.outcome+' · '+s.reason))
    else{
      clock=el('span','pitClock')
      if(s.phase==='duel')top.append(el('span','','Round '+s.round+'/9 · '+(s.hit===42?'Sandstorm · ':'')+s.hit+' dmg'))
      top.append(clock)
    }
    content.append(top)
    if(s.phase==='searching'){
      content.append(el('h3','','Finding a rival…'),el('p','desc','Stay here to start automatically. Strike beats Feint, Feint beats Guard, Guard beats Strike.'),
        action('Cancel search','cancelSearch'))
      return
    }
    if(s.phase==='waiting'||s.phase==='invited'){
      const invited=s.phase==='invited'
      const actions=el('div','actions')
      if(invited)actions.append(action('Accept','accept',{},true))
      actions.append(action(invited?'Decline':'Cancel','decline'))
      if(s.summary)content.append(el('div','desc pitReport',s.summary))
      content.append(el('h3','',invited?s.rival+(s.rematch?' wants a rematch!':' challenges you!'):'Waiting for '+s.rival+'…'),
        el('p','desc','Both start at 100 HP. Take the lead in 9 rounds or land a knockout. Two missed turns forfeit the duel.'),actions)
      return
    }
    const fighters=el('div','pitFighters')
    for(const [name,hp] of [[session.name,s.hp],[s.rival,s.enemy]]){
      const side=el('div'),line=el('div','row')
      line.append(el('span','',name),el('span','',hp+' HP'))
      const meter=el('div','pitHealth'),fill=el('div')
      fill.style.width=hp+'%'
      meter.append(fill);side.append(line,meter);fighters.append(side)
    }
    content.append(fighters)
    const last=s.last
    if(last)content.append(el('div','desc pitReport','You · '+(last.move||'miss')+' (−'+last.taken+')   /   '+s.rival+' · '+(last.rival||'miss')+' (−'+last.dealt+')'))
    if(s.phase==='finished'){
      const again=el('div','actions pitAgain')
      if(s.rematch)again.append(action('Rematch · '+mode(s.rematch==='ranked'),'rematch',{},true))
      again.append(action('Back to challengers','dismiss',{},!s.rematch))
      content.append(again)
      return
    }
    const moves=el('div','pitMoves')
    for(const [move,art,target] of [['Strike','sword','feint'],['Guard','shield','strike'],['Feint','bow','guard']]){
      const id=move.toLowerCase()
      const button=action(move,'move',{round:s.round,move:id},s.mine===id)
      button.disabled=!!s.mine
      button.setAttribute('aria-keyshortcuts',String(moves.children.length+1))
      button.prepend(icon(art))
      button.append(el('small','','Beats '+target))
      moves.append(button)
    }
    const foot=el('div','row')
    foot.append(el('small','',s.mine?'Locked in · '+s.mine+' · Waiting for rival':'Tap a move or press 1, 2, 3 · Ties cost 8 HP each'),action('Yield','yield'))
    content.append(moves,foot,el('small','desc','Two missed turns in a row forfeit the duel. The clock keeps running if you leave.'))
  }
  send()
}
