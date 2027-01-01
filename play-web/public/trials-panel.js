import {gameKey} from './game-keys.js'
import {guideURL} from './guide-links.js'
import {trialGuides,trialById,trialLayers,trialBosses,herbs,counters,beginTrial,tickTrial,trialInput,rankTrials,
  needle,bandWidth,attackTime} from './trials.js'
import {icon} from './art/icons.js'
import {actor} from './art/actors.js'

const number=n=>n.toLocaleString('en-US')
const clock=()=>performance.now()
const tools={forge:[['Strike','hammer']],brew:herbs,vault:counters.map(([,name,art])=>[name,art])}
const medals=['ore','potion','shield','ring','gem','crown','relic','star']

// A short reusable stage for each game. Keep sprite construction off the
// animation loop and the timing bar on the exact same clock as the inputs.
function stage(canvas,mode){
  canvas.width=280;canvas.height=66
  const ctx=canvas.getContext('2d'),sprites=new Map()
  ctx.imageSmoothingEnabled=false
  const forge=mode==='forge',brew=mode==='brew'
  const tint=forge?'#ff9755':brew?'#75ffda':'#e2adff'
  const box=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h)}
  function sprite(name,x,y,size=1,dir=0,frame=0,variant=0){
    const key=[name,dir,frame,variant].join(':')
    if(!sprites.has(key))sprites.set(key,dir?actor(name,variant,frame,dir):icon(name))
    const img=sprites.get(key)
    ctx.drawImage(img,Math.round(x-img.width*size/2),Math.round(y-img.height*size/2),img.width*size,img.height*size)
  }
  const gradient=ctx.createRadialGradient(140,45,5,140,45,160)
  gradient.addColorStop(0,forge?'#a74e41':brew?'#2c746f':'#633972')
  gradient.addColorStop(1,'#160e29')
  return (now,run,p)=>{
    const layer=run?.layer||1
    const swing=Math.floor(now/180)%4
    const hit=now-(p?.at??-1000),impact=hit<300?1-hit/300:0
    box(0,0,280,66,gradient)
    for(let x=6;x<275;x+=20){
      box(x+3,46,16,11,'#24193380')
      box(x,44,21,3,'#3b243a')
      box(x,44,17,1,tint+'80')
      if(x<60||x>220){
        box(x,14+(x%23),9,34,'#24163370')
        box(x,12+(x%23),9,2,tint+'28')
      }
    }
    for(let i=0;i<54;i++){
      const x=i*53%280+3*Math.sin(now/750+i),y=44-((i*17+now*(1+i%3)/130)%44)
      box(x,y,i%5?1:2,1,i%4?tint+'6a':tint)
    }
    if(forge){
      sprite('fire',112,30,1,1,swing)
      sprite('fire',168,30,1,1,3-swing)
      box(124,35,30,7,'#4e4262');box(117,28,45,7,'#716181')
      box(117,28,45,2,'#ffd99b')
      sprite('hammer',140+impact*4,16+impact*5,1.5)
      const x=run?p.center:.55,w=run?bandWidth(layer):.29
      box(12,49,256,13,'#1b122c')
      box(14,51,252,8,'#533250')
      box(14+252*(x-w/2),51,Math.round(252*w),8,'#ffb532')
      box(14+252*(x-w*.14),51,Math.round(252*w*.28),8,'#fff6bc')
      const pos=14+252*(run?needle(run,now):.45+.42*Math.sin(now/780))
      box(pos-2,46,5,17,'#381b35');box(pos-1,47,3,15,'#fff')
      box(pos-3,46,7,2,'#fff')
    }else if(brew){
      sprite('potion',140,28+Math.sin(now/350),2)
      for(let i=0;i<4;i++)sprite(herbs[i][1],72+i*35+(i>1?31:0),30+3*Math.sin(i+now/520))
      box(73,52,134,3,'#130f28')
      box(75,53,Math.round(130*(run?p.progress/run.goal:.64)),1,tint)
    }else{
      const heroHit=p?.last>0?impact:0
      const struck=p?.last===-1?impact:0
      sprite('hero',84+25*heroHit-5*struck,31,1.5,1,swing,2)
      sprite(trialBosses[layer-1][1],193+6*heroHit-29*struck,28,1.5,3,swing,layer%4)
      sprite(run?['sword','firewave','gem','portal'][p.tell]:'sword',140,25+2*Math.sin(now/140))
      const hp=run?1-run.players.reduce((a,v)=>a+v.progress,0)/(run.goal*run.players.length):1
      box(50,53,180,8,'#1d112e');box(52,55,Math.ceil(176*hp),4,'#f45265')
      box(52,55,Math.ceil(176*hp),1,'#ffb078')
    }
    if(impact>0)for(let i=0;i<16;i++){
      const d=1-impact
      box((forge||brew?140:p.last>0?190:85)+32*d*Math.cos(i*4),25+21*d*Math.sin(i*4),2,2,p.last>0?'#fff8bc':'#f85867')
    }
  }
}
export function trialsPanel({game,body,party,el,action,openPanel,save}){
  // Private friend groups run party trials. Official campaigns keep their
  // solo scores separate from the online leaderboard.
  const online=party.connected&&!!party.trials,s=game.s
  if(!Array.isArray(s.starfall?.scores)||!Array.isArray(s.starfall.paid))s.starfall={scores:[],paid:[]}
  const history=s.starfall
  const book=el('div','trialBook'),note=el('div','trialNote')
  note.setAttribute('role','status')
  body.classList.add('trials')
  body.append(book,note)
  const box=(cls,...children)=>{const n=el('div',cls);n.append(...children);return n}
  const info=text=>el('div','desc',text)
  let mode='forge',tab='solo',room=null,board=[],lobbies=[]
  let frame,poll,busy=false,queued,closed=false,offset=0,lastLayout='',paint,buttons=[]
  let lastEffect=''
  function now(){return clock()+offset}
  function guideLink(){
    const a=el('a','trialGuide','Wiki guide ↗')
    a.href=guideURL('?category=Minigames#trial-'+mode)
    a.target='_blank';a.rel='noopener'
    return a
  }
  function award(){
    const {run,key}=room
    if(!run.cleared||history.paid.includes(key))return
    history.paid=[key,...history.paid.slice(0,15)]
    if(room.names.length===1){
      const row={mode,score:run.score,cleared:run.cleared}
      history.scores=[...history.scores,row].sort(rankTrials)
      let count=0
      history.scores=history.scores.filter(r=>r.mode!==mode||++count<=10)
    }
    const xp=run.cleared*6
    if(mode==='forge')game.train('craft',xp)
    else if(mode==='brew'){game.train('herbalism',xp/2);game.train('alchemy',xp/2)}
    else game.train('defense',xp)
    game.sound('loot')
    save()
  }
  async function send(command={}){
    if(closed)return
    if(busy){if(command.action)queued=command;return}
    clearTimeout(poll)
    busy=true
    const before=clock()
    try{
      const data=await party.trials(command)
      if(closed){
        if(data.room&&party.connected)await party.trials({action:'leave',key:data.room.key})
        return
      }
      note.textContent=''
      // Rendering the predicted arrival position makes a timed strike line
      // up with the host's clock even on a moderate-latency connection.
      if(data.time!=null)offset=data.time-before
      room=data.room||null
      if(room)mode=room.mode
      if(data.board)board=data.board
      if(data.lobbies)lobbies=data.lobbies
      if(command.action==='leave')tab='solo'
      render()
    }catch(e){note.textContent=e.message}
    finally{
      busy=false
      if(!closed){
        if(queued){const cmd=queued;queued=null;void send(cmd)}
        else poll=setTimeout(send,room?.run&&!room.run.result?310:room?760:1800)
      }
    }
  }
  function begin(){
    if(online){void send({action:'solo',mode});return}
    room={index:0,names:['You'],mode,key:crypto.getRandomValues(new Uint32Array(2)).join('-'),run:beginTrial(mode,1,now())}
    render()
  }
  function exit(){
    if(online)void send({action:'leave',key:room.key})
    else{room=null;render()}
  }
  function play(i){
    const run=room?.run,p=run?.players[room.index]
    if(!run||run.result||p.progress===run.goal||now()<p.ready)return
    if(online)void send({action:'play',turn:p.turn,button:i,key:room.key})
    else if(trialInput(run,0,p.turn,i,now()))update()
  }
  function keydown(e){
    if(!body.isConnected||body.closest('[hidden]')||!room?.run||room.run.result||e.altKey||e.metaKey||e.ctrlKey)return
    const key=gameKey(e),i=key===' '&&mode==='forge'?0:Number(key)-1
    if(!buttons[i])return
    e.preventDefault();e.stopPropagation()
    if(!e.repeat)play(i)
  }
  function menu(){
    const guide=trialById(mode)
    const picker=box('trialPicker')
    for(const g of trialGuides){
      const btn=action(g.name,()=>{mode=g.id;render()},g.id===mode)
      btn.prepend(icon(g.icon))
      btn.setAttribute('aria-pressed',String(g.id===mode))
      picker.append(btn)
    }
    const picture=el('canvas','trialStage')
    const draw=stage(picture,mode)
    paint=()=>draw(clock())
    const best=history.scores.find(r=>r.mode===mode)
    const start=action('Play solo',begin,true)
    const host=action(online?'Host party':'Connect to Friends',()=>online?send({action:'host',mode}):openPanel('friends'))
    const blurb=box('trialPitch',box('trialTop',el('b','',guide.skill+' · '+trialLayers+' layers'),guideLink()),
      el('div','',guide.description),info(guide.rewards.split(' Arena')[0]))
    const playBar=box('trialControls',start)
    if(party.trials)playBar.append(host)
    const shelf=box('trialTabs')
    const choices=[['solo','Solo highscores']]
    if(party.trials)choices.push(['party','Party highscores'],['lobby','Join party'])
    for(const [id,title] of choices){
      const btn=el('button',id===tab?'chosen':'',title)
      btn.onclick=()=>{
        tab=id;render()
        const list=book.querySelector('.trialTable')
        if(list)list.scrollIntoView({block:'nearest'})
      }
      btn.setAttribute('aria-pressed',String(id===tab))
      shelf.append(btn)
    }
    const table=box('trialTable')
    if(!online&&tab!=='solo')table.append(info('Connect through Friends to host or join a crew of 2–4 players on the same private server.'))
    else if(tab==='lobby'){
      if(!lobbies.length)table.append(info('No open crews. Add each other in Friends, then have one player host a party.'))
      for(const r of lobbies)table.append(box('trialTop',el('span','',r.name+' · '+trialById(r.mode).name+' · '+r.count+'/4'),
        action('Join',()=>send({action:'join',host:r.host}),true)))
    }else{
      const scores=(online?board:history.scores).filter(r=>r.mode===mode&&((r.names?.length||1)===1)===(tab==='solo'))
      table.append(info((online?'Server top 10':'Voyage top 10')+(best?'  ·  Solo best '+number(best.score):'')))
      if(!scores.length)table.append(info('Clear one layer to record a score.'))
      for(const [i,r] of scores.entries())table.append(box('trialScore'+(r.mine?' myTrial':''),el('span','','#'+(i+1)),
        el('span','',r.names?.join(' + ')||'You'),el('span','',r.cleared+'/'+trialLayers),el('b','',number(r.score))))
    }
    book.append(picker,picture,blurb,playBar,shelf,table)
  }
  function roster(){
    return box('trialRoster',...room.names.map((name,i)=>{
      const p=room.run?.players[i]
      return el(i===room.index?'b':'span','',name+(p?' · '+number(p.points):i===0?' · Leader':''))
    }))
  }
  function lobby(){
    const leader=room.index===0
    const start=action('Start together',()=>send({action:'start',key:room.key}),true)
    start.disabled=room.names.length<2
    const guide=trialById(mode)
    const picture=el('canvas','trialStage'),draw=stage(picture,mode)
    paint=()=>draw(clock())
    book.append(picture,box('trialTop',el('b','',guide.name+' · '+room.names.length+'/4'),guideLink()),
      el('div','',guide.description),roster(),
      info(leader?'Ask your friends to open Starfall Trials and choose Join party. Everyone in the crew must be friends.':'Waiting for the leader to start.'),
      info('Complete your own pattern before time runs out. Wards are shared. Leaving or retiring ends the run for everyone.'),
      box('trialControls',action('Leave party',exit),...(leader?[start]:[])))
  }
  function results(){
    const {run}=room,n=run.cleared
    award()
    const prize=icon(n?medals[n-1]:'skull')
    const payout=mode==='brew'?n*3+' Herbalism XP · '+n*3+' Alchemy XP':n*6+' '+(mode==='forge'?'Crafting':'Defense')+' XP'
    book.append(box('trialResult',prize,el('h3','',run.result),el('b','',trialById(mode).name+' · '+n+'/'+trialLayers+' cleared'),
      el('div','trialFinal',number(run.score)+' pts'),info(n?payout:'Clear at least one layer to earn XP and rank.')),
      roster(),box('trialControls',action('Back to trials',exit),...(!online?[action('Play again',begin,true)]:[])))
  }
  function arena(){
    const guide=trialById(mode)
    const layer=el('b'),wards=el('span'),score=el('span'),clockLabel=el('span')
    const canvas=el('canvas','trialStage'),draw=stage(canvas,mode)
    const tell=el('div','trialTell'),feed=el('div','trialFeed'),fill=el('i'),meter=box('trialMeter',fill)
    const progress=el('span'),partyLine=el('div','trialRoster')
    const retire=action(room.names.length>1?'Retire party':'Retire',()=>{
      if(online)void send({action:'retire',key:room.key})
      else{room.run.result='Retired';render()}
    })
    buttons=tools[mode].map(([text,art],i)=>{
      const btn=el('button','action trialInput')
      btn.onclick=()=>play(i)
      btn.setAttribute('aria-label',text)
      btn.append(icon(art),el('span','',text),el('kbd','',mode==='forge'?'1 / Space':String(i+1)))
      return btn
    })
    book.append(box('trialTop',layer,wards,score,clockLabel),canvas,tell,meter,
      box('trialControls',...buttons),box('trialTop',progress,feed,retire),partyLine)
    const hints=el('div','desc trialHint',mode==='vault'?'Cut → Parry   ·   Flame → Roll   ·   Core → Shoot   ·   Seal → Special':
      mode==='forge'?'Aim for the pale center for +50. Each miss costs one ward.':'Study the row. Repeat it from memory using keys 1–4 or the herb buttons.')
    book.append(hints)
    let last='',team=''
    paint=()=>{
      const {run,index}=room,p=run.players[index],t=now(),wait=t<run.start,preview=t<run.open,done=p.progress===run.goal
      const brew=mode==='brew',vault=mode==='vault'
      const remaining=Math.max(0,Math.ceil((run.deadline-Math.max(t,run.open))/1000))
      const stamp=[run.layer,p.turn,p.recipe?.length,preview,wait,done,run.wards,run.score,remaining,p.progress].join('-')
      const on=t>=p.ready&&!done&&remaining>0
      for(const btn of buttons)if(btn.disabled===on)btn.disabled=!on
      draw(t,run,p)
      const pct=wait?1:preview?(run.open-t)/(run.open-run.start):vault&&!done?(p.impact-t)/attackTime(run.layer):(run.deadline-t)/(run.deadline-run.open)
      fill.style.transform='scaleX('+Math.min(1,Math.max(0,pct))+')'
      fill.style.background=pct<.25?'#ff8b74':preview?'var(--gold)':'var(--mint)'
      if(stamp!==last){
        last=stamp
        layer.textContent='Layer '+run.layer+'/'+trialLayers
        wards.textContent=run.wards+' wards'
        score.textContent=number(run.score)+' pts'
        clockLabel.textContent=remaining+'s'
        progress.textContent=(brew?'Herbs':vault?'Hits':'Strikes')+' '+p.progress+'/'+run.goal
        tell.replaceChildren()
        if(wait)tell.textContent=(run.layer===1?'Ready':'Layer cleared')+' · '+(vault?trialBosses[run.layer-1][0]:guide.name)
        else if(done)tell.textContent='Complete · Waiting for your crew'
        else if(brew){
          if(preview&&!p.recipe.length)tell.textContent='Mixing…'
          else for(let i=0;i<run.goal;i++){
            const reveal=preview||i<p.progress,k=p.recipe[i]
            const item=box('trialHerb'+(!preview&&i===p.progress?' nextHerb':''))
            if(reveal&&Number.isInteger(k))item.append(icon(herbs[k][1]),el('span','',String(k+1)))
            else item.textContent='?'
            tell.append(item)
          }
        }else if(vault){
          const [cue,counter]=counters[p.tell]
          tell.textContent=trialBosses[run.layer-1][0]+' · '+cue+(run.layer<=2?' → '+counter:'')
        }else tell.textContent='Strike in the gold band'
        hints.hidden=vault&&run.layer>2
      }
      const next=run.players.map(p=>p.progress).join(',')
      if(run.players.length>1&&team!==next){
        team=next
        partyLine.replaceChildren(...room.names.map((name,i)=>el('span','',name+' · '+run.players[i].progress+'/'+run.goal)))
      }
      if(p.at!=null&&lastEffect!==String(p.at)){
        lastEffect=String(p.at)
        game.sound(p.last<0?'hurt':brew?'heal':vault?'swipe':'mine')
        feed.textContent=p.last<0?'−1 ward':'+'+p.last
        feed.classList.toggle('trialMiss',p.last<0)
      }
      if(t-p.at>950&&feed.textContent)feed.textContent=''
    }
  }
  function render(){
    const layout=room?(room.key+(room.run?room.run.result||'active':JSON.stringify(room.names))):JSON.stringify([mode,tab,lobbies,board])
    if(lastLayout===layout)return
    if(room||!book.querySelector('.trialPicker'))body.scrollTop=0
    lastLayout=layout
    book.replaceChildren()
    buttons=[];paint=null;lastEffect=''
    if(!room)menu()
    else if(!room.run)lobby()
    else if(room.run.result)results()
    else arena()
    paint?.()
  }
  function update(){
    if(closed)return
    if(!online&&room?.run&&!room.run.result)tickTrial(room.run,now())
    if(room?.run?.result)render()
    paint?.()
  }
  function animate(){
    if(closed)return
    update()
    frame=requestAnimationFrame(animate)
  }
  const observer=new MutationObserver(()=>{
    if(body.isConnected)return
    closed=true
    observer.disconnect()
    cancelAnimationFrame(frame);clearTimeout(poll)
    window.removeEventListener('keydown',keydown,true)
    if(room&&online&&party.connected)party.trials({action:'leave',key:room.key}).catch(()=>{})
  })
  observer.observe(body.parentNode,{childList:true})
  window.addEventListener('keydown',keydown,true)
  render();animate()
  if(online)void send()
}
