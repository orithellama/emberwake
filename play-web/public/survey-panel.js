import {answerSignal,contactInfo,settleContact} from './first-contact.js'
import {citizenSprite} from './art/citizens.js'
import {actor} from './art/actors.js'
import {itemArt} from './pack-art.js'
import {Expedition,globe,price} from './space.js'
import {biomes,scanSites} from './frontier.js'
import {frontierPacks} from './frontier-ecology.js'
import {surveySpecies} from './wildlife.js'
import {frontierSprite} from './art/frontier-fauna.js'
import {cargoArt,localCargo} from './cargo.js'
import {quoteCargo} from './imports.js'
import {icon} from './art/icons.js'

export function surveyPanel(game,body,{el,action,openPanel,close,toast}){
  const {s}=game,run=new Expedition(game),area=run.area,index=s.frontier
  const b=biomes[index],spec=run.planetInfo(area)
  const form=el('div','fieldSurvey'),left=el('section'),right=el('section')
  const header=el('div','surveyTitle')
  const title=el('div')
  title.append(el('h3','',area.name),el('b','',(area.name===spec.type?b.theme:spec.type)+' · '+spec.gravity+' g'),el('div','',b.hazard))
  header.append(globe(index,s.campaign?.seed??s.seed),title)
  left.append(header,el('p','',b.tip))
  if(b.theme==='Ocean')left.append(el('p','surveyIntel','Sail south from the first landing pad. Press E in deep water. Outfit your ship in orbit under Ship → Kit.'))
  const stack=(image,label,detail)=>{
    const line=el('div','surveyLine'),caption=el('div')
    caption.append(el('b','',label),el('small','',detail))
    line.append(image,caption)
    return line
  }
  const goods=localCargo(s),offer=quoteCargo(s,goods.id,false)
  left.append(stack(cargoArt(goods.id),goods.name,offer.buyer?'Best buyer · '+offer.buyer+' · '+offer.peak+' crowns':goods.source))
  for(const o of [...frontierPacks[index],...Object.values(surveySpecies[index])]){
    const sprite=frontierSprite(o,1,3,'')
    const copy=el('canvas')
    copy.width=sprite.width;copy.height=sprite.height
    copy.getContext('2d').drawImage(sprite,0,0)
    left.append(stack(copy,o.name,(o.biome?o.biome+' · ':'')+o.attack+' · '+o.hp+' base HP'))
  }
  const sites=scanSites(game),complete=sites.filter(o=>o.done).length
  const survey=el('h3','','Survey · '+complete+'/3')
  right.append(survey)
  const purchase=id=>{
    if(!form.isConnected||!run.buy(id))return
    openPanel('survey')
    toast(run.notice)
  }
  for(const o of sites){
    const place=['Landing pad','Cave entrance',b.town][o.index],pin=()=>{
      s.pin={i:o.i,j:o.j,r:s.r,title:place}
      close()
      toast('Follow the mint arrow to '+place)
    }
    const finding=o.done&&b.findings?.[o.index]
    const row=stack(icon((index===15?['warp','book','compass']:['ore','relic','star'])[o.index]),o.name,finding||place+' · '+o.i+', '+(-o.j))
    if(o.done)row.append(el('b','surveyDone','Recorded'))
    else if(o.here){
      const btn=action(game.canRest()?'Scan':'In combat',()=>purchase('survey'),true)
      btn.disabled=!game.canRest()
      row.append(btn)
    }else row.append(action('Pin',pin))
    right.append(row)
  }
  const info=el('p','surveyIntel')
  if(!complete||complete<3)info.textContent='Stand outdoors in the marked region. Open this journal and choose Scan.'
  else info.textContent=(area.sector?'File the survey at '+run.sectors[area.sector].name+'. ':'')+'Visit the original landing pad to manage a colony.'
  right.append(info)
  if(sites[0].here&&complete===3){
    for(const a of run.offers()){
      const row=stack(icon('house'),a.label,a.lock||price(a.cost)||a.hint)
      const submit=action(a.lock?'Locked':'Select',()=>purchase(a.id))
      submit.disabled=!!a.lock
      row.append(submit);right.append(row)
    }
  }
  right.append(el('h3','',game.goal()[0]))
  const links=el('div','actions')
  links.append(action('Quest log',()=>openPanel('localLog')),action('Field jobs',()=>openPanel('jobs')),action('World map',()=>openPanel('map')),action('Ship',()=>openPanel('departure')))
  right.append(links)
  form.append(left,right)
  const nav=el('nav','tabs contactTabs')
  const surveyTab=action('Survey',()=>show(false))
  const channel=action('First contact',()=>show(true))
  channel.prepend(icon('mail'))
  nav.append(surveyTab,channel)
  body.append(nav,form)
  function show(contact,confirm=''){
    surveyTab.classList.toggle('current',!contact)
    channel.classList.toggle('current',contact)
    surveyTab.setAttribute('aria-pressed',String(!contact))
    channel.setAttribute('aria-pressed',String(contact))
    form.classList.toggle('meeting',contact)
    if(contact)meeting(confirm)
    else form.replaceChildren(left,right)
    body.scrollTop=0
  }
  function locate(title,[i,j]){
    if(!form.isConnected||s.frontier!==index||s.inside)return
    s.pin={i,j,r:s.r,title}
    game.emit('save')
    close();toast('Follow the mint arrow · '+title)
  }
  function meeting(confirm){
    const info=contactInfo(game),{envoy,people,pact,completed,paid,reason}=info
    const pending=pact!==undefined&&!paid
    const host=el('section','envoy'),job=el('section','envoyTasks')
    const speaker=el('div','surveyTitle')
    const profile=el('div')
    const variant=(index+1)*3163
    const npc={kind:'villager',citizen:{variant,id:people.id},facing:0}
    speaker.append(citizenSprite(actor('villager',index%4),npc,0),profile)
    speaker.style.setProperty('--banner',b.tint)
    profile.append(el('small','surveyIntel',people.species+' · '+people.era),el('h3','',envoy.name),el('div','',people.kingdom))
    const quote=completed?envoy[pact]:envoy.call
    host.append(speaker,el('h3','',envoy.title),el('p','envoyQuote','“'+quote+'”'))
    if(pact){
      host.append(stack(icon('shield'),pact==='supply'?'Supply pact':'Service pact',info[pact]))
      host.append(el('p','surveyIntel',info.tier+' · '+completed+' requests fulfilled'))
    }
    host.append(stack(icon('relic'),people.faith,people.custom))
    const past=el('details'),summary=el('summary','','History of '+area.name)
    past.append(summary,el('p','',people.history))
    host.append(past)
    form.replaceChildren(host,job)
    const title=confirm?'Confirm permanent pact':paid?'Request fulfilled':pending?'Help the settlement':'Incoming signal'
    job.append(el('h3','',title))
    if(paid){
      job.append(el('p','surveyIntel','The next request arrives at midnight. You can return on a later flight.'))
      if(completed===3)job.append(el('p','','Trusted ally · Your pay has risen to 6 '+info.currency+'.'))
      job.append(stack(icon('mail'),'A message from '+envoy.name,people.rumor))
      job.append(action('Back to survey',()=>show(false),true))
      return
    }
    const answer=()=>{
      if(!form.isConnected||!answerSignal(game,index))return
      show(true)
    }
    const pay=method=>{
      if(!form.isConnected)return
      if(!pact&&!confirm)return show(true,method)
      if(!settleContact(game,index,method))toast('Request unavailable · Check your supplies and location')
      show(true)
    }
    if(confirm){
      const aid=confirm==='supply'
      job.append(el('p','envoyQuote','“'+envoy[confirm]+'”'),
        el('p','',aid?'Give '+info.need+' × '+info.item.name+'.':'Report both field tasks. You keep your supplies.'),
        el('p','surveyIntel',info[confirm]),el('p','','This choice is permanent here. You can still help either way on later days.'))
      const row=el('div','actions')
      row.append(action('Go back',()=>show(true)),action(aid?'Sign supply pact':'Sign service pact',()=>pay(confirm),true))
      job.append(row)
      return
    }
    if(reason)job.append(el('p','surveyIntel',reason))
    if(reason&&!(run.survey.survey&1))job.append(action('View survey',()=>show(false),true))
    if(!s.inside&&(s.i||s.j))job.append(action('Track landing pad',()=>locate('Landing pad',[0,0])))
    if(!pending){
      job.append(el('p','','Meet '+envoy.name+' at the landing pad. Bring supplies or work in the field. Your first handover commits to one local pact.'))
      job.append(stack(icon('bag'),'Supply pact',info.supply),stack(icon('ship'),'Service pact',info.service))
      const accept=action('Answer signal',answer,true)
      accept.disabled=!!reason
      job.append(accept)
      return
    }
    job.append(el('p','surveyIntel','+'+info.reward+' '+info.currency+' · +2 standing · +24 Diplomacy XP'))
    if(!pact)job.append(el('small','','Choose a permanent pact for this world.'))
    const supply=el('div','envoyChoice'),service=el('div','envoyChoice')
    const deliver=action('Give '+info.need+' × '+info.item.name,()=>pay('supply'),true)
    deliver.disabled=!!reason||info.have<info.need
    supply.append(stack(itemArt(info.item.id),pact?'Bring supplies':'Supply pact',info.have+' / '+info.need+' '+info.item.name+' · '+info.item.source))
    if(!pact)supply.append(el('small','surveyIntel',info.supply))
    supply.append(deliver)
    service.append(el('strong','',pact?'Fieldwork':'Service pact'))
    if(!pact)service.append(el('small','surveyIntel',info.service))
    for(const step of info.steps){
      const done=step.progress===step.need,row=el('div','surveyLine')
      const label=el('div',done?'surveyDone':'',step.title)
      label.prepend(el('span','',done?'✓ ':step===info.first?'› ':''))
      row.append(label,el('b','',step.progress+'/'+step.need))
      if(step.point&&step===info.first&&!s.inside)row.append(action('Track',()=>locate(step.title,step.point)))
      service.append(row)
    }
    if(info.first){
      const hint=info.first.kind==='hunt'?'Hunt any local patrol outdoors. Check the map for nearby species.':'Complete both steps in order outdoors.'
      service.append(el('small','',hint))
    }else{
      const report=action('Report fieldwork',()=>pay('service'),true)
      report.disabled=!!reason
      service.append(report)
    }
    job.append(supply,service)
  }
  show(false)
}
