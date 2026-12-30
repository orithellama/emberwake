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

export function duelPanel(body,{rpc,session,show,el,btn}){
  document.querySelector('#heading').replaceChildren(icon('sun'),'Sunscar Pit')
  body.classList.add('pitView')
  const scene=el('canvas','pitScene'),draw=sunscar(scene)
  const bar=el('div','row'),stats=el('div','pitStats'),scores=el('a','action','Ranks ↗')
  scores.href='/highscores?metric=duels';scores.target='_blank';scores.rel='noopener'
  bar.append(btn('‹ Teleports',show),stats,scores)
  const content=el('div','pitContent','Entering the ring…'),warning=el('div','serverNotice')
  warning.setAttribute('role','status')
  body.replaceChildren(bar,scene,content,warning)
  let timer,state,expires,clock,key,busy=false,queued,started=-Infinity
  function frame(t){
    if(!scene.isConnected)return
    draw(t,state)
    if(clock){
      const seconds=Math.max(0,Math.ceil((expires-t)/1000))+'s'
      if(clock.textContent!==seconds)clock.textContent=seconds
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  async function send(command={}){
    if(!scene.isConnected)return
    if(command.action)queued=command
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
    command=queued??command
    queued=null
    busy=true
    try{
      const data=await rpc({op:'duel',...command})
      if(!scene.isConnected)return
      if(command.action)warning.textContent=''
      state=data
      expires=performance.now()+data.remaining
      const next=JSON.stringify({...data,remaining:undefined})
      if(key!==next){render(data);key=next}
    }catch(error){warning.textContent=error.message}
    finally{
      busy=false
      if(queued)send()
      else if(scene.isConnected){
        const delay=state?.phase==='duel'?Math.max(6,started+180-performance.now()):1200
        timer=setTimeout(send,document.hidden?2500:delay)
      }
    }
  }
  function render(s){
    const {duels,losses,draws}=s.stats
    stats.textContent=duels+' W · '+losses+' L · '+draws+' D'
    content.replaceChildren()
    clock=null
    const action=(title,act,params,primary=false)=>btn(title,()=>send({action:act,token:s.token,...params}),primary?'action primary':'action')
    if(s.phase==='lobby'){
      content.append(el('h3','','Challenge a pilot · 1v1'),
        el('div','desc','Equal gear and 100 HP each. Pick a hidden move every 12 seconds. Rematches within 5 minutes are practice.'))
      if(!s.opponents.length)content.append(el('p','pitEmpty','No challengers available. Invite a friend to this world and have them choose M → Teleports → Duel Arena.'))
      for(const q of s.opponents){
        const row=el('div','row pitPilot')
        row.append(el('span','info',q.name),el('small','',q.ranked?'Ranked':'Practice'),action('Challenge','challenge',{target:q.id},true))
        content.append(row)
      }
      return
    }
    const top=el('div','row pitBanner')
    top.append(el('strong','',s.ranked?'Ranked':'Unranked'))
    if(s.phase==='finished')top.append(el('span','',s.outcome+' · '+s.reason))
    else{
      clock=el('span','pitClock')
      if(s.phase==='duel')top.append(el('span','','Round '+s.round+'/9 · '+(s.hit===42?'Sandstorm · ':'')+s.hit+' dmg'))
      top.append(clock)
    }
    content.append(top)
    if(s.phase==='waiting'||s.phase==='invited'){
      const invited=s.phase==='invited'
      const actions=el('div','actions')
      if(invited)actions.append(action('Accept','accept',{},true))
      actions.append(action(invited?'Decline':'Cancel','decline'))
      content.append(el('h3','',invited?s.rival+' challenges you!':'Waiting for '+s.rival+'…'),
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
      content.append(action('Back to challengers','dismiss',{},true))
      return
    }
    const moves=el('div','pitMoves')
    for(const [move,art,target] of [['Strike','sword','feint'],['Guard','shield','strike'],['Feint','bow','guard']]){
      const id=move.toLowerCase()
      const button=action(move,'move',{round:s.round,move:id},s.mine===id)
      button.disabled=!!s.mine
      button.prepend(icon(art))
      button.append(el('small','','Beats '+target))
      moves.append(button)
    }
    const foot=el('div','row')
    foot.append(el('small','',s.mine?'Locked in · Waiting for rival':'Choose a move · Ties cost both 8 HP'),action('Yield','yield'))
    content.append(moves,foot,el('small','desc','Closing the panel keeps the clock running. Miss two turns in a row and you forfeit.'))
  }
  send()
}
