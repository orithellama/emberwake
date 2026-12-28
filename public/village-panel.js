import {realm,nearestSite,refreshSite} from './realms.js'
import {attackVillage,canRaid,industry,offer,present,reinforce,sellImport} from './villages.js'
import {culture} from './cultures.js'
import {governor} from './provinces.js'
import {heraldry} from './art/citizens.js'
import {currencyLabel,funds} from './currency.js'
import {localMint} from './regions.js'
import {rawId} from './harvests.js'
import {itemArt} from './pack-art.js'
import {stacks} from './pack.js'
import {architecture} from './art/planet-architecture.js'
import {surfaceStyle} from './art/surface-style.js'
import {scenery} from './art/scenery.js'

export function villagePanel(game,body,{el,action,close,openPanel}){
  const {s}=game,c=culture(s),a=realm(s),mint=localMint(s)
  const [work,exported,need]=industry(s),currency=currencyLabel(mint)
  const type={tree:'timber',shroom:'mushrooms',flower:'flowers',ore:'ore'}
  const pos=p=>p.i+', '+(-p.j)
  const banner=el('div','civicBanner'),text=el('div')
  const crest=heraldry(c.id)
  text.append(el('strong','',c.kingdom),el('div','',c.species+' · '+c.era),el('small','',c.faith))
  const building=architecture(scenery('house',1,s.r), 'house',surfaceStyle(s),0)
  banner.append(crest,text,building)
  const ledger=el('div','ledger'),places=el('div','civicSites')
  const details=el('details','civicLore')
  details.append(el('summary','',game.w.name+' · Local history'),el('p','',c.history),el('p','',c.rumor))
  body.append(banner,ledger,places,details)
  function draw(p,confirm=false,message=''){
    const v=p.v,here=present(s,p)
    const info=el('div','civicReport'),controls=el('div','civicActions')
    const line=el('strong','',p.name+' · '+(here?'Here':pos(p)))
    info.append(line,el('div','',p.pop+' residents · '+(v.free?'Self-sufficient':'Relies on caravans')))
    info.append(el('small','',[governor(a,p,s.estates[s.r]),v.road&&'Toll road',v.agreement&&'Food pact',v.patrol&&'Patrol'].filter(Boolean).join(' · ')))
    const meters=el('div','villageMeters')
    for(const [label,n,max] of [['Health',p.health,100],['Food',v.food,80],['Walls',v.wall,3]]){
      const meter=el('div'),fill=el('i')
      fill.style.setProperty('--fill',n/max*100+'%')
      meter.append(el('span','',label+' '+n+'/'+max),fill)
      meters.append(meter)
    }
    info.append(meters)
    if(v.rule==='rival'){
      info.append(el('div','raidWarning','Occupied · Local prices up 25%. Timber deliveries suspended.'))
      controls.append(action('War & peace',()=>openPanel('council',1)))
    }else if(s.estates[s.r]&&a.d.depot){
      controls.append(action('Roads & patrols',()=>openPanel('council',3)))
    }
    if(!here)controls.append(action('Pin village',()=>{
      s.pin={r:s.r,i:p.i,j:p.j}
      close();game.emit('toast','Pin set · '+p.name)
    },true))
    if(!p.health)info.append(el('div','raidWarning','In ruins · Visit the relief sign to rebuild.'))
    else if(v.mode){
      const remain=Math.ceil((v.until*180-s.minutes)/60)
      info.append(el('div','raidWarning',(v.mode==='plunder'?'Defeat the town guard':'Drive out '+a.rival)+' · '+[0,1,2].filter(i=>!(v.mask&(1<<i))).length+' left · '+remain+'h'))
      if(here)controls.append(action('Join battle',close,true))
    }else if(here){
      if(confirm){
        info.append(el('div','raidWarning','Lose 15 standing now. Defeat three guards in 12 hours to loot 10 '+currency+' and damage the village.'))
        controls.append(action('Attack guards',()=>{if(attackVillage(game,p,refreshSite))close()}),action('Stand down',()=>draw(p)))
      }else{
        if(v.wall<3)controls.append(action('Build wall · 4 timber + 2 ore',()=>draw(p,false,reinforce(game,p)?'Walls strengthened.':'Gather more timber and ore.')))
        if(canRaid(s,p))controls.append(action('Raid village',()=>draw(p,true)))
      }
    }
    controls.append(action('Local quests',()=>openPanel('jobs')))
    const trade=el('div','civicReport')
    const title=el('div','villageGoods'),sample=rawId(s,exported)
    title.append(itemArt(sample),el('strong','',work+' · '+game.itemName(sample)))
    trade.append(title,el('div','','Wanted · Imported '+type[need]+' · 3 '+currency+' each. Other imports earn 1.'),
      el('small','','Purse '+funds(s,mint)+' · Market reserve '+v.reserve+' '+currency))
    const offers=stacks(s).map(({id})=>offer(s,p,id)).filter(Boolean).sort((a,b)=>b.unit-a.unit)
    if(!here||v.mode)trade.append(el('div','',v.mode?'Trade suspended until the fighting stops.':'Visit the settlement outdoors to sell imports.'))
    else if(!offers.length)trade.append(el('div','','Bring raw harvests from another world.'))
    else for(const q of offers){
      const row=el('div','villageGoods'),sell=action('Sell 1 · +'+q.unit,()=>{
        if(sellImport(game,p,q.id))draw(p,false,'Sold '+game.itemName(q.id)+' · +'+q.unit+' '+currency)
      })
      sell.disabled=!q.can
      row.append(itemArt(q.id),el('span','',game.itemName(q.id)+' ×'+s.bag[q.id]),sell)
      trade.append(row)
    }
    if(message)info.append(el('small','',message))
    info.append(controls)
    ledger.replaceChildren(info,trade)
    places.replaceChildren()
    for(const site of a.sites){
      const b=action(site.name,()=>{draw(site);body.scrollTop=0},site===p)
      b.append(el('small',site.v.mode?'raidWarning':'',!site.health?'Ruins':site.v.mode?'Battle · '+pos(site):pos(site)))
      b.setAttribute('aria-pressed',site===p)
      places.append(b)
    }
  }
  draw(nearestSite(s))
}
