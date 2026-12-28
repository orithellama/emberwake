import {stage} from '../nursery.js'
import {biomeSprite} from './biome-sprites.js'

// A cutting grows through three sizes of the same native sprite. Cache
// only immutable phases so rendering never depends on the simulation clock.
const atlas=new Map()
export function bedSprite(s,o,z,art){
  const {bed,crop}=o,phase=stage(s,bed)
  const key=crop.id+'/'+phase
  if(atlas.has(key))return atlas.get(key)
  const c=document.createElement('canvas')
  c.width=36;c.height=45
  const g=c.getContext('2d')
  g.imageSmoothingEnabled=false
  const rect=(color,...args)=>{g.fillStyle=color;g.fillRect(...args)}
  rect('#271b33',4,34,28,10);rect('#271b33',2,36,32,6)
  rect('#af6049',4,36,28,6);rect('#ecac71',5,35,26,2)
  rect(phase==='dry'?'#965741':'#55304a',6,36,24,4)
  rect('#ffcb84',5,40,26,1)
  for(const x of [4,29]){rect('#583048',x,35,3,8);rect('#deb276',x,35,3,2)}
  const plant={kind:crop.node,v:crop.v,habitat:crop.habitat||'meadow',x:0,y:0}
  const source=biomeSprite(art(plant.kind,plant.v,0,0,z.r),plant,z)
  const h=phase==='ready'?(crop.node==='tree'?32:20):phase==='growing'?17:10
  const w=Math.min(32,Math.round(h*source.width/source.height))
  g.drawImage(source,18-(w>>1),39-h,w,h)
  if(phase==='ready'||phase==='dry'){
    const light=phase==='ready'?'#ffdf78':'#63eeff'
    rect('#362447',26,3,5,7);rect('#362447',25,5,7,4)
    rect(light,28,3,1,6);rect(light,26,6,5,1)
    if(phase==='dry')rect(light,27,5,3,4)
    rect('#fff8de',28,6,1,1)
  }
  atlas.set(key,c)
  return c
}
