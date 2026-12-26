import * as mates from './companions.js'
import {populateCamp,useCamp,tickCamp} from './build.js'
import {spaceColonies} from './space.js'
import {initScarcity,findRare} from './scarcity.js'
import * as adv from './adventure.js'
import {initBook,rank,train,label} from './professions.js'
import {workTick,advanceWorld,initRealms,domainInfo,tickWorld,refreshSite,eventKill,siteAction} from './realms.js'
import {updateNight} from './night.js'
import {gravityAt,walkingSpeed,dodgeTime,operate} from './orbit.js'
import {initMoney,earnMoney} from './currency.js'
import {initCrown} from './crown.js'
import {initUpgrades} from './upgrades.js'
import {populateEstate} from './homestead.js'
import {titles,props,landmarks,wards} from './districts.js'
import {service} from './services.js'
import {steer,advanceBolts} from './enemies.js'
import {worlds, relics, ending, intro} from './lore.js'
import {W,H,layout,areaName,generate,zoneKey,distance,monsters,resources,solid} from './world.js'
import {walkable,surfaceAt} from './art/terrain.js'
import {contract} from './contracts.js'
import {initGear,stats,dropGear} from './gear.js'
import {talk,roam} from './town.js'
import {trophies,impact,windUp} from './bosses.js'
import {initFishing,fish,cook,fishPrompt,fishingTick} from './fishing.js'
import {discover} from './wilds.js'
import {landscape,riverDepth,waterKind} from './art/continents.js'
import {puddleAt} from './art/environment.js'

export const skills={combat:'Combat',wood:'Woodcutting',ore:'Mining',fire:'Firemaking',craft:'Crafting',gather:'Herbalism'}
export const items={wood:'Heartwood',ore:'Star ore',crystal:'Aether',shroom:'Glowshroom',flower:'Sunleaf',potion:'Tonic',coin:'Crowns'}
export const weapons=['Courier blade','Ember sabre','Astral edge','Dawnbringer']
export const recipes=[
  {id:'potion',title:'Brew a tonic',desc:'Recover 36 HP. Use with 4.',cost:{shroom:2,flower:1},icon:'potion'},
  {id:'fire',title:'Light a campfire',desc:'Rest and set a new checkpoint.',cost:{wood:2},icon:'fire'},
  {id:'bow',title:'Comet bow',desc:'Fire stars from a distance. Endless arrows.',cost:{wood:4,ore:2},icon:'bow'},
  {id:'blade',title:'Temper blade',desc:'Increase melee damage. Three upgrades.',cost:{ore:3,crystal:1,wood:2},icon:'sword'},
  {id:'shield',title:'Starplate',desc:'Reduce incoming damage by 30%.',cost:{ore:5,crystal:2},icon:'shield'},
  {id:'warp',title:'Warp drive',desc:'Repair Moth with the Seed Sigil.',cost:{wood:3,ore:2,crystal:1},icon:'warp'},
  {id:'boots',title:'Wind boots',desc:'Move 24% faster.',cost:{wood:3,crystal:2,flower:2},icon:'boots'},
]
export function newGame(seed,continent=true){
  return {version:1,seed,continent,r:0,i:0,j:0,inside:'',x:0,y:-42,dir:0,hp:50,xp:0,level:1,minutes:480,
    bag:{coin:24,ore:0,crystal:2,shroom:3,potion:2,wood:0,flower:0},
    skill:Object.fromEntries(Object.keys(skills).map(k=>[k,0])),gear:{blade:0},slot:0,
    progress:worlds.map(()=>({})),relics:[],seen:{},changes:{},camps:{},respawn:null,
    ended:false,muted:false,steps:0,kills:0}
}
// Remap the story sites before moving a pilot out of an old island save.
// The landing and interiors keep their IDs. The outer wilderness is new.
export function expandWorld(old){
  if(old.continent)return old
  const s=JSON.parse(JSON.stringify(old))
  s.continent=true;s.chops={};s.changes={};s.camps={};s.seen={};s.respawn=null
  for(let r=0;r<worlds.length;r++){
    const prior=layout(s.seed,r),now=layout(s.seed,r,true)
    for(const k of ['harbor','village','city','cave','dungeon']){
      const prev=prior[k]||[0,0],next=now[k]||[0,0]
      const before=zoneKey(r,...prev),after=zoneKey(r,...next)
      for(const field of ['changes','camps','seen']){
        for(const [key,value] of Object.entries(old[field])){
          if(!key.startsWith(before))continue
          if(field==='changes'&&k!=='harbor'&&key[before.length]==='#')continue
          s[field][after+key.slice(before.length)]=value
        }
      }
    }
    if(s.progress[r].letter){
      const letter=generate(s.seed,r,...now.village,'',true).objects.find(o=>o.kind==='letter')
      s.changes[letter.id]=1
    }
  }
  Object.assign(s,{i:0,j:0,x:0,y:-42,inside:''})
  return s
}
export const maxHP=s=>45+s.level*5+3*Math.min(5,s.workshop?.lining||0)+15*(s.upgrades?.medbay||0)
export const nextXP=s=>55+s.level*25
export const skillLevel=n=>Math.min(99,1+Math.floor(Math.sqrt(n/24)))
const fieldSkills={wood:'woodcutting',ore:'mining',gather:'herbalism'}
const weaponSkills={sword:'swordsmanship',gun:'archery',staff:'magic'}
export const sameZone=(z,s)=>z.key===zoneKey(s.r,s.i,s.j,s.inside)

// A pre-river save, old checkpoint or waystone may now be underwater.
// Search outward within the same cell, keeping the player's world and
// progress intact. Prefer a bank with room to move around the landing.
function recoverBank(s,z){
  let shallows
  const tryPoint=(x,y)=>{
    if(x<=-W/2+3||y<=-H/2+3||x>=W/2-3||y>=H/2-3)return
    const depth=riverDepth(z,x,y)
    if(depth===2||z.objects.some(o=>!o.gone&&solid[o.kind]&&Math.hypot(o.x-x,o.y-y)<solid[o.kind]+5))return
    if(depth===1){shallows??={x,y};return}
    s.x=x;s.y=y
    return true
  }
  const x=Math.floor(s.x),y=Math.floor(s.y)
  for(let r=4;r<=W;r+=4){
    for(let d=-r;d<r;d+=4){
      if(tryPoint(x+d,y-r)||tryPoint(x+r,y+d)||tryPoint(x-d,y+r)||tryPoint(x-r,y-d))return
    }
    if(shallows&&r>=48)break
  }
  if(shallows)Object.assign(s,shallows)
}

// Use the nearest point of a swept step in the same elliptical space as
// tap navigation. A courier already inside a base can always back out.
function hitsBase(zone,fromX,fromY,x,y,sweep){
  const dx=x-fromX,dy=(y-fromY)*1.6,len=dx*dx+dy*dy
  for(const o of zone.objects){
    const r=solid[o.kind]
    if(o.gone||!r||o.exit)continue
    const u=fromX-o.x,v=(fromY-o.y+r*.3)*1.6
    if(Math.abs(u)>r+Math.abs(dx)||Math.abs(v)>r+Math.abs(dy))continue
    const t=sweep&&len?Math.max(0,Math.min(1,-(u*dx+v*dy)/len)):1
    if(t<=0)continue
    const a=u+t*dx,b=v+t*dy
    if(a*a+b*b<Math.min(r*r,u*u+v*v))return true
  }
  return false
}

export class Game{
  constructor(state,emit=()=>{}){
    initCrown(state);initMoney(state);initUpgrades(state)
    initGear(state)
    initFishing(state)
    initScarcity(state);initBook(state);mates.initCompanions(state);adv.initAdventure(state);initRealms(state)
    state.continent=state.continent===true
    state.waystones??={}
    state.chops??={}
    if(!['sword','gun','staff'].includes(state.style))state.style='sword'
    state.mastery=Object.fromEntries(['sword','staff','gun'].map(id=>[id,Math.min(1e6,Math.max(0,Number(state.mastery?.[id])||0))]))
    this.specialCD=0;this.blinkCD=0
    this.s=state;this.emit=emit;this.zones=new Map();this.fx=[];this.time=0
    state.fleet=Array.isArray(state.fleet)?[...new Set([0,...state.fleet.filter(i=>i===1||i===2)])]:[0]
    if(!state.fleet.includes(state.shipIndex))state.shipIndex=0
    this.cd=0;this.hurt=0;this.dash=0;this.dashCD=0;this.walking=false;this.face=[0,1]
    this.stride=9;this.foot=0;this.wet=0
    this.loadArea(false)
    if(state.hp<=0)this.fallen=.5
  }
  rank(id){return rank(this.s,id)}
  train(id,n){
    const s=this.s,before=rank(s,id),earned=train(s,id,n)
    if(!earned)return
    const level=rank(s,id)
    // Keep frequent combat hits quiet between milestones. Float gathering
    // progress above the loot label so rare drops keep their own message.
    if(level>before||['woodcutting','mining','herbalism','fishing'].includes(id)){
      const text=level>before?label(id)+' Lv. '+level:'+'+earned+' '+label(id)+' XP'
      // One kill can raise both weapon mastery and hunting. Give each
      // its own line, keeping at most two notices after a burst of gains.
      const active=this.fx.filter(f=>f.training)
      if(active.length>=2)this.fx.splice(this.fx.indexOf(active[0]),1)
      if(active.length)active.at(-1).y=Math.min(active.at(-1).y,s.y-63)
      this.fx.push({x:s.x,y:s.y-48,text,color:level>before?'#ffed94':'#8ce4ce',training:true,life:1,ttl:1})
    }
  }
  advanceWorld(){advanceWorld(this)}
  domain(){return {...domainInfo(this.s),colonies:spaceColonies(this.s)}}
  canRest(){
    return !this.fallen&&!this.victory&&!this.zone.objects.some(o=>!o.gone&&monsters.includes(o.kind)&&distance(o,this.s)<(o.boss?290:this.zone.type==='harbor'?56:98))
  }
  get gravity(){return gravityAt(this.s)}
  get w(){return worlds[this.s.r]}
  get p(){return this.s.progress[this.s.r]}
  get blessing(){return this.s.blessing?.until>this.s.minutes?this.s.blessing:null}
  get max(){return maxHP(this.s)}
  get zone(){return this.current}
  get player(){return this.s}
  get ground(){
    const z=this.zone
    return surfaceAt(this.s.x,this.s.y,z.seed,z.r,z.inside,z.type==='harbor',z)
  }
  get goals(){return layout(this.s.seed,this.s.r,this.s.continent)}
  at(i,j,inside=''){
    const s=this.s,key=zoneKey(s.r,i,j,inside)
    if(!this.zones.has(key)){
      const z=generate(s.seed,s.r,i,j,inside,s.continent,landscape)
      for(const o of z.objects){
        if(o.kind==='tree'||o.kind==='ore'){
          o.hardness=o.kind==='ore'?3:4+((o.x^o.y^o.v^z.seed)&1)
          o.cuts=Math.max(0,Math.min(o.hardness-1,Number(s.chops[o.id])||0))
        }
        if(o.kind==='letter'&&this.p.letter)o.gone=true
        if(!s.changes[o.id])continue
        if(o.kind==='chest')o.v=1
        else if(o.kind==='tree')o.kind='stump'
        else o.gone=true
      }
      if(s.camps[key])z.objects.push({...s.camps[key],kind:'fire',placed:true,id:key+'@camp'})
      populateEstate(s,z)
      refreshSite(this,z)
      populateCamp(s,z)
      this.zones.set(key,z)
    }
    return this.zones.get(key)
  }
  loadArea(announce=true){
    const s=this.s
    this.current=this.at(s.i,s.j,s.inside)
    if(!mates.flying(this)&&riverDepth(this.current,s.x,s.y)===2)recoverBank(s,this.current)
    const fresh=!s.seen[this.zone.key]
    s.seen[this.zone.key]=true
    if(s.continent&&!s.inside&&!s.i&&!s.j)s.waystones[this.zone.key]={i:0,j:0,r:s.r,x:0,y:-42,name:this.w.name}
    if(!s.inside&&this.isPinnedHere()&&(!s.pin.dispatch||!this.zone.objects.some(o=>o.story)))s.pin=null
    this.fx=[];this.hurt=1.2;this.flashUntil=0;this.swing=null;this.dash=0;this.wet=0
    for(const enemy of this.zone.objects)if(enemy.boss||enemy.champion){enemy.nextWave=null;enemy.warning=null}
    for(const [k,z] of this.zones)if(z.r!==s.r||Math.abs(s.i-z.i)>2||Math.abs(s.j-z.j)>2)this.zones.delete(k)
    if(announce){
      if(fresh)this.xp(10)
      if(!s.continent||s.inside||this.zone.type!==this.zone.biome||this.lastBiome!==this.zone.biome)this.emit('arrive',areaName(this.zone))
      this.emit('save')
    }
  }
  jump(i,j,x=0,y=0,inside='',r=this.s.r){
    this.lastBiome=this.zone.biome
    Object.assign(this.s,{r,i,j,x,y,inside})
    this.loadArea()
  }
  isPinnedHere(){
    const {pin,r,i,j}=this.s
    return pin?.r===r&&pin.i===i&&pin.j===j
  }
  travel(stone){
    const s=this.s
    if(!stone||s.inside||stone.r!==s.r||s.waystones[zoneKey(s.r,stone.i,stone.j)]!==stone)return
    if(this.zone.objects.some(o=>!o.gone&&monsters.includes(o.kind)&&distance(s,o)<76)){
      this.emit('toast','Leave combat before travelling');return
    }
    this.sound('warp');this.jump(stone.i,stone.j,stone.x,stone.y)
  }
  goal(){
    const s=this.s,p=this.p,g=this.goals
    if(s.ended)return ['Explore the star sea',null]
    if(!p.letter)return ['Find Nell’s letter',g.village,'letter']
    if(!p.cave)return ['Solve the cave riddle',g.cave,'cave']
    if(!p.dungeon)return ['Open the dungeon seal',g.dungeon,'dungeon']
    if(!p.boss)return ['Defeat '+this.w.boss,g.dungeon,'guardian']
    if(!s.gear.warp)return ['Craft a warp drive',[0,0],'ship']
    return [s.r===3?'Ring Moth’s bell':'Warp to '+worlds[s.r+1].name,[0,0],'ship']
  }
  target(){
    const s=this.s,[,pos,kind]=this.goal()
    if(this.zone.cabin||this.zone.moon)return null
    if(this.zone.shop)return this.zone.objects.find(o=>o.exit)
    if(this.zone.depth)return this.zone.objects.find(o=>o.deeper||o.vault&&!o.v)
    if(s.pin?.r===s.r&&!s.inside&&!this.isPinnedHere())return {x:(s.pin.i-s.i)*W,y:(s.pin.j-s.j)*H,pin:true}
    if(!s.inside&&s.pin?.dispatch&&this.isPinnedHere()){
      const marker=this.zone.objects.find(o=>o.story&&!o.gone)
      if(marker)return {...marker,pin:true}
    }
    if(!pos)return null
    if(s.inside)return this.zone.objects.find(o=>!o.gone&&(s.inside===kind?o.kind==='shrine':kind==='guardian'&&s.inside==='dungeon'?o.boss:o.exit))
    const [i,j]=pos
    if(s.i===i&&s.j===j)return this.zone.objects.find(o=>o.kind===(kind==='guardian'?'dungeon':kind)&&!o.gone)
    if(s.continent)return {x:(i-s.i)*W,y:(j-s.j)*H}
    return s.i===i?{x:0,y:Math.sign(j-s.j)*H/2}:{x:Math.sign(i-s.i)*W/2,y:0}
  }
  xp(n,skill){
    const s=this.s
    if(fieldSkills[skill])this.train(fieldSkills[skill],n)
    else if(skill)s.skill[skill]+=n
    s.xp+=n
    while(s.xp>=nextXP(s)){
      s.xp-=nextXP(s);s.level++;s.hp=this.max
      this.emit('toast','Level '+s.level+'  ·  Health restored');this.sound('level')
    }
  }
  sound(name){this.emit('sound',name)}
  gain(id,n){this.s.bag[id]+=n}
  heal(n){
    this.s.hp=Math.min(this.max,this.s.hp+n)
    this.pop(this.s,'+'+n,'#91ffbf');this.sound('heal')
  }
  pop(o,text,color='#ffed94'){
    this.fx.push({x:o.x,y:o.y-22,text,color,life:.8,ttl:.8})
  }
  mark(o){this.s.changes[o.id]=1}
  strike(x,y,bow=false,enemy=false){
    this.fx.push({x,y,bow,enemy,life:.19,ttl:.19,fromX:this.s.x,fromY:this.s.y})
  }
  get nearby(){
    const s=this.s
    return this.zone.objects.filter(o=>!o.gone&&!monsters.includes(o.kind)&&(!props.includes(o.kind)||o.caravan)&&!['stump','rock','peak'].includes(o.kind)&&
      (!o.doorway||s.y>=o.y-10)&&distance(s,o)<(o.doorway?45:(solid[o.kind]||6)+29))
      .sort((a,b)=>(distance(s,a)-(solid[a.kind]||6)*.6)-(distance(s,b)-(solid[b.kind]||6)*.6))[0]
  }
  get action(){
    const o=this.nearby
    if(!o&&mates.companionPrompt(this))return mates.companionPrompt(this)
    if(!o||this.ground==='water'&&resources.includes(o.kind)){
      const cast=fishPrompt(this)
      if(cast)return cast
    }
    if(!o)return ''
    if(o.prompt)return o.prompt
    if(o.kind==='ore')return 'Mine  ·  '+o.cuts+' / 3'
    if(o.kind==='tree')return 'Chop  ·  '+o.cuts+' / '+o.hardness
    if(o.doorway)return 'Enter '+titles[o.kind]
    if(o.exhibit)return 'Look closer'
    if(landmarks.includes(o.kind))return titles[o.kind]
    if(o.service)return 'Talk'
    if(o.encounter)return 'Investigate'
    if(o.waystone)return this.s.waystones[this.zone.key]?'Waystone map':'Light waystone'
    if(o.kind==='ship')return 'Board ship'
    if(o.exit)return this.zone.depth>1?'Climb up':'Leave'
    if(o.deeper)return 'Descend'
    if(o.expedition)return 'Enter the depths'
    return ({ship:'Board Moth',tree:'Chop wood',bush:'Gather',rock:'',ore:'Mine ore',shroom:'Pick shrooms',flower:'Pick sunleaf',chest:o.v?'Inspect':'Open chest',sign:'Read sign',angel:'Talk',villager:o.merchant?'Trade':'Talk',market:'Trade',house:'Visit',tower:'Visit',dungeon:'Enter vault',cave:'Enter cave',letter:'Read letter',shrine:'Examine seal',fire:'Rest',log:'Take wood',cactus:'Gather'})[o.kind]||'Inspect'
  }
  gesture(tool,target,ttl,special=false){
    const s=this.s,x=(target?.x??s.x)-s.x,y=(target?.y??s.y)-s.y
    const d=Math.hypot(x,y)
    // Chain poses only. Combat still resolves immediately, on its usual cooldown.
    const prev=this.swing
    const combo=!special&&prev?.tool===tool&&!prev.special&&this.time-prev.start<prev.ttl+.42?(prev.combo+1)%3:0
    const dir=!d?s.dir:Math.abs(y)>Math.abs(x)*1.6?y>0?0:2:x<0?3:1
    this.swing={tool,start:this.time,ttl,dir,combo,special,dx:d?x/d:this.face[0],dy:d?y/d:this.face[1]}
  }
  gather(o){
    const type=o.kind, s=this.s
    if(o.gone||!resources.includes(type))return
    if(o.story)return
    if(type==='tree'||type==='ore'){
      if(this.cd>0)return
      this.cd=.39
      this.gesture(type==='tree'?'axe':'pick',o,.36)
      const side=s.x<o.x?1:-1
      o.shake=this.time+.23
      this.fx.push({x:o.x,y:o.y-7,chips:true,side,life:.36,ttl:.36})
      s.chops[o.id]=++o.cuts
      if(o.cuts<o.hardness){
        this.sound(type==='tree'?'chop':'mine');this.emit('save');return
      }
      delete s.chops[o.id]
      if(type==='tree')this.fx.push({x:o.x,y:o.y,fall:true,v:o.v,side,life:.83,ttl:.83})
      if(type==='tree')this.sound('timber')
    }
    if(!['tree','ore'].includes(type)){
      this.gesture('gather',o,.23)
      this.fx.push({x:o.x,y:o.y-5,nova:12,color:'#adffc8',life:.32,ttl:.32})
    }
    const id=({tree:'wood',log:'wood',ore:'ore',shroom:'shroom',bush:'flower',cactus:'flower',flower:'flower'})[type]
    const skill=id==='wood'?'wood':id==='ore'?'ore':'gather'
    const amount=(type==='tree'?3:type==='ore'?2:1)+Math.min(3,Math.floor((skillLevel(s.skill[skill])-1)/5))+Math.min(3,stats(s)[id]||0)
    const mineral=type==='ore'||type==='tree'
    if(mineral)s.drops.harvest++
    const aether=type==='ore'&&((o.x^o.y^this.zone.seed)&3)===0
    this.gain(id,amount)
    if(aether)this.gain('crystal',1)
    this.mark(o)
    if(type==='tree')o.kind='stump'
    else o.gone=true
    this.pop(o,'+'+amount+' '+items[id]+(aether?'  +1 Aether':'')+' '+(mineral&&s.drops.harvest%4===0?earnMoney(this,type):''));this.xp(8,skill)
    this.sound(skill==='wood'?'chop':skill==='ore'?'mine':'loot')
    this.strike(o.x,o.y)
    const drop=[findRare(this,type),dropGear(s,type)].filter(Boolean).join(" · ")
    if(drop)this.emit('toast',drop)
    this.emit('save')
  }
  dialog(title,body,buttons){this.emit('dialog',{title,body,buttons})}
  use(preferred){
    const s=this.s,p=this.p,w=this.w,o=preferred||this.nearby
    if(preferred&&(o.gone||!this.zone.objects.includes(o)||distance(s,o)>(o.doorway?45:(solid[o.kind]||6)+29)||o.doorway&&s.y<o.y-10))return
    if(!o&&mates.companionPrompt(this))return mates.meetCompanion(this)
    if(!preferred&&(!o||this.ground==='water'&&resources.includes(o.kind))&&fishPrompt(this))return fish(this)
    if(o?.camp&&o.kind!=='fire')return useCamp(this,o)
    if(o?.caravan)return this.emit('panel','trade')
    if(!o){this.emit('toast','Move closer to an object');return}
    const k=o.kind
    if(o.story||o.relief)return siteAction(this,o)
    if(o.role||o.station)return operate(this,o)
    if(o.doorway){
      s.threshold={x:o.x,y:o.y+21,r:s.r,i:s.i,j:s.j}
      this.sound('door')
      this.jump(s.i,s.j,0,50,'room-'+k)
      return
    }
    if(this.zone.shop&&o.exit){this.leaveRoom();return}
    if(o.exhibit){
      const book={
        bakery:['The recipe for moon buns has one instruction circled three times. Wait for the second rise.','A tiny loaf sits on a blue saucer. Its label reads “For the postwoman.”'],
        forge:['Someone has been hammering a star into a compass needle. The tip follows you around the room.','A row of blunt practice swords. One has a yellow thread knotted around its grip.'],
        library:['Behind an atlas of lost towns you find a pencilled note. “We remember Lowbell.”','Each book on the shelf bears a different return address and the same brass seal.'],
        chapel:['Every flame bends a little towards the bells.','Thirty-one tiny houses rest on the altar. There is a light in each window.'],
        inn:['A guest book. Two signatures jump out. Nell, and below it, a cat’s paw print.','A hearthstone gives two soft knocks as the fire warms it.'],
        guild:['A posting asks for pilots to chart the valleys beyond the last village.','Three blunt blades hang beside the first courier’s scarf.'],
        house:['Someone has been mending a long yellow scarf.','An old kettle whistles a little flat. You stop to listen.'],
        tower:['In the margin of the chart a second route has been drawn in gold.','The little clockwork planets go round and round, driven by a single bell.']
      }
      this.dialog(titles[o.exhibit],book[o.exhibit][o.v]);return
    }
    if(o.service||landmarks.includes(k)){service(this,o.service||k);return}
    if(o.encounter){
      discover(this,o.memorial?this.zone.objects.find(v=>v.encounter&&!v.memorial):o)
      return
    }
    if(o.waystone){
      if(!s.waystones[this.zone.key]){
        s.waystones[this.zone.key]={i:s.i,j:s.j,r:s.r,x:o.x,y:o.y+14,name:areaName(this.zone)}
        this.xp(28);this.sound('warp')
        this.emit('toast','Waystone lit  ·  Travel here from the map')
        this.fx.push({x:o.x,y:o.y-9,nova:55,color:'#bfefff',life:.65,ttl:.65})
        this.emit('save')
      }else this.emit('panel','map')
      return
    }
    if(o.deeper||o.vault){
      const foes=this.zone.objects.filter(e=>!e.gone&&monsters.includes(e.kind))
      if(foes.length)return this.emit('toast',foes.length+' enemies guard the seal')
    }
    if(o.expedition){
      this.dialog('The buried roads','Five floors lie below. Defeat every monster on a floor to open the next one. A sentinel watches over a cache at the bottom.',[
        ['Descend',()=>this.jump(s.i,s.j,0,85,'deep1')],['Stay here',()=>{}]
      ])
    }else if(o.deeper)this.jump(s.i,s.j,0,85,'deep'+(this.zone.depth+1))
    else if(resources.includes(k))this.gather(o)
    else if(k==='chest'){
      if(o.v)return this.emit('toast','This chest is empty')
      const scanner=s.upgrades.scanner,local=earnMoney(this,o.vault?'vault':'chest')
      o.v=1;this.mark(o);this.gain('coin',7+3*scanner);this.gain('potion',1);this.gain('crystal',1+scanner)
      this.sound('level');this.xp(12)
      let msg=(7+3*scanner)+' crowns  ·  1 tonic  ·  '+(1+scanner)+' aether\n'+local+'\n'+dropGear(s,'chest')
      const treasure={scanner,local,gear:[s.armory.owned[0].id],vault:o.vault}
      if(o.vault){
        this.gain('coin',60);treasure.rare=findRare(this,'vault');this.xp(135,'combat')
        msg+='\nVault cleared  ·  60 bonus crowns\n'+dropGear(s,'guardian')
        treasure.gear.push(s.armory.owned[0].id)
        this.p.vaults=(this.p.vaults||0)+1
      }
      if(o.relic!=null&&!s.relics.includes(o.relic)){
        s.relics.push(o.relic)
        treasure.relic=relics[o.relic]
        msg+='\n\n'+relics[o.relic].name+'\n'+relics[o.relic].description
      }
      this.emit('dialog',{title:'Treasure found',body:msg,treasure})
    }else if(k==='fire'){
      this.s.respawn={i:s.i,j:s.j,r:s.r,x:o.x,y:o.y+6,inside:s.inside}
      s.hp=this.max;s.minutes+=120;this.hurt=3;adv.rest(this)
      this.emit('toast','Rested  ·  Camp checkpoint saved');this.sound('heal')
      if(s.fishing.held.some(n=>n>0))this.dialog('By the fire','You feel rested. Your checkpoint is set.',[['Cook a meal',()=>cook(this)],['Continue',()=>{}]])
    }else if(k==='letter'){
      this.mark(o);o.gone=true;p.letter=true;this.xp(15);this.sound('level')
      this.dialog(w.letter.title,w.letter.body+'\n\n— '+w.letter.from)
    }else if(k==='ship')return this.board()
    else if(k==='sign')this.emit('panel','map')
    else if(o.merchant||k==='market')this.emit('panel','trade')
    else if(k==='angel')this.dialog('Keeper of the gate',w.angel)
    else if(o.smith)this.emit('panel','craft')
    else if(o.resident)talk(this,o)
    else if(k==='villager'&&this.zone.type==='village')contract(this)
    else if(['house','villager','tower'].includes(k))this.dialog(k==='tower'?w.town+' archive':'Local voices',k==='tower'?intro:w.villager)
    else if(o.exit&&this.zone.depth>1)this.jump(s.i,s.j,0,-43,'deep'+(this.zone.depth-1))
    else if(o.exit)this.jump(s.i,s.j,0,-12)
    else if(k==='cave'||k==='dungeon')this.jump(s.i,s.j,0,85,k)
    else if(k==='shrine'){
      if(!p.letter)this.dialog('A letter-shaped lock','The inscription bears Nell’s handwriting. Find her letter in '+w.village+' to awaken this seal.')
      else if(p[s.inside])this.dialog('An open seal',p.boss?'The guardian is free.':p.dungeon?'The guardian stirs in the vault.':'The second seal waits in the dungeon.')
      else if(s.inside==='dungeon'&&!p.cave)this.dialog('A silent seal','Find the shrine in Echo Cavern first.')
      else this.puzzle()
    }
    this.emit('save')
  }
  board(){
    const s=this.s,ship=this.nearby
    if(s.inside)return this.emit('toast','Board from outside')
    if(ship?.kind!=='ship'||ship.encounter){
      if(!s.upgrades.core)return this.emit('toast','Board beside your ship')
      if(this.zone.objects.some(o=>!o.gone&&monsters.includes(o.kind)&&distance(s,o)<90))
        return this.emit('toast','Leave combat before boarding')
    }
    s.berth={i:s.i,j:s.j,r:s.r,x:s.x,y:s.y,inside:''}
    this.sound('door')
    this.jump(s.i,s.j,0,25,'cabin')
  }
  leaveRoom(){
    const s=this.s,p=s.threshold
    this.sound('door')
    if(this.zone.moon)return this.jump(s.i,s.j,189,63)
    if(this.zone.cabin){
      const b=s.berth
      return b?.r===s.r&&b.i===s.i&&b.j===s.j?this.jump(b.i,b.j,b.x,b.y):this.jump(0,0,0,-42)
    }
    if(this.zone.shop&&p&&s.i===p.i&&s.j===p.j&&s.r===p.r)this.jump(s.i,s.j,p.x,p.y)
    else this.jump(s.i,s.j,0,-12)
  }
  puzzle(hint=false){
    const type=this.s.inside, q=this.w[type]
    this.dialog(type==='cave'?'The first seal':'The second seal',q.prompt+(hint?'\n\n'+q.hint:''),q.options.map((name,i)=>[name,()=>{
      if(i!==q.answer){this.sound('hurt');this.puzzle(true);return}
      this.p[type]=true;this.xp(25);this.sound('level')
      this.dialog('Seal released',type==='cave'?'The light travels to the dungeon. Leave through the southern arch.':'The guardian is awake. Defeat it to recover the '+this.w.sigil+'.\n\n'+trophies[this.s.r].attack+'  ·  '+trophies[this.s.r].cue)
      this.emit('save')
    }]))
  }

  craft(id){
    const s=this.s, recipe=recipes.find(a=>a.id===id)
    const issue=this.blocked(recipe)
    if(issue)return this.emit('toast',issue)
    for(const [k,n] of Object.entries(recipe.cost))this.gain(k,-n)
    if(id==='fire'){
      const camp={x:s.x,y:Math.max(-220,s.y-3),litAt:s.minutes}
      s.camps[this.zone.key]=camp
      this.zone.objects=this.zone.objects.filter(o=>!o.placed)
      this.zone.objects.push({...camp,kind:'fire',placed:true,id:this.zone.key+'@camp'})
      s.respawn={i:s.i,j:s.j,r:s.r,x:s.x,y:s.y,inside:s.inside}
      s.hp=this.max
      updateNight(this,0)
    }else if(id==='potion')this.gain(id,1)
    else s.gear[id]=(s.gear[id]||0)+1
    if(id!=='fire')this.train(id==='potion'?'alchemy':id==='warp'?'engineering':'smithing',15)
    this.xp(15,id==='fire'?'fire':'craft');this.sound('mine')
    this.emit('toast',id==='fire'?'Camp lit  ·  Checkpoint saved':id==='blade'?weapons[s.gear.blade]+' equipped':recipe.title+'  ·  Complete')
    this.emit('save')
  }
  blocked({cost,id}){
    const s=this.s
    if(id==='fire'&&(this.zone.shop||this.zone.cabin))return 'Make camp outdoors'
    if(id==='fire'&&this.zone.continent&&!s.inside&&
       (['water','wood'].includes(this.ground)||['water','wood'].includes(landscape(this.zone,s.x,s.y-3))))return 'Find dry land for a fire'
    if(id==='warp'&&!s.progress[0].boss)return 'Requires the Seed Sigil'
    if(id==='blade'&&s.gear.blade>=3)return 'Fully upgraded'
    if(s.gear[id]&&id!=='blade')return 'Equipped'
    if(Object.entries(cost).some(([k,n])=>n>s.bag[k]))return 'Missing materials'
    return ''
  }
  hot(slot,activate=false){
    const s=this.s
    if(slot<=2){s.slot=slot;if(activate)this.attack();return}
    if(slot===5){this.craft('fire');return}
    if(slot===6){
      if(!s.gear.bow)return this.emit('panel','craft')
      s.slot=slot;return
    }
    const id=slot===3?'potion':'shroom'
    if(s.hp>=this.max&&(id!=='shroom'||!s.adventure.hunger))return this.emit('toast','Health is full')
    if(!s.bag[id])return this.emit('toast','No '+items[id]+' left')
    if(id==='shroom')adv.nourish(this,20)
    this.gain(id,-1);this.heal(Math.min(this.max-s.hp,id==='potion'?36:14));this.emit('save')
  }
  attack(preferred){
    if(this.cd>0)return
    const s=this.s, bow=s.slot===6,style=s.slot===0?s.style:'sword'
    const range=bow?122:style==='gun'?139:style==='staff'?109:39
    const near=this.zone.objects.filter(o=>!o.gone&&distance(o,s)<range+(o.boss?10:0)).sort((a,b)=>distance(s,a)-distance(s,b))
    const tool=near.find(o=>!o.story&&(s.slot===1?['tree','log'].includes(o.kind):s.slot===2&&o.kind==='ore'))
    if(!preferred&&tool){this.gather(tool);this.cd=Math.max(.31,this.cd);return}
    this.cd=bow?.55:style==='gun'?.24:style==='staff'?.63:.31
    const enemy=preferred&&near.includes(preferred)&&monsters.includes(preferred.kind)?preferred:adv.target(this,near)
    if(enemy&&!adv.spend(this,bow?'bow':style))return
    this.gesture(bow?'bow':s.slot===1?'axe':s.slot===2?'pick':style,enemy,this.cd*.92)
    const [dx,dy]=this.face
    this.strike(enemy?.x??s.x+dx*range*.72,enemy?.y??s.y+dy*range*.72,bow||style!=='sword'&&style)
    this.sound(bow?'bow':style==='sword'?'swipe':style)
    if(!enemy)return
    this.hit(enemy,this.damage(style,bow),style)
    if(style==='staff'){
      const extra=near.find(o=>o!==enemy&&monsters.includes(o.kind)&&distance(o,enemy)<55)
      if(extra){
        this.strike(extra.x,extra.y,'staff')
        this.hit(extra,Math.ceil(this.damage(style)/2),style)
      }
    }
  }
  damage(style,bow=false){
    const s=this.s,b=stats(s),bonus=skillLevel(s.mastery[bow?'gun':style])-1,boost=(this.blessing?.attack||0)+Math.min(s.workshop.rune,4)
    if(bow)return boost+9+s.level*2+b.gun+bonus
    if(style==='gun')return boost+5+s.level+bonus+Math.ceil(b.gun*.65)
    if(style==='staff')return boost+13+2*s.level+bonus*2+b.magic
    return boost+Math.round((9+s.gear.blade*7+s.level*2+b.attack+bonus)*(s.slot===1||s.slot===2?.55:1))
  }
  changeStyle(){
    const styles=['sword','gun','staff']
    this.s.style=styles[(styles.indexOf(this.s.style)+1)%3]
    this.s.slot=0
    this.emit('toast',({sword:'Blade  ·  Whirlwind',gun:'Pulse pistol  ·  Barrage',staff:'Arc staff  ·  Starfall'})[this.s.style])
    this.sound('ui');this.emit('save')
  }
  special(){
    if(this.specialCD>0)return
    const s=this.s,style=s.style
    s.slot=0
    const radius={sword:69,gun:158,staff:125}[style]
    const targets=this.zone.objects.filter(o=>monsters.includes(o.kind)&&!o.gone&&distance(s,o)<radius).sort((a,b)=>distance(a,s)-distance(b,s))
    if(!targets.length)return this.emit('toast','No foes in range')
    if(!adv.spend(this,style,true))return
    this.specialCD=s.upgrades.core>=3?2.5:5;this.cd=.4
    this.gesture(style,targets[0],.4,true)
    const color={sword:'#ffe078',gun:'#ff845e',staff:'#83f8ff'}[style]
    this.fx.push({x:s.x,y:s.y-8,nova:radius,color,life:.5,ttl:.5})
    for(const enemy of targets.slice(0,style==='gun'?4:12)){
      this.strike(enemy.x,enemy.y,style!=='sword'&&style)
      if(style==='staff')enemy.stunned=1.6
      this.hit(enemy,Math.round(this.damage(style)*(style==='gun'?5:2.5)),style)
    }
    this.sound(style==='sword'?'mine':style)
  }
  blink(){
    if(this.blinkCD>0)return
    const s=this.s,[dx,dy]=this.face,z=this.zone
    for(let i=72+s.upgrades.engine*12;i>12;i-=3){
      const x=s.x+dx*i,y=s.y+dy*i
      if(!walkable(x,y,z.seed,z.inside,z)||z.objects.some(o=>!o.gone&&distance({x,y},o)<(solid[o.kind]||0)))continue
      for(const point of [s,{x,y}])this.fx.push({x:point.x,y:point.y-8,nova:24,color:'#c287ff',life:.38,ttl:.38})
      s.x=x;s.y=y;this.hurt=.5;this.blinkCD=s.progress[2].boss?2:4;this.sound('warp');return
    }
    this.emit('toast','No safe landing ahead')
  }
  hit(enemy,damage,style){
    if(enemy.gone)return
    const s=this.s
    if(enemy.boss&&!this.p.dungeon)return this.emit('toast','Two seals protect this guardian')
    this.train(s.slot===6?'archery':weaponSkills[style],2)
    if(s.progress[1].boss){
      damage+=3
      this.fx.push({x:enemy.x,y:enemy.y-8,nova:13,color:'#ff8245',ttl:.3,life:.3})
    }
    const tools=s.workshop
    if(tools.focus){damage+=4;tools.focus--}
    if((style==='gun'||s.slot===6)&&tools.quiver){
      if(!s.arrows)s.arrows=10
      damage+=5
      if(--s.arrows<=0)tools.quiver--
    }
    damage=adv.outgoing(this,enemy,damage,style)
    enemy.hp-=damage;enemy.hit=.16;enemy.alert=this.time+3.4
    this.pop(enemy,'−'+damage,'#fffada')
    if(enemy.hp>0)return
    if(enemy.incident)eventKill(this,enemy)
    else if(!enemy.nightborn)this.mark(enemy)
    this.train('hunting',10)
    enemy.gone=true;s.kills++
    const ttl=enemy.kind==='guardian'?.82:.55
    this.fx.push({defeat:enemy.kind,x:enemy.x,y:enemy.y,v:enemy.v,dir:enemy.facing||0,life:ttl,ttl})
    this.sound('defeat')
    if(enemy.warning)enemy.warning.life=0
    if(s.progress[0].boss&&s.hp<this.max)this.heal(Math.min(4,this.max-s.hp))
    this.xp(enemy.boss?100:18,'combat')
    this.gain('coin',enemy.boss?35:2);this.sound('loot')
    const gain=enemy.boss?earnMoney(this,'guardian'):s.kills%4===0?earnMoney(this,'monster'):''
    if(gain)this.pop({...enemy,y:enemy.y-14},gain,'#aaf4dc')
    const rare=findRare(this,enemy.boss?'guardian':enemy.nightborn?'night':'')
    if(rare)this.pop({...enemy,y:enemy.y-28},rare,'#fff291')
    const drop=dropGear(s,enemy.boss?'guardian':'monster')
    if(enemy.boss){
      this.p.boss=true;this.gain('crystal',3);s.hp=this.max
      this.sound('level')
      const trophy=trophies[s.r]
      this.victory={time:.84,title:this.w.sigil,body:this.w.victory+'\n\n'+trophy.name+' acquired  ·  '+trophy.power+'\n\n'+drop}
      this.emit('freeze')
    }else if(s.kills%7===0){this.gain('potion',1);this.emit('toast','Loot  ·  2 crowns and a tonic')}
    else if(drop)this.emit('toast',drop)
    this.emit('save')
  }
  dodge(){
    if(this.dashCD>0)return
    if(!adv.spend(this,'dodge'))return
    this.dash=dodgeTime(this.gravity);this.dashCD=1.1;this.hurt=Math.max(.35,this.dash,this.hurt);this.sound('bow')
  }
  move(x,y,sweep=false){
    const s=this.s,z=this.zone
    if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>W||Math.abs(y)>H)return
    const flying=mates.flying(this)
    if(z.continent&&!z.inside&&!flying){
      // Sample fast dodges between their endpoints as well. A narrow
      // stretch of deep current must not disappear at a low frame rate.
      const n=Math.ceil(Math.max(Math.abs(x-s.x),Math.abs(y-s.y))/3)
      for(let k=1;k<n;k++)if(riverDepth(z,s.x+(x-s.x)*k/n,s.y+(y-s.y)*k/n)===2){
        this.blockedByWater=this.time+1.4
        return
      }
    }
    if(!z.inside&&(x>=W/2||x< -W/2||y>=H/2||y< -H/2)){
      const dx=x>=W/2?1:x< -W/2?-1:0,dy=y>=H/2?1:y< -H/2?-1:0
      if(!s.continent){this.jump(s.i+dx,s.j+dy,x-W*dx,y-H*dy);return}
      const next=this.at(s.i+dx,s.j+dy),fx=this.fx,hurt=this.hurt,wet=this.wet
      if(!flying&&riverDepth(next,x-W*dx,y-H*dy)===2){
        this.blockedByWater=this.time+1.4
        return
      }
      if(!flying&&hitsBase(next,s.x-W*dx,s.y-H*dy,x-W*dx,y-H*dy,sweep))return
      // Continuous travel should not reset a chase or grant invulnerability.
      // Transfer the live actors, retaining their original loot IDs.
      const safe=next.estateName||wards.includes(next.type)||next.type==='harbor'
      if(!safe){
        const chase=z.objects.filter(o=>!o.gone&&monsters.includes(o.kind)&&o.alert>this.time&&distance(o,s)<74)
        for(const e of chase){
          z.objects.splice(z.objects.indexOf(e),1)
          next.objects=next.objects.filter(o=>o.id!==e.id)
          e.x-=W*dx;e.y-=H*dy
          e.homeX=Math.min(W/2-24,Math.max(24-W/2,e.x))
          e.homeY=Math.min(H/2-24,Math.max(24-H/2,e.y))
          e.state=e.pose='';e.ready=this.time+.32
          next.objects.push(e)
        }
      }
      this.jump(s.i+dx,s.j+dy,x-W*dx,y-H*dy)
      this.wet=wet;this.hurt=hurt
      this.fx=fx.filter(o=>!safe||!o.bolt)
      for(const o of this.fx){
        o.x-=dx*W;o.y-=dy*H
        if(o.fromX!=null){o.fromX-=dx*W;o.fromY-=dy*H}
      }
      return
    }
    if(!(flying&&z.continent)&&!walkable(Math.floor(x),Math.floor(y),z.seed,z.inside,z)){
      if(z.continent&&!z.inside)this.blockedByWater=this.time+1.4
      return
    }
    if(!flying&&hitsBase(z,s.x,s.y,x,y,sweep))return
    s.x=x;s.y=y
  }
  tick(dt,x=0,y=0,attack=false){
    const s=this.s,z=this.zone
    this.time+=dt;s.minutes+=dt*2
    for(const k of ['cd','hurt','dash','dashCD','blinkCD','specialCD'])this[k]=Math.max(0,this[k]-dt)
    this.fx=this.fx.filter(o=>(o.life-=dt)>0)
    if(this.victory){
      this.victory.time-=dt
      if(this.victory.time<=0){
        const {title,body}=this.victory
        this.victory=null;this.dialog(title,body)
      }
      return
    }
    if(this.fallen){
      this.fallen-=dt
      if(this.fallen<=0){
        this.fallen=0
        const camp=s.respawn?.r===s.r?s.respawn:{i:0,j:0,x:0,y:-42,inside:''}
        s.hp=this.max;adv.rest(this)
        this.jump(camp.i,camp.j,camp.x,camp.y,camp.inside)
        this.hurt=4
        this.dialog('Back by the fire','Moth’s bell calls you back to safety. Your belongings are intact. Try a stronger weapon, or dodge with Shift.')
        this.emit('save')
      }
      return
    }
    tickWorld(this)
    workTick(s,dt)
    fishingTick(this,dt)
    mates.tickCompanions(this,dt)
    if(adv.tickAdventure(this,dt))return
    const length=Math.hypot(x,y)
    this.walking=length>0||this.dash>0
    if(length>0){
      this.face=[x/length,y/length]
      s.dir=Math.abs(x)>Math.abs(y)?(x>0?1:3):(y>0?0:2)
    }
    if(this.walking){
      const beforeX=s.x,beforeY=s.y
      const step=dt*mates.rideSpeed(this)*adv.pace(this)*(this.blessing?.speed||1)*(this.dash>0?225:walkingSpeed(this.gravity)*(s.gear.boots?95/77:1)*(this.ground==='water'?.72:1))
      this.move(s.x+this.face[0]*step,s.y,true)
      this.move(s.x,s.y+this.face[1]*step,true)
      if(z!==this.zone)return
      const traveled=Math.hypot(s.x-beforeX,s.y-beforeY)
      this.walking=traveled>0
      if(this.walking){
        this.lastStep=this.time
        this.running=traveled>dt*88
      }
      this.stride+=traveled;s.steps+=traveled
      if(this.stride>=16){
        this.stride-=16
        this.foot=1-this.foot
        const surface=this.ground,side=this.foot?2:-2
        const x=s.x+this.face[1]*side,y=s.y-this.face[0]*side-1
        // Keep the material for movement and gathering. Rain only changes
        // the sound and footprint where a boot touches a painted puddle.
        const water=surface==='water'?waterKind(z,s.x,s.y)||'lake':
          surface!=='wood'&&puddleAt(z,x,y,this)?'puddle':''
        if(surface==='water')this.wet=5
        else if(water==='puddle')this.wet=Math.max(3,this.wet-1)
        else this.wet=Math.max(0,this.wet-1)
        this.emit('step',{surface,water,foot:this.foot,speed:Math.min(1.6,traveled/(dt*77))})
        const ttl=water==='puddle'?.3:surface==='water'?.55:this.wet||['sand','ash','snow'].includes(surface)?2.4:.38
        this.fx.push({x,y,surface,water,wet:this.wet,life:ttl,ttl})
      }
    }
    updateNight(this,dt)
    tickCamp(this)
    if(attack)this.attack()
    if(this.victory)return
    if(advanceBolts(this,dt)&&this.takeHit(8,'bolt'))return
    for(const e of z.objects){
      if(e.gone)continue
      if(e.resident){
        if(!e.guest)roam(this,e,dt)
        else e.facing=s.x<e.x?3:1
        continue
      }
      if(!monsters.includes(e.kind))continue
      if(e.stunned>0){e.stunned-=dt;if(!e.boss&&!e.champion){e.hit=0;e.state=e.pose="";continue}}
      if(e.boss&&!this.p.dungeon)continue
      e.hit=Math.max(0,(e.hit||0)-dt)
      const dist=distance(s,e)
      const guard=e.boss||e.champion
      if(!guard){
        const rushed=steer(this,e,dt)
        if((rushed||dist<12)&&this.takeHit((rushed?8:5)+(e.kind==='demon'?3:0),e))return
        continue
      }
      if(dist>23&&dist<290&&!e.warning&&!(e.stunned>0)){
        const stride=dt*((e.hp<e.max*.38?50:34)+s.r*2)
        const nx=e.x+(s.x-e.x)/dist*stride,ny=e.y+(s.y-e.y)/dist*stride
        if(walkable(Math.round(nx),Math.round(ny),z.seed,z.inside,z)){e.x=nx;e.y=ny}
      }
      if(this.time>(e.nextWave??(e.nextWave=this.time+1.6)))windUp(this,e)
      const wave=impact(this,e)
      if((dist<25||wave)&&this.takeHit(wave?18:10,e))return
    }
  }
  takeHit(base,source){
    if(this.hurt)return false
    base=adv.incoming(this,base,source)
    if(!base)return false
    if(this.s.workshop.ward){base=Math.ceil(base*.5);this.s.workshop.ward--}
    const s=this.s,z=this.zone
    this.hurt=1.05;this.flashUntil=this.time+.45
    const loss=Math.ceil((base+s.r*2+Math.floor(z.depth/2))*(s.gear.shield?.7:1)*Math.max(.15,1-stats(s).defense-(this.blessing?.defense||0)))
    s.hp=Math.max(0,s.hp-loss)
    this.pop(s,'−'+loss,'#ffb2b5');this.sound('hurt')
    if(!s.hp&&s.progress[3].boss&&s.chimedDay!==Math.floor(s.minutes/1440)){
      s.chimedDay=Math.floor(s.minutes/1440);s.hp=Math.ceil(this.max/2);this.hurt=3
      this.emit('toast','Lowbell Chime  ·  A second chance')
      this.sound('level');this.emit('save')
    }
    if(!s.hp){
      this.fallen=.76;this.walking=false;this.emit('freeze')
      this.fx.push({defeat:'hero',x:s.x,y:s.y,v:s.gear.blade,dir:s.dir,life:.76,ttl:.76})
      this.sound('defeat');return true
    }
    return false
  }
  warp(r){
    const s=this.s
    if(!s.gear.warp||!worlds[r]||(r>0&&!s.progress[r-1].boss))return
    this.sound('warp');this.jump(0,0,0,-42,'',r);s.hp=this.max
    this.emit('warp');this.emit('save')
  }
  finish(){
    if(!this.s.progress.every(o=>o.boss))return
    this.s.ended=true;this.emit('save');this.sound('level')
    this.dialog('Lowbell  ·  Homecoming',ending)
  }
}
