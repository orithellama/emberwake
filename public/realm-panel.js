import {W,H} from './world.js'
import {vessel} from './flight.js'
import {realm,nearestSite,incident,goods,price,trade,stages,works,directive,incidents,caravan} from './realms.js'
import {groups,trades,practice,progress,label,describe} from './professions.js'
import {icon} from './art/icons.js'
import {scenery} from './art/scenery.js'
import {actor} from './art/actors.js'

const position=p=>p.i+', '+(-p.j)
const clock=t=>'Day '+(Math.floor(t/1440)+1)+' · '+String(Math.floor(t/60)%24).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')
const nav=[['realm','Dispatch'],['council','Council'],['domain','Domain'],['professions','Professions'],['companions','Companions'],['adventure','Survival']]
const art=['ore','crown','portal','warp','book','moon','sword']
const requirements=['Found a homestead in open wilderness.','Build 3 plots to found a village.','Build 5 plots for a town.','Build 7 plots and a city wall.','Raise a citadel to found a kingdom.','Build a spaceport and commission a fleet ship.','Send your fleet to trade among the stars.']
const clockText=t=>Math.floor(t/60)+'h '+Math.floor(t%60)+'m'
export function realmPanel(id,game,body,ui){
  const {tabs,el,action,row,show,close,build,launch}=ui
  const {s}=game,a=realm(s),d=a.d,t=s.estates[s.r],info=game.domain(),ev=incident(s)
  const buttons=(...list)=>{
    const node=el('div','actions')
    for(const entry of list)if(entry)node.append(Array.isArray(entry)?action(...entry):entry)
    return node
  }
  const go=k=>()=>show(k)
  const title=text=>body.append(el('h3','',text))
  const say=text=>body.append(el('p','',text))
  const pin=p=>['Pin '+position(p),()=>{s.pin={r:s.r,i:p.i,j:p.j,...(p===ev?{dispatch:true,season:ev.n}:{})};close();game.emit('toast','Pin set · '+position(p))}]
  const refresh=(reason='')=>{
    if(reason){
      let problem=body.querySelector('.orderError')
      if(!problem){problem=el('div','orderError');problem.role='status';body.prepend(problem)}
      problem.textContent=reason
      return
    }
    const y=body.scrollTop
    show(id)
    document.querySelector('#panel .body').scrollTop=y
  }
  const doOrder=(text,cmd,index)=>[text,()=>refresh(directive(game,cmd,index))]
  if(id==='trade'){
    const p=nearestSite(s)
    title(p.name+' · '+s.bag.coin+' crowns')
    say('The price changes with stock, reputation, conflicts and blockades. '+(p.health?'':'This town needs relief before it can trade.'))
    body.append(buttons(['Currency exchange',go('money')],['Local markets',go('council')]))
    for(const k in goods){
      const q=price(s,k,p)
      body.append(row(k,label(k)+' × '+s.bag[k],p.stock[k]+' at market',
        buttons(['Buy '+q.buy,()=>refresh(trade(game,k,true))],['Sell '+q.sell,()=>refresh(trade(game,k,false))])))
    }
    return
  }
  body.classList.add('realms')
  tabs(body,nav)
  if(id==='realm'){
    const ribbon=el('div','dispatch')
    const mark=el('div','dispatchArt')
    mark.append(icon(art[ev.kind]))
    const heading=el('div')
    heading.append(el('div','dispatchTime',ev.done?'RESOLVED':clockText(ev.ends-s.minutes)+' left · '+position(ev)),
      el('strong','',ev.name),el('div','desc',ev.desc))
    ribbon.append(mark,heading)
    if(!ev.done)ribbon.append(action(...pin(ev)))
    body.append(ribbon,buttons(['Build mode',build,true],['Free flight',launch,true],['Town plots',go('estate')],['Fishing lines',go('fish')]))
    title(a.name+' · '+(a.war?'At war':'At peace')+' · '+a.rep+' standing')
    const c=caravan(s)
    if(c)body.append(row('bag','Merchant caravan',c.from.name+' → '+c.to.name+' · '+Math.floor(c.progress*100)+'% of route',buttons(pin({i:Math.round(c.x/W),j:Math.round(c.y/H)}))))
    body.append(buttons(doOrder('Pass 3 hours · 1 workshop ration','wait')))
    title('Town reports · '+a.sites.reduce((n,p)=>n+p.pop,0)+' residents')
    for(const report of a.news)body.append(row('mail',report.line,clock(report.at)))
  }
  if(id==='council'){
    title(a.name+' · '+a.rep+' standing')
    say(a.war?'At war with '+a.rival+' · Front '+a.balance+' · Reach +42 to win.':
      a.pact>a.beat?'Truce with '+a.rival+' · '+(a.pact-a.beat)*3+'h left.':'The border with '+a.rival+' is quiet.')
    body.append(buttons(doOrder('Treaty · '+(d.keep?10:25)+' crowns','treaty'),a.war?doOrder('Send 3 ore','aid'):doOrder('Declare war','war'),a.war&&doOrder('March · 2 rations','march')))
    title('Local markets')
    say('Send relief locally for 3 wood and 1 ore or remotely for 4 wood, 2 ore and 8 crowns. Trade routes ship wood from your depot.')
    for(const [i,p] of a.sites.entries()){
      const q=price(s,p.focus,p)
      body.append(row(p.focus,p.name+' · '+(p.health?p.pop+' people · '+p.health+'% condition':'In ruins'),
        label(p.focus)+' × '+p.stock[p.focus]+' · Buy '+q.buy+' · Sell '+q.sell,
        buttons(pin(p),doOrder('Relief','relief',i),d.depot&&doOrder(d.routes.includes(i)?'End route':'Route · 9','route',i))))
    }
  }
  if(id==='domain'){
    const level=info.tier
    title(stages[level]+' · '+(t?.plots.length||0)+(t?.plots.length===1?' plot · ':' plots · ')+d.treasury+' crowns')
    body.append(panorama(s,d,level))
    say(requirements[level]+' Morale '+d.morale+'% · Defense '+info.defense+' · Colonies '+info.colonies)
    body.append(buttons(['Build mode',build,true],['Town plots',go('estate'),true],t&&pin(t),['Professions',go('professions')]))
    if(!level)return
    title('Household')
    say('Payroll and deliveries run every 90 seconds of active play. Sleep advances the calendar only.')
    body.append(buttons(doOrder('Collect stores','ledger'),doOrder('Tax · '+d.tax+'%','tax'),d.depot&&doOrder('Load 5 wood · '+d.stock+' in transit','stock'),d.depot&&['Routes',go('council')]))
    if(d.farm)body.append(row('flower','Cropland',d.crop?(s.minutes>=d.crop?'Ready to harvest':clockText(d.crop-s.minutes)+' to harvest'):'Plant a seed from the Farming workshop.',
      buttons(d.crop?doOrder('Harvest','harvest'):doOrder('Plant','sow'))))
    for(const [k,name,desc,active] of [
      ['cattle','Cattle','8 crowns and 2 rations',d.barn],
      ['workers','Workers','8 crowns · Mine ore',level>=2],
      ['guard','Guards','10 crowns and 1 ore',d.barracks],
      ['army','Soldiers','14 crowns and 2 rations',d.keep],
      ['fleet','Fleet ships','30 crowns, 1 pilot and 3 parts',d.port]
    ])if(active)body.append(row(k==='fleet'?'warp':k==='cattle'?'shroom':'sword',name+' × '+d[k],desc,
      buttons(doOrder('Add',k),k==='cattle'&&doOrder('Tend herd','shear'))))
    title('Civic works')
    for(const w of works)body.append(row(w.art,w.name+' · '+stages[w.requires],w.detail+(d[w.id]?'':' '+describe(w.cost)+(w.id==='port'?' · 1 Starheart':'')),
      d[w.id]?el('span','complete','Built'):buttons(doOrder('Build',w.id))))
    title('Local stores')
    for(const [k,n] of Object.entries(d.storage))body.append(row(k,label(k)+' × '+n,s.bag[k]+' carried',buttons(doOrder('Store 5', 'deposit',k),doOrder('Take 5','withdraw',k))))
  }
  if(id==='professions'){
    const heading=el('h3','','Workshop · '+s.bag.coin+' crowns')
    body.append(heading)
    say('Earn XP while exploring or take a lesson for 3 crowns and an hour. Recipes unlock at level 2.')
    const bar=el('div','tabs')
    body.append(bar)
    for(const group of groups)bar.append(action(group,()=>{game.guild=group;show(id)},(game.guild||groups[0])===group))
    for(const t of trades.filter(v=>v.group===(game.guild||groups[0]))){
      const lesson=action('Lesson',()=>work(false)),make=action(t.action,()=>work(true),true)
      const n=row(t.art,'','',buttons(lesson,make))
      const name=el('div'),meter=el('div','meter'),fill=el('i')
      meter.setAttribute('role','progressbar')
      meter.setAttribute('aria-label',t.name)
      meter.append(fill)
      const next=el('div','recipeLine'),recipe=el('div','recipeLine'),result=el('div')
      result.setAttribute('role','status')
      n.querySelector('.info').append(name,meter,next,el('div','desc',t.desc),recipe,result)
      function draw(p){
        name.textContent=t.name+' · Lv. '+p.level+' · '+p.xp+' XP'
        const pct=Math.floor(p.fraction*100)
        fill.style.width=pct+'%'
        meter.setAttribute('aria-valuenow',pct)
        const goal=p.level===99?'Mastered':p.toNext+' XP to '+(p.level===1?'unlock '+t.action:'Lv. '+(p.level+1))
        meter.setAttribute('aria-valuetext',goal)
        next.textContent=goal+(p.lesson?' · Lesson +'+p.lesson+' XP':'')
        lesson.hidden=!p.lesson
        make.disabled=p.level<2||p.full
        recipe.textContent=p.full?'Fully improved':describe(t.cost)+' → '+describe(t.gain)+' · '+p.minutes+'m'+(p.work?' · +'+p.work+' XP':'')
      }
      function work(produce){
        const before=progress(s,t.id)
        const reason=practice(game,t.id,produce)
        if(reason){result.textContent=reason;return}
        const after=progress(s,t.id)
        heading.textContent='Workshop · '+s.bag.coin+' crowns'
        draw(after)
        const receipt=produce?[describe(t.gain)]:[]
        if(after.xp>before.xp)receipt.push('+'+(after.xp-before.xp)+' XP')
        if(after.level>before.level)receipt.push(before.level===1?t.action+' unlocked':'Level '+after.level)
        result.textContent=receipt.join(' · ')
      }
      draw(progress(s,t.id))
      body.append(n)
    }
  }
}

// A strip of the domain skyline follows construction and herd growth.
function panorama(s,d,level){
  const c=document.createElement('canvas'),g=c.getContext('2d')
  c.className='skyline';c.width=344;c.height=64
  g.imageSmoothingEnabled=false
  const rect=(color,x,y,w,h)=>{g.fillStyle=color;g.fillRect(x,y,w,h)}
  const stamp=(img,x,y,h)=>{const w=Math.round(h*img.width/img.height);g.drawImage(img,x-(w>>1),y-h,w,h)}
  for(const [i,tint] of ['#31254f','#45305d','#6d4266','#b75c6d','#f79866','#ffd080'].entries())rect(tint,0,i*7,344,8)
  for(let i=0;i<32;i++)rect('#fcdfa3',(i*137)%344,1+i*37%24,1,1)
  for(let y=-8;y<=8;y++){const r=Math.round(Math.sqrt(64-y*y));rect('#fff4ab',264-r,18+y,2*r+1,1)}
  for(let x=0;x<344;x+=2)rect('#493458',x,Math.round(30+7*Math.sin(x/16)+3*Math.sin(x/6)),2,21)
  rect('#72505d',0,41,344,23);rect('#383248',0,55,344,9)
  if(d.wall)for(let x=0;x<344;x+=6){rect('#39263e',x,30,6,16);rect('#985163',x,29,4,13);rect('#f2a568',x,29,4,1)}
  for(let i=0;i<7;i++)stamp(scenery('tree',i%3,s.r,0),i*52+12,49,21+i*5%19)
  for(let j=0;j<Math.min(5,level);j++)stamp(scenery('house',j%3,s.r,0),[161,123,199,82,232][j],51,33)
  if(d.keep)stamp(scenery('tower',0,s.r,0),161,50,48)
  if(d.port)stamp(vessel(s.shipIndex,0),303,46,38)
  if(d.farm)for(let i=0;i<9;i++){rect('#ab6b45',8+6*i,52,5,4);if(d.crop)rect('#a2db79',10+6*i,47,3,6)}
  if(d.barn)stamp(scenery('house',1,s.r,0),42,50,27)
  for(let i=0;i<d.cattle;i++){
    const x=53+i*14
    rect('#241f38',x,55,11,6);rect('#ffdb98',x+1,55,8,4);rect('#94505b',x+2,55,3,3);rect('#fffaec',x+8,54,4,4)
  }
  for(let i=0;i<Math.min(d.guard+d.workers,8);i++)stamp(actor('villager',i%4,0,0),228+i*12,60,15)
  stamp(actor('hero'),187,59,20);stamp(actor('fire',0,0,0),201,59,13)
  return c
}

export function realmPages(){
  return [
    ...incidents.map(([name,,description],i)=>({id:'incident-'+i,name,category:'Quests',art:['icon',art[i]],description,
      stats:{Interval:'12 game hours',Standing:'+9'},source:'Open Realm → Dispatch. Pin the incident and reach its marker before the deadline.'})),
    ...works.map(w=>({id:'domain-'+w.id,name:w.name,category:'Places',art:['icon',w.art],description:w.detail,
      stats:{Stage:stages[w.requires],Cost:describe(w.cost)+(w.id==='port'?' · 1 Starheart':'')},source:'Realm → Domain. Stand outdoors at your homestead to commission civic works.'})),
    ...[
      ['commerce','Local markets','coin','Supply, damaged districts, wars and your reputation set local prices. Buy surplus where the price is low. Sell at a settlement where demand is high. A caravan travels between districts.'],
      ['borders','Diplomacy and war','sword','Support your side with ore or soldiers. A treaty lasts 36 hours. Ruined settlements stop trading until you send relief. News reaches the dispatch board every three game hours.'],
      ['civic','Settlement stages','house',requirements.join(' ')],
      ['trust','Trust and betrayal','mail','Visit residents on separate days. Gifts improve local standing and two favors let you hire a companion. Stealing breaks trust. Repay the victim to make amends.']
    ].map(([id,name,k,description])=>({id:'civic-'+id,name,category:'Guides',art:['icon',k],description,stats:{Menu:'Realm · L'},source:'Open the Realm menu from the toolbar, or press L while exploring.'}))
  ]
}
