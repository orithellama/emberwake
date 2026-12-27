import {Expedition,globe,price} from './space.js'
import {biomes,scanSites} from './frontier.js'
import {frontierPacks} from './frontier-ecology.js'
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
  for(const o of frontierPacks[index]){
    const sprite=frontierSprite(o,1,3,'')
    const copy=el('canvas')
    copy.width=sprite.width;copy.height=sprite.height
    copy.getContext('2d').drawImage(sprite,0,0)
    left.append(stack(copy,o.name,o.attack+' · '+o.hp+' base HP'))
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
  body.append(form)
}
