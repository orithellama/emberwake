import {culture} from './cultures.js'
import {layout,hash,distance,areaName,region,W,H} from './world.js'
import {walkable} from './art/terrain.js'
import {occupiedBase} from './obstacles.js'
import {encounterSites} from './encounter-land.js'
import {raiderGroup} from './raiders.js'
import {masterPosts,slayerWorld,slayerTarget,familyNames} from './slayer-data.js'

export function masterAt(s,key){
  const post=masterPosts[key]
  const [i,j]=key==='harbor'?[0,0]:layout(s.seed,s.r,s.continent)[key]
  const citizen=slayerMaster(slayerWorld(s),key)
  return {...post,key,i,j,name:citizen.name,citizen}
}
export function slayerMaster(world,key){
  const c=culture(world<4?{r:world}:{frontier:world-4}),index=Object.keys(masterPosts).indexOf(key)
  const variant=hash(world,7284,index)
  const name=c.names[(world*3+index)%c.names.length]+' '+c.houses[variant%c.houses.length]
  return {id:c.id,variant,name,trade:'Slayer master'}
}

// Append after generation so existing actor IDs, residents and story prompts
// retain their saved positions. The master stays near the central road.
export function placeSlayerMaster(s,z){
  if(!s.continent||z.inside||!Object.hasOwn(masterPosts,z.type)||z.objects.some(o=>o.slayerMaster))return
  const master=masterAt(s,z.type)
  if(master.i!==z.i||master.j!==z.j)return
  // Leave the starter camp and fire sites immediately south of spawn clear.
  const rows=z.type==='harbor'?[39,55,72,88,104,123,142,161]:[23,39,55,-23,-39,-55,72,88,104]
  for(const y of rows){
    for(const x of [-25,25,-48,48,-70,70,-92,92,0]){
      if(!walkable(x,y,z.seed,'',z)||occupiedBase(z,x,y,13)||
          z.objects.some(o=>!o.gone&&distance(o,{x,y})<19))continue
      const actor={kind:'villager',v:master.citizen.variant%4,x,y,id:z.key+'@slayer',
        service:'slayer',slayerMaster:master.key,citizen:master.citizen,
        prompt:'Slayer master · '+master.name}
      z.objects.push(actor)
      return actor
    }
  }
}

export function nearbyMaster(g){
  if(g.s.inside)return
  return g.zone.objects.find(o=>o.slayerMaster&&!o.gone&&distance(g.s,o)<35)?.slayerMaster
}
export function slayerSites(s,task=slayerTarget(s)){
  if(!task?.families||task.done)return []
  const sites=[]
  for(const site of encounterSites(s)){
    const roster=raiderGroup({r:s.r,frontier:s.frontier,continent:s.continent},site)
    const families=task.families.filter(family=>roster?.some(member=>member.family===family))
    if(!families.length)continue
    const length=Math.hypot((site.i-s.i)*W-s.x,(site.j-s.j)*H-s.y)
    sites.push({...site,length,targets:families.map(f=>familyNames[f]).join(' · ')})
  }
  return sites.sort((a,b)=>a.length-b.length)
}
export function masterDestination(s,key){
  const master=masterAt(s,key)
  const name=s.realms[s.r].sites.find(p=>p.i===master.i&&p.j===master.j)?.name||
    areaName(region(s.seed,s.r,master.i,master.j,s.frontier))
  return {...master,place:name}
}
