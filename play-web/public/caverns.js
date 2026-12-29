import {hash,random,W,H} from './world.js'
import {localCargo} from './cargo.js'
import {surfaceStyle} from './art/surface-style.js'

// Indexed by the same home world as the architecture and export goods.
const formations=[
  ['Amberroot','roots','dirt','The orchard grew down here first. A gardener planted the skyward shoots above her buried village.'],
  ['Slag throat','kiln','stone','The shift bells rang through the siege. The foundry workers were casting keys for the prisoners.'],
  ['Choir of ice','shards','moonstone','The missing choir left their last breath in the ice. Each thaw releases another note.'],
  ['Starless fold','void','moonstone','The surveyor drew a second shadow beside every name. One shadow has your outline.'],
  ['Red polyp grotto','reef','sand','The reef remembers the first hull it swallowed. Its ribs are still growing around the keel.'],
  ['Blueglass rift','shards','moonstone','The fox tracks stop at a wall of ice. On the other side they walk up the ceiling.'],
  ['Banner well','sand','sand','Two armies drank here in secret. They marked the water level on opposite sides of the same cup.'],
  ['Bellows works','kiln','stone','An engineer hid the rebel payroll inside a piston. It knocked twice at every stroke.'],
  ['Prism gallery','shards','moonstone','Seven reflections step out of this stone. Only six step back in.'],
  ['Hanging chimes','roots','wood','Every tree has a bell at the tip of its deepest root. When one falls silent, plant a seed.'],
  ['Rain vault','roots','dirt','The flood took the houses. A floating orchard of empty cradles carried the children downstream.'],
  ['Quicksilver sump','reef','moonstone','A boatman left his lamp here. Its reflection has already reached the far bank.'],
  ['Liftstone court','void','stone','The old crown cut itself loose from the mountain. The chain is still climbing.'],
  ['Whispering hollow','roots','dirt','The last forester marked the path with her own name. Something scratched it out from inside the bark.'],
  ['Salt cathedral','sand','sand','The salt preserves the footprints of an entire sea. Find the smallest print and follow it home.'],
  ['Copper sluice','kiln','stone','Every cannon in the delta bears a little fish. The smiths once made anchors here.'],
  ['Wick keep','void','moonstone','The lamplighter left one wick unlit. It was a signal for the ferryman to turn back.'],
  ['Ochre loom','sand','sand','The weaver stitched a map into the burial cloth. Its roads run under the graves.'],
  ['Midnight trench','reef','moonstone','Behind the glass a drowned city still burns its lamps. The lights go out one window at a time.'],
  ['Line Zero','circuit','moonstone','There are no tracks on the last platform. Beneath the ticket gates, a thousand voices are asking to go home.']
]
const stride=W/4+1
// A compact distance field lets collision, navigation, missiles and the
// renderer agree on curved boundaries, even between grid samples.
export function depthAt(c,x,y){
  x=(x+W/2)/4;y=(y+H/2)/4
  if(x<0||y<0||x>=W/4||y>=H/4)return -80
  const i=(x|0)+(y|0)*stride,a=x%1,b=y%1,d=c.field
  return (1-b)*(d[i]*(1-a)+d[i+1]*a)+b*(d[i+stride]*(1-a)+d[i+stride+1]*a)
}
export function clearGallery(c,x,y,u,v){
  const steps=Math.ceil(Math.hypot(u-x,v-y)/3)||1
  for(let i=1;i<=steps;i++)if(depthAt(c,x+(u-x)*i/steps,y+(v-y)*i/steps)<3)return false
  return true
}
export function shapeCavern(z){
  const style=surfaceStyle(z),[name,motif,ground,lore]=formations[style.id]
  const seed=hash(z.seed,style.id,885),rng=random(seed),vault=z.inside==='dungeon'
  const field=new Float32Array(stride*(H/4+1)).fill(-90)
  const c=z.cavern={depth:z.depth||0,field,seed,style,name,motif,ground,lore,vents:[],vault}
  // Keep the names used by campaign clues and existing expedition maps.
  if(Number.isInteger(z.frontier)||!z.depth&&z.r)z.placeName=name+(z.depth?' · B'+z.depth:vault?' · Vault':'')
  // Reserve the centre of every passage for the walking mesh. An ore
  // deposit on either bank may never squeeze a tunnel shut.
  const lane=new Float32Array(field.length).fill(100)
  const cut=(x,y,u,v,r)=>{
    const a=u-x,b=v-y,p=r+48
    for(let j=Math.max(-H/2,Math.floor((Math.min(y,v)-p)/4)*4);j<=Math.min(H/2,Math.max(y,v)+p);j+=4){
      for(let i=Math.max(-W/2,Math.floor((Math.min(x,u)-p)/4)*4);i<=Math.min(W/2,Math.max(x,u)+p);i+=4){
        const t=Math.min(1,Math.max(0,((i-x)*a+(j-y)*b)/(a*a+b*b||1)))
        const dx=Math.abs(i-x-a*t),dy=Math.abs(j-y-b*t)
        const dist=vault||motif==='kiln'||motif==='circuit'?Math.max(dx,dy)+.26*Math.min(dx,dy):Math.sqrt(dx*dx+dy*dy)
        const k=(i+W/2)/4+(j+H/2)/4*stride
        field[k]=Math.max(field[k],r-dist)
        lane[k]=Math.min(lane[k],dist)
      }
    }
  }
  cut(0,-99,0,120,vault?43:32)
  cut(0,-16,0,12,vault||z.depth===5?84:52+rng()*16)
  const wings=[]
  for(const side of [-1,1]){
    const x=side*(142+Math.floor(rng()*34)),y=-35-Math.floor(rng()*52)
    const u=side*(96+Math.floor(rng()*80)),v=60+Math.floor(rng()*45)
    const upper=side*(60+Math.floor(rng()*38)),bend=-10-Math.floor(rng()*92)
    // Closed loops in the foundries, long ice crevasses, branching roots,
    // sunken bowls in the reefs and staggered galleries across the void.
    const arch=vault||motif==='kiln'||motif==='circuit',ice=motif==='shards'
    const spur=motif==='void'||motif==='sand'||z.depth===4
    const high=arch?-82:ice?-95:motif==='reef'?0:-25
    const low=arch?95:ice?115:motif==='reef'?20:70
    if(!spur||side===1){
      cut(0,high,upper,arch?high:bend,ice?21:27)
      cut(upper,arch?high:bend,x,y,26)
    }
    cut(x,y,x+side*15,y+10,motif==='reef'?59:46+10*rng())
    if(!spur||side===-1)cut(0,low,u,v,25+7*rng())
    cut(u,v,u+side*17,v-8,40+13*rng())
    if(spur||arch||z.depth%2===1&&side===1||rng()<.32)cut(x,y,u,v,22)
    if(ice)cut(x,y,x+side*27,y-54,24)
    if(motif==='roots')cut(u,v,u+side*42,v+8,25)
    if(motif==='reef')cut(x,y,side*88,-109,31)
    wings.push({x,y,u,v})
  }
  const phase=rng()*6
  for(let k=0;k<field.length;k++){
    const x=k%stride,y=Math.floor(k/stride)
    field[k]+=(vault?.3:1)*(3*Math.sin(.52*x+.24*y+phase)+2*Math.sin(.6*y-.2*x)+5*(rng()-.5))
  }
  const fixed=[{x:0,y:85},{x:0,y:-43}]
  const loose=[]
  for(const o of z.objects){
    if(o.kind==='fire'||o.kind==='chest'&&!o.vault){
      const wing=wings[Number(o.x>0)]
      o.x=wing.x;o.y=wing.y
    }else if(!o.exit&&!o.deeper&&!o.vault&&!o.puzzle&&!o.boss&&!o.champion){loose.push(o);continue}
    fixed.push(o)
  }
  const side=Number(rng()<.5),w=wings[side]
  const echo={kind:'echo',id:z.key+'#echo',echo:true,x:w.u,y:w.v,prompt:'Read the buried record'}
  z.objects.push(echo);fixed.push(echo)
  // Leave both paths into the hub open. Risk the pulses only when
  // exploring the side rooms, never at the spawn or stair landings.
  for(const [i,wing] of wings.entries()){
    if(!z.depth&&!vault&&i!==side)continue
    const x=wing.u-Math.sign(wing.u)*35,y=wing.v-4
    if(depthAt(c,x,y)>14)c.vents.push({x,y,offset:rng()*4,radius:21})
  }
  // Preserve original harvest and kill IDs, including removed resources.
  // Prefer clusters at wall edges and reserve the clear center for combat.
  fixed.push(...c.vents)
  const shelves=[],floor=[]
  for(let k=0;k<field.length;k++){
    if(field[k]<12)continue
    const x=k%stride*4-W/2,y=Math.floor(k/stride)*4-H/2
    if(Math.abs(x)<35)continue
    // Vault sentries protect their own chamber. Approaching a sealed
    // guardian should not also wake a pack in the central arena.
    if(Math.hypot(x,y-85)>=88&&(!vault||Math.abs(x)>=145))floor.push({x,y,d:field[k]})
    if(lane[k]>26&&field[k]>=14)shelves.push({x,y,d:field[k]})
  }
  const priority=o=>o.hp?3:o.kind==='rock'?2:o.kind==='shroom'?1:0
  for(const o of loose.sort((a,b)=>priority(a)-priority(b))){
    let best=-Infinity
    const choices=o.hp?floor:shelves
    const start=Math.floor(rng()*choices.length)
    for(let i=0;i<choices.length;i++){
      const {x,y,d}=choices[(start+i)%choices.length]
      let gap=100
      for(const f of fixed)gap=Math.min(gap,Math.sqrt((f.x-x)**2+((f.y-y)*1.14)**2))
      const score=Math.min(48,gap)-Math.abs(d-(o.hp?35:21))*.25
      if(score>best){best=score;o.x=x;o.y=y}
      if(score>44)break
    }
    // A decorative boulder can be omitted in a cramped room. Keep
    // deposits, quest rewards and the space needed to stand beside them.
    if(o.kind==='rock'&&best<36){o.gone=true;continue}
    if(o.hp){o.homeX=o.x;o.homeY=o.y}
    fixed.push(o)
  }
}
export const pulse=(v,t)=>(t+v.offset)%6
export function tickCavern(game){
  const {zone:z,s,time}=game
  for(const v of z.cavern.vents){
    if(pulse(v,time)<5.45||Math.hypot(s.x-v.x,s.y-v.y)>v.radius)continue
    const type=z.cavern.motif
    return game.takeHit(8+z.depth*3,{element:type==='kiln'?'fire':type==='shards'?'frost':'spark',storm:true,x:v.x,y:v.y})
  }
}
export function readEcho(game,o){
  const good=localCargo(game.s),c=game.zone.cavern,n=game.zone.depth?2:1
  game.mark(o);o.gone=true
  game.gain(good.id,n);game.sound('level');game.emit('save')
  game.dialog(c.name+' · Buried record',c.lore+'\n\nRecovered '+n+' × '+good.name,undefined,{scene:{kind:'dungeon',label:'Miner’s cache'}})
}
