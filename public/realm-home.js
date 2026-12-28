import {icon} from './art/icons.js'
import {realmScene} from './art/realm-scenes.js'
import {campLock,charters,charterLevel,construction,settlementStage,survival} from './charters.js'
import {realm} from './realms.js'
import {connected} from './starwire.js'
import {resetTownTab} from './homestead.js'

export function visitSettlement(game,page='Build'){
  resetTownTab(game,page)
  game.emit('panel','estate')
}

export function realmHome(game,body,{el,action,show,build},event){
  const {s}=game,t=s.estates[s.r],a=realm(s),d=a.d
  const deed=charters[1],ownsLand=charterLevel(s)>0
  const section=(name,info)=>{
    const h=el('h3','realmLabel',name)
    h.append(el('small','',info))
    body.append(h)
  }
  const plans=el('div','landChoices')
  function choice(kind,name,stat,detail,primary,secondary){
    const card=el('section','landChoice '+kind)
    const scene=realmScene(game,kind)
    scene.setAttribute('aria-hidden','true')
    const caption=el('div','landCaption'),buttons=el('div','landActions')
    caption.append(el('strong','',name),el('small','',stat))
    buttons.append(primary,secondary)
    card.append(scene,caption,el('div','landDetail',detail),buttons)
    plans.append(card)
  }
  section('Your land',game.w.name)
  const camp=action('Build camp',()=>build({village:false}),true)
  camp.disabled=!!s.inside
  const campTip=s.inside?'Step outside to build. You can still choose where to respawn.':
    campLock(s,'tent')?'Build a fire for 2 timber and rest to set a checkpoint. Tents need Survival 5.':
      'Pack up and move anytime. Quick camp places a tent and fire for 7 timber and 2 flowers.'
  choice('camp','Camp','Survival '+survival(s),campTip,camp,action('Set respawn',()=>visitSettlement(game,'Respawn')))
  const settlementTip=t?t.name+' · '+t.plots.length+(t.plots.length===1?' plot':' plots')+' · '+d.workers+' hired · '+d.morale+'% happy':
    ownsLand?'Deed owned. Name your settlement and place your first house in the wilderness.':
      'Build a permanent home and grow it into a city. A deed costs '+deed.fee+' crowns at Construction '+deed.level+'.'
  choice('settlement',t?settlementStage(s):'Settlement','Construction '+construction(s),settlementTip,
    action(t?'Manage settlement':ownsLand?'Plan first house':'Start settlement',()=>visitSettlement(game),true),
    action('Growth',()=>show('domain')))
  body.append(plans)
  section('Across the realm',a.name+' · '+(a.war?'At war':'At peace'))
  const links=el('nav','realmDestinations')
  function link(id,key,name,detail){
    const b=action('',()=>show(id))
    b.className='realmLink'
    b.setAttribute('aria-label',name)
    const text=el('span')
    text.append(el('strong','',name),el('small','',detail))
    b.append(icon(key),text,el('span','realmChevron','›'))
    links.append(b)
  }
  link('village','house','Local villages','Trade, defend or raid')
  link('council','sword','War & aid','Repair towns or make peace')
  link('exchange','coin','Starwire',connected(game)?'Place buy and sell orders':'Preview market orders')
  body.append(links,event)
}
