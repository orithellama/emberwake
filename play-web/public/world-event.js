import {region} from './world.js'
import {champions} from './lairs.js'
import {landscape} from './art/continents.js'
import {occupiedBase} from './obstacles.js'

const quarter=15*60*1000
const names=['Ashen Marauder','Starweaver','Comet Drake','Crown of Night']
const sites=new Map()
// Use the same quiet clearing every time. The scheduled guardian is
// independent of the story vault and all sixteen permanent lair flags.
export function eventSite(seed){
  if(sites.has(seed))return sites.get(seed)
  for(let d=4;d<=8;d++)for(let j=-d;j<=d;j++)for(let i=-d;i<=d;i++){
    if(Math.max(Math.abs(i),Math.abs(j))!==d)continue
    const z=region(seed,0,i,j)
    if(z.type!==z.biome)continue
    const site={i,j,r:0}
    if(sites.size>=32)sites.clear()
    sites.set(seed,site)
    return site
  }
}
export function eventSchedule(now){
  const wave=Math.floor(now/quarter),until=wave*quarter+300000,active=now<until
  const index=active?wave:wave+1
  return {active,wave:index,name:names[index%4],until:active?until:index*quarter}
}
export function eventSpawn(z,wave){
  const source=champions[0][wave%4]
  const native={...source,name:names[wave%4],home:'Starfall clearing'}
  // Use permanent terrain and scenery when possible. The host supplies
  // the final position, including to pilots with different harvests.
  for(let d=0;d<=200;d+=10)for(let k=-d;k<=d;k+=10)
    for(const [x,y] of [[k,-d],[d,k],[k,d],[-d,k]]){
      if(occupiedBase(z,x,y,8)||!landscape.clearBase(z,x,y,9))continue
      return {id:z.key+'#starfall-'+wave,worldBoss:true,wave,native,kind:source.kind,
        x,y,homeX:x,homeY:y,phase:0,v:0,hp:native.hp,max:native.hp,element:native.element}
    }
}
