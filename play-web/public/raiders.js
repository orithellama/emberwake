import {hash,monsters} from './world.js'
import {lairAt} from './lairs.js'
import {encounterSite} from './encounter-land.js'
import {expeditionSites} from './expedition-chart.js'
import {landscape} from './art/continents.js'
import {occupiedBase} from './obstacles.js'
import {raiders} from './raider-roster.js'

// Fixed leaders and roles per planetary surface, independent of a pilot's
// level, contract, visits or equipment. A site's first slot is its captain.
function garrison(z,kind){
  const planet=Number.isInteger(z.frontier)?4+z.frontier:z.r
  const second=planet%2,third=planet%3
  if(kind==='bandits')return [second?'huntsman':'chief','knife','bow',third?'arsonist':'brigand']
  if(kind==='pirates')return [second?'corsair':'captain','boarder','gunner','bomber']
  if(kind==='graveyard')return [second?'plague':'regent','bones','walker','wolf',third?'ghoul':'fletcher']
  return [second?'wyrm':'drake','boarder','fletcher',third?'alpha':'wolf']
}

// Extra packs live in open country beyond the settled ring. Keep memorials
// close to the harbor peaceful. Never replace existing wilderness targets.
function patrol(z){
  const d=Math.hypot(z.i,z.j)
  if(d<10||z.type!==z.biome&&z.type!=='graveyard')return
  const n=hash(z.seed,619)
  if(z.type!=='graveyard'&&n%27!==0||lairAt(z))return
  if(d<36&&expeditionSites({seed:z.worldSeed,r:z.r,frontier:z.frontier}).some(p=>p.i===z.i&&p.j===z.j))return
  const dark=z.r===3||[9,12].includes(z.frontier)
  if(z.type==='graveyard'||dark||['wetlands','elfwood','tundra'].includes(z.biome)){
    if(d>=23&&n%5===0)return ['drake','wolf','ghoul']
    return n&1?['walker','wolf','walker','ghoul']:['bones','fletcher','walker','walker']
  }
  if(z.biome==='coast'||[0,14].includes(z.frontier))return ['boarder','gunner','bomber']
  return n&1?['knife','brigand','bow']:['arsonist','knife','knife']
}

const positions=[[0,-22],[-62,26],[63,25],[-45,-62],[49,-64]]
function placement(z,placed,index){
  const [a,b]=positions[index]
  // The center of a site is reserved for its pack. Expand outward if
  // rocks, graves or shorelines occupy a preferred starting position.
  for(let radius=0;radius<=280;radius+=9){
    const count=Math.max(1,Math.ceil(radius*.58))
    for(let j=0;j<count;j++){
      const t=2*Math.PI*j/count
      const x=a+Math.round(radius*Math.cos(t)),y=b+Math.round(radius*Math.sin(t))
      if(Math.abs(x)>232||Math.abs(y)>164||placed.some(o=>Math.hypot(o.x-x,o.y-y)<34))continue
      if(occupiedBase(z,x,y,6)||!landscape.clearBase(z,x,y,8))continue
      return {x,y}
    }
  }
}

export function raiderGroup(z,site=encounterSite(z)){
  if(!z.continent||z.inside||z.estateName||z.estateSize)return null
  const roster=site?garrison(z,site.kind):patrol(z)
  return roster?roster.map(key=>raiders[key]):null
}
export function raiderHP(z,native){
  return native.hp+z.r*48+(Number.isInteger(z.frontier)?76:0)
}
export function populateRaiders(game,z){
  const site=encounterSite(z)
  const roster=raiderGroup(z,site)
  if(!roster)return
  if(site)z.objects=z.objects.filter(o=>!monsters.includes(o.kind)||o.kind==='cow'||o.story||o.raid||
    o.incident||o.boss||o.champion||o.profile||o.native?.lair||o.native?.shore||o.wildDanger||o.ambush!=null)
  // Do not let previously collected nodes or moved patrols change a pack's
  // formation. These positions also seed personal cooldowns and elite rolls.
  const surface={...z,objects:z.objects.filter(o=>!o.placed&&!o.camp&&!o.incident&&!o.bed)
    .map(o=>o.gone?{...o,gone:false}:o)}
  const group=site?.id||'patrol'
  const occupied=surface.objects.filter(o=>monsters.includes(o.kind))
  for(const [index,native] of roster.entries()){
    const at=placement(surface,occupied,index)
    if(!at)continue
    const {x,y}=at,hp=raiderHP(z,native)
    const raider={site:site?.id,family:native.family,rank:native.rank,leader:!!site&&!index}
    occupied.push(at)
    z.objects.push({kind:native.kind,native,raider,id:z.key+'#'+group+'-'+index,
      x,y,homeX:x,homeY:y,v:z.r,element:native.element,phase:(hash(z.seed,index,722)%600)/100,hp,max:hp})
  }
}

const loot={
  bandit:['wood','ore','potion'],pirate:['ore','manaPotion','crystal'],
  skeleton:['ore','crystal','manaPotion'],zombie:['shroom','flower','potion'],
  wolfZombie:['flower','crystal','potion'],dragonZombie:['crystal','manaPotion','potion']
}
// Each eligible helper gets a separate ground stack. The normal gear roll
// still runs, and quest progress never changes the shared enemy's identity.
export function plunderRaider(game,e,drop){
  if(!e.raider)return
  const {family,leader,rank}=e.raider
  const n=hash((e.roam?.origin||game.zone).seed,e.homeX-(e.roam?.dx||0),e.homeY-(e.roam?.dy||0),game.s.kills,533)
  if(leader||n%3===0){
    const item=loot[family][(n>>>5)%3],qty=leader?2:1
    drop(item,qty)
    game.pop({...e,y:e.y-30},qty+' '+game.itemName(item),'#ffebac')
  }
  if(!leader)return
  const bonus=rank*4
  game.gain('coin',bonus)
  game.pop({...e,y:e.y-46},'Leader · +'+bonus+' crowns','#ffce62')
  if((n>>>10)%6===0){
    const prize=family==='bandit'?'resin':family==='pirate'?'starheart':'pearl'
    drop(prize,1)
    game.emit('toast','Plunder · '+game.itemName(prize))
    game.sound('level')
  }
}
