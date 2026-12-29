import {ingredientPlan,localYield} from './harvests.js'
import {fair,holdFair,hamperCost} from './calendar.js'
import {W,H} from './world.js'
import {vessel} from './flight.js'
import {realmHome,visitSettlement} from './realm-home.js'
import {realm,incident,incidentHP,price,stages,works,directive,incidents,caravan} from './realms.js'
import {campingHint,charters,charterLevel,construction,governments,nextCharter,recognitionIssue,settlementStage,standing,surveyWorks,survival,trainingHint} from './charters.js'
import {groups,trades,practice,progress,label,describe,workshopBatches,batchRecipe} from './professions.js'
import {icon} from './art/icons.js'
import {scenery} from './art/scenery.js'
import {actor} from './art/actors.js'
import {courierPortrait} from './art/courier.js'
import {civicIssue,governor,homeWatch,roadOpen,atSeat} from './provinces.js'

const position=p=>p.i+', '+(-p.j)
const clock=t=>'Day '+(Math.floor(t/1440)+1)+' · '+String(Math.floor(t/60)%24).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')
const art=['ore','crown','portal','warp','book','moon','sword']
const clockText=t=>Math.floor(t/60)+'h '+Math.floor(t%60)+'m'
export function realmPanel(id,game,body,ui,page=0){
  const {el,action,row,show,close}=ui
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
    body.replaceChildren()
    realmPanel(id,game,body,ui,page)
    body.scrollTop=y
  }
  const doOrder=(text,cmd,index)=>[text,()=>refresh(directive(game,cmd,index))]
  body.classList.add('realms')
  function subnav(...pages){
    const nav=el('nav','tabs realmTabs')
    pages.forEach((name,i)=>{
      const b=action(name,()=>{
        body.replaceChildren()
        realmPanel(id,game,body,ui,i)
        body.scrollTop=0
      })
      if(i===page){b.className='current';b.setAttribute('aria-current','page')}
      nav.append(b)
    })
    body.append(nav)
  }
  if(id==='realm'||id==='dispatch'){
    const ribbon=el('div','dispatch')
    const mark=el('div','dispatchArt')
    mark.append(icon(art[ev.kind]))
    const heading=el('div')
    heading.append(el('div','dispatchTime',ev.done?'World event · Resolved':'World event · '+clockText(ev.ends-s.minutes)+' left'),
      el('strong','',ev.name),el('div','desc',ev.desc))
    ribbon.append(mark,heading)
    ribbon.append(buttons(!ev.done&&pin(ev),id==='realm'&&['Reports',go('dispatch')]))
    if(id==='realm')return realmHome(game,body,ui,ribbon)
    body.append(ribbon)
    title(a.name+' · '+(a.war?'At war':'At peace')+' · '+a.rep+' standing')
    const festival=fair(s)
    const {host,here,pledge,vote}=festival
    const support=choice=>()=>refresh(holdFair(game,choice))
    const fairLabel=festival.name+' · '+festival.season+' · Day '+festival.day+'/3'
    const choices=here?buttons(['Feast',support('feast')],['Watch',support('watch')]):buttons(pin(host))
    body.append(row('crown',fairLabel,host.name+' · '+clockText(festival.until-s.minutes)+' left · Residents gather on day 3 from 14:00 to 17:00.',
      vote?buttons():choices))
    if(vote)say((vote==='feast'?'Royal kitchens feed the villages':'Patrols protect the villages')+' · '+clockText(a.fairUntil-s.minutes)+' left')
    else say('Bring '+describe(pledge)+' to '+host.name+' and choose one pledge here. Feast adds 12 food and 3 per shift. Watch repairs 10 health and blocks 10 road raid damage. Each lasts three days or until replaced.')
    const c=caravan(s)
    if(c)body.append(row('bag','Merchant caravan · '+festival.vendor,c.from.name+' → '+c.to.name+' · '+Math.floor(c.progress*100)+'% of route · '+
      (festival.sold?'Hamper sold':describe(festival.goods)+' for '+hamperCost+' crowns'),buttons(pin({i:Math.round(c.x/W),j:Math.round(c.y/H)}))))
    say('Time passes across the planet. Waiting advances events and trade by three game hours.')
    body.append(buttons(doOrder('Wait 3 hours · 1 ration','wait'),['War & aid',go('council')],['Ship & travel',go('departure')]))
    title('Town reports · '+a.sites.reduce((n,p)=>n+p.pop,0)+' residents')
    for(const report of a.news)body.append(row('mail',report.line,clock(report.at)))
  }
  if(id==='council'){
    subnav('Public works','War & peace','Trade & relief','Roads')
    if(page===0){
      title('Public works · Construction '+construction(s))
      say('Pin a job and bring supplies to the site. Return here to repair it for Construction XP and standing. Jobs reopen after 12 minutes of play.')
      for(const [i,p] of a.sites.entries()){
        const job=surveyWorks(s,i)
        if(!job)continue
        const here=p.i===s.i&&p.j===s.j&&!s.inside
        body.append(row(p.focus,p.name+' · '+job.name,
          job.wait||!p.health?job.issue:job.detail,buttons(here?!job.issue&&doOrder('Repair','repairs',i):pin(p))))
      }
      return
    }
    if(page===1){
      title(a.name+' · '+a.rep+' standing')
      say(a.war?'At war with '+a.rival+' · Front '+a.balance+' · Reach +42 to win.':
        a.pact>a.beat?'Truce with '+a.rival+' · '+(a.pact-a.beat)*3+'h left.':'The border with '+a.rival+' is quiet.')
      say('A treaty ends the war for 36 game hours. Aid advances the front. Marching costs one soldier.')
      body.append(buttons(doOrder('Treaty · '+(d.keep?10:25)+' crowns','treaty'),a.war?doOrder('Send 3 ore','aid'):doOrder('Declare war','war'),a.war&&doOrder('March · 2 rations','march')))
      if(d.keep&&d.charter<6){
        const issue=recognitionIssue(s)
        body.append(row('crown',d.recognized?'Sovereignty recognized':'Royal recognition',
          d.recognized?'Sign the kingdom charter at home.':issue||'The court is ready to recognize your independence.',
          !d.recognized&&buttons(pin(a.sites[0]),doOrder('Seek recognition','recognition'))))
      }
      const sovereign=t&&d.charter>=6
      if(sovereign)title('Kingdom of '+t.name+' · '+a.sites.filter(p=>p.v.rule==='crown').length+' provinces')
      else title('Border districts')
      say(sovereign?'Visit a district by road with two soldiers and four rations. A friendly district joins at 40 standing with a trade agreement. To free an occupied district during war, defeat its garrison.':
        'Border districts can fall to sieges. Assign patrols from Roads to protect them. A Kingdom charter lets you claim provinces.')
      for(const [i,p] of a.sites.entries()){
        if(i<3)continue
        const v=p.v
        const state=!p.health?'Ruins':v.mode?'Battle · '+clockText(v.until*180-s.minutes)+' left':v.patrol?'Guarded':v.road?'Linked by road':'No road'
        const claim=sovereign&&p.health&&v.rule!=='crown'&&v.road&&!v.mode&&atSeat(s,p)
        body.append(row(v.rule==='crown'?'crown':v.rule==='rival'?'sword':'house',p.name+' · '+governor(a,p,t),
          state,buttons(pin(p),claim&&doOrder(v.rule==='rival'?'Liberate':'Invite to kingdom','claim',i))))
      }
      return
    }
    if(page===3){
      title('Roads & patrols')
      if(!t||!d.depot){
        say('Reach Village and build a Caravan depot in Growth → Projects. Each trade route can be upgraded to a road.')
        body.append(buttons(['Growth',go('domain')]))
        return
      }
      say('A toll road costs 8 timber, 4 ore and 30 crowns. Each delivery pays 2 extra crowns. Follow its gold line on the world map with Towns on.')
      say('At 10 standing, sign a trade agreement for 8% lower local prices, 3 more crowns and two meals per load while supplies last.')
      body.append(buttons(doOrder('Load 5 timber · '+d.stock+' stored','stock'),['World map',go('map')]))
      title(homeWatch(a)+' guards at home · '+info.defense+' defense')
      say('Send a guard to protect a district against raids and occupation. A guarded province in your kingdom sends 5 crowns per shift.')
      for(const [i,p] of a.sites.entries()){
        const v=p.v,route=d.routes.includes(i),open=roadOpen(a,p)
        const state=[!p.health?'In ruins':v.mode?'Battle':v.rule==='rival'?'Occupied':route?'Timber route':'No route',
          v.road&&'Toll road',v.agreement&&'Food pact',v.patrol&&'Guarded'].filter(Boolean)
        const tasks=buttons(!route&&doOrder('Route · 9','route',i),
          route&&!v.road&&doOrder('Build road','road',i),open&&!v.agreement&&doOrder('Agreement · 18','agreement',i),
          (v.patrol||open)&&doOrder(v.patrol?'Recall guard':'Send guard','patrol',i))
        body.append(row(v.patrol?'shield':'bag',p.name,state.join(' · '),tasks))
      }
      return
    }
    title('Trade routes & relief')
    say('Send relief locally for 3 wood and 1 ore or remotely for 4 wood, 2 ore and 8 crowns. Trade routes ship wood from your depot.')
    for(const [i,p] of a.sites.entries()){
      const q=price(s,p.focus,p)
      body.append(row(p.focus,p.name+' · '+(p.health?p.pop+' people · '+p.health+'% condition':'In ruins'),
        label(p.focus)+' × '+p.stock[p.focus]+' · Buy '+q.buy+' · Sell '+q.sell,
        buttons(pin(p),doOrder('Relief','relief',i),d.depot&&doOrder(d.routes.includes(i)?'End route':'Route · 9 crowns','route',i))))
    }
  }
  if(id==='domain'){
    const level=info.tier
    if(t)subnav('Stages','Projects','Management')
    if(!page||!t){
      const charter=nextCharter(s),current=charterLevel(s)
      const home=t?t.name+' · '+settlementStage(s):current?'Deed secured':'Starting a settlement'
      title(home)
      body.append(panorama(s,d,level))
      const next=charter?charter.name:!t?'First house':d.port&&d.fleet?'Civilization reached':'Civilization'
      const route=el('div','growthNext')
      const goal=!t&&current?'Name your home and place a house outdoors in the wilderness.':
        charter?[charter.terms,charter.issue?'Still needed · '+charter.issue:'Ready to sign outdoors '+(t?'at home.':'in open wilderness.')].join(' '):
        d.port&&d.fleet?'Send your fleet to trade among the stars.':charters.at(-1).terms
      route.append(el('strong','',d.port&&d.fleet?next:'Next · '+next),el('div','',goal),
        buttons([t?'Manage settlement':current?'Plan first house':'Start settlement',()=>visitSettlement(game),true],
          ['Public works',go('council')],t&&pin(t)))
      body.append(route)
      title('Settlement stages')
      say('One permanent settlement per planet. A camp is optional. Choose Upgrade in My settlement → Plans when you meet the requirements.')
      const path=el('ol','growthPath')
      for(const [i,c] of charters.entries()){
        if(!i)continue
        const achieved=i<=current&&!!t||i===7&&d.port&&d.fleet
        const upcoming=charter?.index===i||!t&&current&&i===1||i===7&&current===6&&!achieved
        const step=el('li',achieved?'reached':upcoming?'upcoming':'')
        const terms=el('div')
        terms.append(el('strong','',c.name),el('small','',c.terms))
        const fee=c.fee?c.fee.toLocaleString('en-US')+' crowns':''
        step.append(el('b','',achieved?'✓':String(i)),terms,el('span','',achieved?'Reached':!t&&current&&i===1?'Deed owned':
          [c.level&&'Construction '+c.level,fee].filter(Boolean).join(' · ')))
        path.append(step)
      }
      body.append(path)
      return
    }
    if(page===1){
      title('Settlement projects')
      say('Commission these upgrades outdoors at home. To place shops and homes, open My settlement.')
      for(const w of works)body.append(row(w.art,w.name+' · '+stages[w.requires],w.detail+(d[w.id]?'':' '+describe(ingredientPlan(s,w.cost))+(w.id==='port'?' · 1 Starheart':'')),
        d[w.id]?el('span','complete','Built'):level<w.requires?el('span','desc','Needs '+stages[w.requires]):buttons(doOrder('Build',w.id))))
      return
    }
    title((d.charter>=6?'Kingdom of ':'')+t.name+' · '+d.treasury+' crowns in treasury')
    say((d.workers+d.civic.settlers)+' people · Happiness '+d.morale+'% · Defense '+info.defense+' · '+d.exports+' deliveries · Best standing '+standing(s))
    if(civicIssue(d.civic))say(civicIssue(d.civic)+(d.civic.siege.mode?' · '+clockText(d.civic.siege.until*180-s.minutes)+' to defend your home.':' · Open People for help.'))
    body.append(buttons(['People',()=>visitSettlement(game,'People')],['War & peace',()=>show('council',1)],d.depot&&['Roads',()=>show('council',3)],pin(t)))
    if(level>=3){
      title('Government')
      if(d.government){
        const gov=governments[d.government]
        body.append(row('crown',gov.name,gov.detail))
      }else{
        say('Make a permanent choice outdoors at home.')
        for(const [id,gov] of Object.entries(governments))
          body.append(row('crown',gov.name,gov.detail,buttons(doOrder('Elect','govern',id))))
      }
    }
    title('Household')
    say('Each shift takes 90 seconds of play. Low taxes help families settle. Taxes above 20% cost happiness and prosperity. The tax button cycles from 0% to 30%.')
    body.append(buttons(doOrder('Collect stores','ledger'),doOrder('Tax · '+d.tax+'%','tax'),d.depot&&doOrder('Load 5 wood · '+d.stock+' in transit','stock'),d.depot&&['Trade routes',()=>show('council',2)]))
    if(d.farm)say('Cropland provides two more growing beds here. Open Craft → Nature to plant native trees and herbs.')
    if(d.farm)body.append(row('flower','Cropland',d.crop?(s.minutes>=d.crop?'Ready to harvest':clockText(d.crop-s.minutes)+' to harvest'):'Plant a seed from the Farming workshop.',
      buttons(d.crop?doOrder('Harvest','harvest'):doOrder('Plant','sow'))))
    for(const [k,name,desc,active] of [
      ['cattle','Cattle','8 crowns and 2 rations',d.barn],
      ['workers','Villagers','8 crowns · Assign jobs in My settlement → People',level>=1],
      ['guard','Guards','10 crowns and 1 ore',d.barracks],
      ['army','Soldiers','14 crowns and 2 rations',d.keep],
      ['fleet','Fleet ships','30 crowns, 1 pilot and 3 parts',d.port]
    ])if(active)body.append(row(k==='fleet'?'warp':k==='cattle'?'shroom':'sword',name+' × '+d[k],desc,
      buttons(doOrder('Add',k),k==='cattle'&&doOrder('Tend herd','shear'))))
    title('Local stores')
    for(const [k,n] of Object.entries(d.storage)){
      const item=Object.keys(localYield(s,{[k]:1}))[0]
      body.append(row(k,label(item)+' × '+n,(s.bag[item]||0)+' carried',buttons(doOrder('Store 5', 'deposit',k),doOrder('Take 5','withdraw',k))))
    }
  }
  if(id==='professions'){
    const heading=el('h3','','Workshop · '+s.bag.coin+' crowns')
    body.append(heading)
    body.append(row('house','Survival '+survival(s)+' · Construction '+construction(s),
      campingHint+' '+trainingHint,buttons(['Public works',go('council')])))
    say('Train in the field. Each level 2 recipe makes supplies without awarding XP.')
    const bar=el('div','tabs')
    body.append(bar)
    for(const group of groups)bar.append(action(group,()=>{game.guild=group;show(id)},(game.guild||groups[0])===group))
    for(const t of trades.filter(v=>v.group===(game.guild||groups[0]))){
      const make=action(t.action,work,true)
      const guide=action('Level guide',()=>{game.skillGuide=t.id;show('skills')})
      guide.setAttribute('aria-label',t.name+' level guide')
      const n=row(t.art,'','',buttons(make,guide))
      const name=el('div'),meter=el('div','meter'),fill=el('i')
      meter.setAttribute('role','progressbar')
      meter.setAttribute('aria-label',t.name)
      meter.append(fill)
      const batch=el('select')
      batch.setAttribute('aria-label',t.name+' batch size')
      const sizes=workshopBatches(s,t.id)
      for(const count of sizes)batch.append(new Option('× '+count,count))
      if(sizes.length>1){
        batch.onchange=()=>draw(progress(s,t.id))
        make.before(batch)
      }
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
        next.textContent=goal
        make.disabled=p.level<2||p.full
        const count=Number(batch.value),{cost,gain}=batchRecipe(s,t,count)
        recipe.textContent=p.full?'Fully improved':describe(ingredientPlan(s,cost))+' → '+describe(gain)+' · '+(p.minutes*count)+'m'
      }
      function work(){
        const count=Number(batch.value),{gain}=batchRecipe(s,t,count)
        const reason=practice(game,t.id,true,count)
        if(reason){result.textContent=reason;return}
        heading.textContent='Workshop · '+s.bag.coin+' crowns'
        draw(progress(s,t.id))
        result.textContent=describe(gain)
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
  if(d.infirmary){
    stamp(scenery('house',2,s.r,0),286,48,27)
    rect('#b84847',281,33,10,10);rect('#fff6da',285,34,2,8);rect('#fff6da',282,37,8,2)
  }
  for(let i=0;i<Math.min(d.guard+d.workers+d.civic.settlers,8);i++)stamp(actor('villager',i%4,0,0),228+i*12,60,15)
  stamp(courierPortrait(s),187,59,20);stamp(actor('fire',0,0,0),201,59,13)
  return c
}

export function realmPages(){
  return [
    ...charters.slice(1).map(c=>({id:'charter-'+c.name.toLowerCase(),name:c.name+' charter',category:'Guides',art:['icon','house'],
      description:c.terms,stats:{...(c.level?{Construction:c.level}:{}),Fee:c.fee?c.fee.toLocaleString('en-US')+' crowns':'None'},
      source:'Open My settlement with U. Buy your deed in the wilderness and sign each later charter outdoors at home. '+trainingHint})),
    ...incidents.map(([name,,description],i)=>({id:'incident-'+i,name,category:'Quests',art:['icon',art[i]],description,
      stats:{Interval:'12 game hours',Standing:'+9',...([2,3,6].includes(i)?{'Enemy HP by realm':[0,1,2,3].map(r=>incidentHP(i,r)).join(' / ')}:{})},
      source:'Press L and find the world event below your land. Pin the incident and reach its marker before the deadline.'})),
    ...works.map(w=>({id:'domain-'+w.id,name:w.name,category:'Places',art:['icon',w.art],description:w.detail,
      stats:{Stage:stages[w.requires],Cost:describe(w.cost)+(w.id==='port'?' · 1 Starheart':'')},source:'Growth → Projects. Stand outdoors at your homestead to commission civic works.'})),
    ...[
      ['commerce','Local markets','coin','Supply, damaged districts, wars and your reputation set local prices. Buy surplus where the price is low. Sell at a settlement where demand is high. A caravan travels between districts.'],
      ['immigration','Immigration and fever','potion','In My settlement → People, keep a well, workers, spare meals, at least 65% happiness and tax at 15% or less for four consecutive shifts. An arrival or birth fills a bed. Every three people share a meal. Three hungry shifts cause six shifts of fever. Treat it with two tonics or build an infirmary and keep two flowers in local storage.'],
      ['roads','Toll roads and patrols','bag','Build a depot at Village, sign a timber route for 9 crowns and build a road for 8 timber, 4 ore and 30 crowns. At 10 standing an agreement costs 18 crowns. Linked districts pay more for timber, send meals and can receive a guard from the barracks. Turn on Towns to see roads on the map.'],
      ['siege','Sieges and annexation','shield','Return home during a siege and defeat the three captains within 12 game hours. Guards and soldiers help defend the streets. After independence, bring two soldiers and four rations along a road to a border district. Invite allies at 40 standing with a trade agreement or liberate hostile districts during a war. Guarded provinces pay tribute.'],
      ['borders','Diplomacy and war','sword','Support your side with ore or soldiers. A treaty lasts 36 hours. Ruined settlements stop trading until you send relief. News reaches the dispatch board every three game hours.'],
      ['civic','Settlement stages','house','Camps are optional. A permanent settlement grows from Homestead through Hamlet, Village, Town, City, Kingdom and Civilization. Land rights, government and commerce are local to each planet. Open Growth to see the requirements for your next charter.'],
      ['works','Public works','wood',trainingHint+' Open War & aid → Public works to pin a district. Bring supplies there to earn crowns, Construction XP and three standing. Each district has a separate 12-minute cooldown in active play.'],
      ['government','Government','crown','A chartered town chooses one permanent government in Growth → Management. '+Object.values(governments).map(g=>g.name+' · '+g.detail).join(' ')],
      ['sovereignty','Royal recognition','crown','Bring your city to 50 local or faction standing. Build the citadel, recruit eight soldiers and sign a treaty. Ask the court for recognition in War & aid → War & peace at the capital, then sign the Kingdom charter at home. Keep a trade route open and stay at peace for an allied kingdom.'],
      ['trust','Trust and betrayal','mail','Visit residents on separate days. Gifts improve local standing and two favors let you hire a companion. Stealing breaks trust. Repay the victim to make amends.']
    ].map(([id,name,k,description])=>({id:'civic-'+id,name,category:'Guides',art:['icon',k],description,stats:{Menu:'Menus · N'},
      source:id==='trust'?'Speak to a resident, then open Menus → Companions to manage your recruits.':id==='civic'?'Choose Menus → Growth to see the next settlement stage.':'Choose Menus → War & aid for regional prices, relief and diplomacy.'}))
  ]
}
