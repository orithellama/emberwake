import {chapter,chapterTarget,stageChapter,readChapter} from './campaign.js'
import {journeyPanel,offerJourney} from './journey-panel.js'
import {ingredientPlan} from './harvests.js'
import {depthAt} from './caverns.js'
import {acts,chapters,aftermath} from './throne.js'
import {wildlife} from './wildlife.js'
import {trail} from './trail.js'
import {terrainBlock,landscape} from './art/continents.js'
import {occupiedBase} from './obstacles.js'
import {distance,monsters} from './world.js'
import {vista} from './art/vista.js'
import {icon} from './art/icons.js'

const cache=new WeakMap()
const choices={banner:['crown','thorns'],siege:['lift','wall'],press:['free','summon'],verdict:['king','commons']}
export function initSaga(s){
  const raw=s.saga
  if(!raw)return
  const a=s.saga={active:raw.active===true}
  for(const [key,values] of Object.entries(choices))if(values.includes(raw[key]))a[key]=raw[key]
  a.steps=chapters(s).map((list,i)=>{
    const n=raw.steps?.[i]
    return Number.isInteger(n)&&n>=0&&n<=list.length?n:0
  })
}
function agenda(game){
  const {s}=game,a=s.saga,r=s.r
  const key=[s.seed,r,a?.steps?.[r],a?.banner,a?.press,a?.siege,a?.verdict].join(':')
  if(cache.get(game)?.key===key)return cache.get(game)
  const list=chapters(s)[r],step=a?.steps?.[r]||0,entry=list[step]
  let pos
  if(entry){
    pos=entry.place==='harbor'?[0,0]:game.goals[entry.place]||trail({...s,i:0,j:0},entry.place,64)
    if(!pos)pos=entry.depth?trail({...s,i:0,j:0},'quarry',90):[0,0]
  }
  const item={list,entry,pos,step,key,id:'throne-'+r+'-'+step}
  cache.set(game,item)
  return item
}
export function mission(game){
  if(game.s.journey)return chapter(game)
  const {s}=game
  if(!s.saga?.active||Number.isInteger(s.frontier)||!s.continent||!s.r&&!game.p.letter)return
  const m=agenda(game)
  if(m.entry)return m
}
export function sagaGoal(game){
  const m=mission(game)
  if(m)return [m.entry.name,m.pos,m.entry.depth?(m.entry.place==='ruins'?'dungeon':'cave'):'letter']
}
function here(game,m){
  return m&&game.s.i===m.pos[0]&&game.s.j===m.pos[1]
}
export function sagaTarget(game){
  if(game.s.journey)return chapterTarget(game)
  const m=mission(game),{zone:z,s}=game
  if(!m||s.pin?.r===s.r&&!s.inside)return
  if(!here(game,m))return s.inside?z.objects.find(o=>o.exit):null
  if(s.inside&&!z.depth)return z.objects.find(o=>o.exit)
  if((m.entry.depth||0)!==z.depth)
    return z.objects.find(o=>z.depth<(m.entry.depth||0)?(z.depth?o.deeper:o.expedition):o.exit)
  return z.objects.find(o=>!o.gone&&o.guardPost===m.id)||z.objects.find(o=>o.saga===m.id)
}

// Quest objects live outside the numbered generation stream. They are
// re-created on arrival, so an ordinary chest or letter can never replace one.
function locate(z,x,y){
  for(let d=0;d<160;d+=10)for(let j=-d;j<=d;j+=10)for(let i=-d;i<=d;i+=10){
    if(Math.max(Math.abs(i),Math.abs(j))!==d)continue
    const a=x+i,b=y+j
    if(Math.abs(a)>201||Math.abs(b)>140||occupiedBase(z,a,b,12))continue
    if(z.cavern&&depthAt(z.cavern,a,b)<18)continue
    if(!z.inside&&(terrainBlock(z,a,b)||landscape(z,a,b)==='water'))continue
    if(z.objects.some(o=>!o.gone&&Math.hypot(o.x-a,o.y-b)<25))continue
    return {x:a,y:b}
  }
  return {x:0,y:26}
}
export function stageMission(game){
  if(game.s.journey)return stageChapter(game,locate)
  const {s,zone:z}=game,m=mission(game)
  if(!z||Number.isInteger(s.frontier))return
  if(z.objects.some(o=>o.saga||o.guardPost))z.objects=z.objects.filter(o=>!o.saga&&!o.guardPost)
  if(!here(game,m)||s.inside&&!z.depth||z.depth!==(m.entry.depth||0))return
  const {entry:e,id}=m
  z.objects.push({id,kind:e.treasure?'chest':'letter',saga:id,v:0,...locate(z,e.depth?72:34,e.depth?-64:36),prompt:e.treasure?'Search treasury':'Read · '+e.name})
  for(const [index,species] of (e.foes||[]).entries()){
    const key=id+'-guard-'+index
    if(s.changes[key])continue
    const native=wildlife[s.r].find(n=>n.id===species)
    const {x,y}=locate(z,[-52,72,12][index],[-35,-54,-98][index])
    const hp=native.hp+160*s.r+40*z.depth
    z.objects.push({kind:native.kind,native,x,y,homeX:x,homeY:y,id:key,v:s.r,guardPost:id,
      max:hp,hp,phase:index,element:native.element})
  }
}
export function enableSaga(game,active){
  const {s}=game
  s.saga={...s.saga,active}
  initSaga(s)
  // Rebuild the active stage without resetting living enemies or other loot.
  for(const z of game.zones.values())if(z!==game.zone)z.objects=z.objects.filter(o=>!o.saga&&!o.guardPost)
  if(active)s.pin=null
  stageMission(game)
  game.emit('save')
}
export function readMission(game,o){
  if(game.s.journey)return readChapter(game,o)
  const {s,zone:z}=game,m=mission(game)
  if(!m||o.saga!==m.id||!z.objects.includes(o)||distance(o,s)>46)return
  const {entry:e,step}=m
  const alive=z.objects.filter(p=>!p.gone&&(p.guardPost===m.id||e.depth&&monsters.includes(p.kind)))
  if(alive.length)return game.emit('toast','Defeat '+alive.length+' remaining · '+(alive[0].native?.name||'guardian'))
  const costs=Object.entries(ingredientPlan(s,e.cost||{}))
  const needed=costs.map(([k,n])=>game.itemName(k)+' '+s.bag[k]+'/'+n).join(' · ')
  const scene={kind:e.scene,label:acts[s.r][0],phase:'Chapter '+(step+1)}
  const pay=()=>costs.every(([k,n])=>s.bag[k]>=n)
  function finish(value){
    if(game.s!==s||game.zone!==z||!z.objects.includes(o)||mission(game)!==m||distance(o,s)>46||!pay())return
    if(e.choice&&!choices[e.choice].includes(value))return
    for(const [k,n] of costs)game.gain(k,-n)
    if(e.choice)s.saga[e.choice]=value
    s.saga.steps[s.r]++
    if(s.r>0)game.p.letter=true
    if(e.seal)game.p[e.seal]=true
    if(e.treasure){
      game.gain('coin',e.treasure)
      game.gain('crystal',s.r+1)
    }
    stageMission(game)
    game.sound(e.treasure?'loot':'level')
    game.emit('save')
    const next=mission(game)
    const result=e.treasure?'+'+e.treasure+' crowns · +'+(s.r+1)+' aether\n\n':''
    const seal=e.seal==='dungeon'?'The guardian is unbound. Enter Warden’s Gate and fight.':e.seal==='cave'?'First seal broken. ':''
    const passage=next?.entry.task||(!s.r?'Follow the gold arrow to Echo Cavern. Nell’s letter is the key.':'')
    game.dialog(e.name,result+seal+passage,undefined,{scene:{...scene,phase:'Complete'}})
  }
  function ask(retry=false){
    const buttons=e.options?e.options.map(([text,v])=>[text,()=>finish(v)]):
      e.riddle?e.riddle.map((text,i)=>[text,()=>i===e.answer?finish():ask(true)]):
      [[e.treasure?'Take treasure':e.cost?'Deliver materials':'Keep letter',()=>finish()]]
    if(!pay())buttons.length=0
    buttons.push(['Return later',()=>{}])
    game.dialog(e.name,e.text+(retry?'\n\n'+e.hint:'')+(needed?'\n\n'+needed:''),buttons,
      {scene:{...scene,phase:retry?'Try again':e.riddle?'Puzzle':scene.phase}})
  }
  ask()
}
export function finalLetter(s){
  return s.saga?.verdict?'\n\n'+aftermath(s):''
}

export function sagaPanel(game,body,{el,btn}){
  if(game.s.journey)return journeyPanel(game,body,{el,btn})
  const {s}=game,{list,step,pos}=agenda(game)
  const active=s.saga?.active
  const [title,lead]=acts[s.r]
  const left=el('div','logList'),right=el('article','logPage')
  const scroll=el('div','logScroll'),actions=el('div','logActions')
  const playing=document.querySelector('#landing').hidden
  body.replaceChildren(left,right)
  right.append(scroll,actions)
  const cards=[]
  function show(i){
    cards.forEach((card,k)=>card.setAttribute('aria-pressed',k===i))
    const e=list[i],done=i<step
    const ready=active&&mission(game)
    const art=el('div','throneArt')
    art.append(vista(e?.scene||'harbor',s.r,!!e?.depth))
    const copy=el('div','')
    copy.append(el('small','',game.w.name+' · Act '+(s.r+1)+' / 4'),el('h3','',title))
    const hero=el('div','logHero')
    hero.append(art,copy)
    scroll.replaceChildren(hero)
    actions.replaceChildren()
    const paragraph=(text,cls='')=>scroll.append(el('p',cls,text))
    if(!done)paragraph(lead)
    if(!e){
      paragraph(s.r===3&&s.saga?.verdict?aftermath(s):'The court’s archives are open. The recovered letters are kept here.')
      paragraph(game.goal()[0],'logSignature')
    }else{
      scroll.append(el('h4','',(done?'Recovered · ':'')+e.name))
      if(done){
        paragraph(e.text,'logStory')
        if(e.options)paragraph('You chose “'+e.options.find(o=>o[1]===s.saga[e.choice])?.[0]+'”','logSignature')
      }else if(!s.r&&!game.p.letter)paragraph('Start in '+game.w.village+'. Follow the gold arrow and read Nell’s letter outside the house.')
      else{
        paragraph(e.task)
        paragraph('Destination · '+pos[0]+', '+(-pos[1])+(e.depth?' · B'+e.depth:''),'logSignature')
        if(e.treasure)paragraph('Treasure · '+e.treasure+' crowns and '+(s.r+1)+' aether')
        if(ready&&playing)actions.append(btn('Show on map',()=>game.emit('mapFocus',pos),'action primary'))
      }
    }
    if(!active)paragraph('Story mode adds battles and decisions to your current voyage. Your sigils, items and discoveries stay with you.')
    if(playing)offerJourney(game,body,actions,{el,btn})
    if(playing)actions.append(btn(active?'Pause story':'Start story mode',()=>{
      enableSaga(game,!active)
      sagaPanel(game,body,{el,btn})
    },active?'action':'action primary'))
    scroll.scrollTop=0
  }
  for(let i=0;i<=Math.min(step,list.length);i++){
    const entry=list[i]
    const card=btn('',()=>show(i),'logChoice')
    const label=el('span','')
    label.append(el('small','',i<step?'Archived':entry?'Current mission':'Act complete'),el('strong','',entry?.name||'The road ahead'))
    card.append(icon(entry?.treasure?'chest':entry?.foes?'sword':entry?.choice?'crown':'mail'),label)
    cards.push(card)
    left.prepend(card)
  }
  show(Math.min(step,list.length))
}
