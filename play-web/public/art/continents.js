import {planetBounds,coastDistance} from '../planet-bounds.js'
import {climateSample} from '../geography.js'
import {encounterSite} from '../encounter-land.js'
import {onStreet} from './footprints.js'
import {trails} from './trails.js'
import {watershed} from './watershed.js'
import {areaAt,biomeAt,layout,generate,W,H} from '../world.js'
import {wards,paving} from '../districts.js'
import {streets} from './streets.js'
import {pathStyle} from './planet-paths.js'
import {deckCode,span,halfDeck} from './bridges.js'
import {cliffColors,cliffInk} from './cliffs.js'

// All positions here are in world pixels. A zone is just a window into the
// same field, including the small details that cross the window's edges.
const biomes=['meadow','forest','desert','wetlands','highlands','coast','badlands','tundra','rainforest','elfwood','obsidian','sulfur']
const materials=['grass','moss','sand','snow','gravel','ash','water','dirt','wood','stone','moonstone','crystal']
const soil=[0,1,2,1,4,0,5,3,1,1,4,5]
const baseKinds=[0,1,2,3,4,5,6,7,1,3,4,6]
const extraDyes=[
  '103c40 135552 1c6b55 258456 339b5d 55b455 87cf62 cee880',
  '191932 242245 312857 41356a 544681 69529b 8f72bd d598fa',
  '1a152c 241c36 32253e 46334d 573d57 72506c 985c7a dc898a',
  '582532 753631 98502f ac6a37 c28739 d5ac3a f6d759 fff489'
].map(row=>row.split(' ').map(hex=>blend(parseInt(hex,16),0,0)))
const moisture=[0,.03,-.19,.25,-.11,.36,-.16,-.02,.21,.05,-.13,-.09]
const uplift=[0,0,-.08,-.2,.26,-.1,.19,.07,-.1,0,.2,.08]
const colors=[
  '903855 b9445b d45368 e35d72 eb6875 f4787b ff9987 ffd29b', // warm meadow base for other worlds
  '2e3b52 395065 346b72 3c837b 479980 68af88 93cc90 e1e79b', // woodland
  '95505a b56a55 d58a5d eba764 f9bd72 ffcd84 ffde9c fff1bc', // dunes
  '244257 315665 386c6f 4d8075 659278 8aa883 bccb86 f6dc92', // reed beds
  '4c3a59 654a67 865a6c 9e6d78 ba8176 cf967f eeb792 fdd696', // upland
  '3e5363 4d736a 658c6c 80a76d 9cb96d b6ce88 d3e098 f5edaf', // coastal scrub
  '522438 77313b 963c3c b8493d cd5941 e87243 ff9150 ffc167', // cinder
  '564678 79689b 968bbb aaa8d3 b6c5e1 c8ddec ddedf2 fff9e7', // snow
  '205178 237497 2795ac 33adba 44c8bf 75e0cc a9eedb e3fff0', // water
  'ac5650 d57557 eb8765 f49a6a fcad74 ffbf80 ffd293 fff0b2', // trail
  'b76653 d98651 eba064 faba76 ffce8c ffdb9f ffe8b7 fffbd5', // sand
  '281b36 3d2541 5d3150 794264 935472 ad6a7c d98579 ffa77e', // cliff
  '392246 5c3145 824349 a45d50 c57752 e69360 f5be76 fff4ad', // boards
  '342451 524174 665990 8978b2 a293d2 c2bbec e6dafa fff7dc', // moonstone
  '234652 326163 39746c 458477 4f917c 5da587 88c094 c8e7ae', // orchard lawns
  '512340 702d46 8d394a a4474d b6504d ca6451 e98761 ffc178', // cinder moss
  '647c8f 83a3a8 94b8b2 a2c6bb b4d5c6 c6e1d3 d9eedf ffffe3', // sky mint
  '271e48 362656 413361 4a3e72 574b84 695d97 8b7baf c6add8', // twilight clover
  ...cliffColors
].map(list=>list.split(' ').map(value=>parseInt(value,16)))
function blend(a,b,t){
  const channel=shift=>Math.round((a>>>shift&255)*(1-t)+(b>>>shift&255)*t)
  return (0xff000000|channel(0)<<16|channel(8)<<8|channel(16))>>>0
}
const seas=[
  colors[8],
  [0x42234e,0x552d63,0x713b76,0x955387,0xb06e95,0xd9909d,0xffbb95,0xffe2a5],
  [0x295594,0x316eb0,0x488dc8,0x57b8d5,0x62dae1,0x8febee,0xc0fbf4,0xf0ffff],
  [0x212049,0x302d67,0x3e3f88,0x4c55a6,0x626acc,0x779fea,0x90dff8,0xddfdf9]
]
// Ground colors are indexed just like the landscape. Preserve water depth,
// paving, bridge boards and the contrast of cliff faces.
const soils=[
  '1a626b 38a699 e7ecad','627bac addbee ffffff','8b423e e89147 ffdd89',
  '592741 ac4c39 ffab55','554789 9681db e4efff','164044 48994e c8ef7d',
  '205156 69ae5b f4f686','243734 719548 e2fd92','566385 a6adba fff7c5',
  '201934 384161 8fb1b7','6e4145 c5a443 fff697','472337 b64843 ff9360',
  '251b41 6a3a80 e093ee','74473a d89840 fff29a','142944 1f577a 78e3db',
  '141b41 40366e 8271bc'
].map(list=>list.split(' ').map(v=>parseInt(v,16)))
// Only Bloomreach uses these spring greens. Other worlds mix the base
// colors above into their own terrain, including survey planet palettes.
const bloom={
  0:'254c48 357151 519258 73ad57 89be5f a3cb69 c7e17d e9f596', // meadow
  9:'77534c 95684e b8875b d6a76d e7bf80 f4d399 f9e2ae fff5d0', // dirt tracks
  10:'916452 b78959 d0a268 ecc383 f5d699 ffe6b0 fff1cc fffbe4', // sand
  14:'204844 305e47 457e50 59985b 6bae64 89c674 a9d988 d2eb97', // lawns
  18:'202035 343043 514351 695759 876f62 a79071 cfb386 ffe4a5', // stone
  28:'22403e 335843 48744d 669150 87ae54 a6cc67 cede81 fdf7ae'  // turf on ledges
}
for(const key in bloom)bloom[key]=bloom[key].split(' ').map(hex=>parseInt(hex,16))
const tints=[0,6,7,13].map((r,realm)=>colors.flatMap((ramp,row)=>ramp.map((a,i)=>{
  if(realm===0&&bloom[row])return blend(bloom[row][i],0,0)
  const weight=row<8?[0,.53,.44,.60][realm]:[0,.23,.15,.45][realm]
  return row===8?blend(seas[realm][i],0,0):blend(a,colors[r][i],weight)
})))
// Interpolate the native byte-order ramps once per pair, never per pixel.
const ranges=tints.map((palette,r)=>{
  const list=biomes.map((_,i)=>i>=8?extraDyes[i-8]:palette.slice(i*8,i*8+8))
  if(!r)list[4]='2f4558 436076 5e7e88 749993 8daea1 a6c5b6 c6dccd e8eff2'.split(' ').map(v=>blend(parseInt(v,16),0,0))
  return list
})
const mixtures=ranges.map(()=>[])
// Terrain metadata uses 16–19 and 24–31 only. Bit 23 is reserved for
// cliff collision and must never be set by a secondary color index.
const stampBits=n=>((n&255)<<24)|(((n>>8)+1)<<16)
const stampOf=code=>(code>>>24)|(((code>>>16&15)-1)<<8)
function rampFor(f,code){
  const stamp=stampOf(code),ramps=ranges[f.realm],steps=stamp>>8
  const left=ramps[stamp&15]
  if(!steps)return left
  const right=ramps[stamp>>4&15]
  return mixtures[f.realm][stamp]??=left.map((v,i)=>{
    const channel=n=>Math.round(((v>>>n&255)*(14-steps)+(right[i]>>>n&255)*steps)/14)
    return (0xff000000|channel(16)<<16|channel(8)<<8|channel(0))>>>0
  })
}
const planetary=soils.map(([shadow,mid,light])=>colors.flatMap((ramp,row)=>ramp.map((value,i)=>{
  const accent=i<4?[shadow,mid,i/4]:[mid,light,(i-4)/3]
  const rgb=blend(...accent)
  const tone=(rgb&255)<<16|(rgb&0xff00)|(rgb>>16&255)
  // Carry the planet's rock color through the wall and its overhanging
  // rim, keeping the lowest values dark enough to read as a drop.
  if(row>=18&&row!==26)return blend(value,tone,i<2?.2:row>=27?.62:.44)
  return blend(value,tone,row<8||row>=14&&row<=17?.77:row===10?.46:row===9?.24:0)
})))
// Keep the same depth indices for clipping and ripples across all waters.
// Realm tints remain recognizable even in the cold sea or a volcanic lake.
const bodies=['river','sea','lake','stream']
const depthTints=seas.map((ramp,r)=>[
  ramp,
  [0x10275b,0x143e75,0x1b5795,0x2971ad,0x428fc0,0x6eb9d6,0x9edcea,0xf1ffff],
  [0x164756,0x1c565a,0x28716a,0x3a8578,0x50a892,0x78c6a2,0xa4dec0,0xe4ffda],
  [0x1f5163,0x226e81,0x2e8a94,0x4eaaa5,0x64bdb1,0x88d5c3,0xafe2cd,0xe0fff4]
].map((list,k)=>list.map((color,i)=>blend(color,ramp[i],k===0?1:r===0?.08:.58))))
// Mix the river and sea ramps through the estuary. The movement and
// audio classification can change without leaving a stripe in the water.
const estuaries=depthTints.map(t=>Array.from({length:17},(_,i)=>
  t[0].map((color,j)=>{
    // These two ramps are already stored in native byte order.
    const channel=n=>Math.round(((color>>>n&255)*(16-i)+(t[1][j]>>>n&255)*i)/16)
    return (0xff000000|channel(16)<<16|channel(8)<<8|channel(0))>>>0
  })))
const ocean=8*8,trail=9*8,sand=10*8,cliff=11*8,planks=12*8,lunar=13*8
const deep=1<<15,wall=1<<23
// The same fourteen-step snow line that tints the ground also settles
// on the trail. Keep the compressed tracks a little darker than the banks.
const packedSnow='685276 725f84 806f96 9284aa a492b0 bfb2c8 d9d3e6 ece9f1'.split(' ')
const trailColors=Array.from({length:15},(_,i)=>bloom[9].map((color,k)=>blend(color,parseInt(packedSnow[k],16),i/14)))

function hash(seed,x,y){
  let k=Math.imul(x,0x1f123bb5)^Math.imul(y,0x7f4a7c15)^seed
  k=Math.imul(k^(k>>>16),0x45d9f3b)
  k=Math.imul(k^(k>>>16),0x45d9f3b)
  return (k^(k>>>16))>>>0
}
function lerp(a,b,t){return a+(b-a)*t}
function smooth(v){return v*v*(3-2*v)}
function noise(seed,x,y,w,h){
  x/=w;y/=h
  const u=Math.floor(x),v=Math.floor(y),a=smooth(x-u),b=smooth(y-v)
  return lerp(lerp(hash(seed,u,v),hash(seed,u+1,v),a),
    lerp(hash(seed,u,v+1),hash(seed,u+1,v+1),a),b)/2147483648-1
}
function sample(a,b,c,d,x,y){return lerp(lerp(a,b,x),lerp(c,d,x),y)}

// Biomes are read at their climate centres. A warped transition belt
// blends moisture and elevation before the actual shoreline is traced.
const fields=new WeakMap()
function field(z){
  const saved=fields.get(z)
  if(saved)return saved
  const seed=hash(z.worldSeed,z.r,15),realm=z.r
  const chart=planetBounds(z.worldSeed,z.r,z.frontier)
  const archipelago=z.frontier===0||z.frontier===14
  const raid=encounterSite(z)
  const zones=new Map(),sites=new Map(),nodes=new Map()
  // Nearby cell offsets fit compact integer keys. The climate calculation
  // reads these maps multiple times per node, including on sparse charts.
  function biome(i,j){
    const key=(i-z.i)*65536+(j-z.j)
    let value=zones.get(key)
    if(value===undefined){
      const b=biomeAt(z.worldSeed,realm,i,j,z.frontier,true)
      value=biomes.indexOf(b)
      zones.set(key,value)
    }
    return value
  }
  function site(i,j){
    const key=(i-z.i)*65536+(j-z.j)
    let value=sites.get(key)
    if(value===undefined){
      value=areaAt(z.worldSeed,realm,i,j,true,z.frontier)
      // Old roads and stream beds stay under abandoned outposts. Existing
      // camps and bridges must still occupy the same dry ground.
      if(!wards.includes(value)&&i*i+j*j<=144){
        const previous=areaAt(z.worldSeed,realm,i,j,true,undefined,true)
        if(previous!=='borough'&&previous!=='hamlet')value=previous
      }
      sites.set(key,value)
    }
    return value
  }
  const hydro=watershed(seed,site,hash,noise)
  const baseX=noise(seed+16,0,0,126,119)
  const bend=noise(seed+17,0,0,377,256)
  const baseY=noise(seed+18,0,0,202,135)
  const X=z.i*W,Y=z.j*H
  const goals=layout(z.worldSeed,realm,true)
  function raw(x,y){
    // Lazy 8 × 8 lattice. A single object-placement query touches four
    // points, without allocating a canvas or generating the full zone.
    const key=(x-X)*65536+(y-Y)
    const cached=nodes.get(key)
    if(cached)return cached
    const warpX=noise(seed,x,y,155,131)*80+noise(seed+1,x,y,56,45)*21
    const warpY=noise(seed+2,x,y,168,109)*64+noise(seed+3,x,y,58,39)*18
    const u=(x+warpX)/W,v=(y+warpY)/H,i=Math.floor(u),j=Math.floor(v)
    const a=biome(i,j),b=biome(i+1,j),c=biome(i,j+1),d=biome(i+1,j+1)
    const tx=smooth(u-i),ty=smooth(v-j)
    const wet=sample(moisture[a&15],moisture[b&15],moisture[c&15],moisture[d&15],tx,ty)
    const height=sample(uplift[a&15],uplift[b&15],uplift[c&15],uplift[d&15],tx,ty)
    const patch=noise(seed+4,x,y,61,41)
    const grain=noise(seed+5,x,y,21,14)
    const detail=noise(seed+6,x,y,9,8)
    const climate=Number.isInteger(z.frontier)?(tx+patch*.19+grain*.07>.5?
      (ty+grain*.10+patch*.18>.5?d:b):(ty+grain*.10+patch*.18>.5?c:a)):climateSample(z.worldSeed,realm,u+patch*.1,v+grain*.054)
    const biomeIndex=climate&15
    // Preserve the original object placement stream in old saves.
    const basin=noise(seed+8,x+warpX*.43,y+warpY*.45,290,210)
    const contour=noise(seed+9,x+warpX*.54,y+warpY*.52,315,256)
    const grit=patch*.092+grain*.045+detail*.019
    const channel=Math.abs(contour+patch*.099+grain*.023)
    const river=channel-.067-wet*.145
    const coast=.635-wet-basin*.79+grit
    const original=Math.min(river*174,coast*121)
    const {channel:bed,coast:salt,hollow,creek}=archipelago?
      {channel:0,coast:1,hollow:1,creek:1}:hydro.water(x,y,patch,grain)
    let open=Math.min(bed,hollow,creek)
    const ridge=noise(seed+12,x+warpY*.47,y,133,98)*.68+grit*1.52+height-.39
    // Retain the old placement stream and preference for bridge surveys.
    const route=x+y*.51+53*(noise(seed+16,x,y,126,119)-baseX)+
      120*(noise(seed+17,x,y,377,256)-bend)+patch*7
    const spur=y-x*.32+82*(noise(seed+18,x,y,202,135)-baseY)+grain*6+31
    let road=(x+y*.51)*.58+(route-patch*7)*.42
    // Merge the old track into the gate road before the harbour crossing.
    if(y<0&&y> -390&&Math.abs(x)<260){
      const gate=smooth(Math.min(1,-y/101,(y+390)/130,(260-Math.abs(x))/95))
      road=lerp(road,x,gate)
    }
    const laneA=road-Math.round(road/811)*811
    const axis1=Math.abs(route-Math.round(route/811)*811)
    const axis2=Math.abs(spur-Math.round(spur/641)*641)
    const trailA=axis1-10-patch*4
    const trailB=axis2-6+Math.max(0,noise(seed+19,x,y,201,253))*31
    const oldPath=Math.min(trailA,trailB)
    // A clear landing is specific to the origin and blends into the same
    // surrounding climate as the rest of the world.
    const startDistance=Math.sqrt(x*x+y*y*2.15)
    let home=213-startDistance+patch*14
    const cellX=Math.round(x/W),cellY=Math.round(y/H)
    const px=x-cellX*W,py=y-cellY*H
    // Protect the inhabited centre and the doorways without diverting an
    // entire river off the region. Outlying houses can meet the tideline.
    const place=site(cellX,cellY)
    let lawn=0
    if(wards.includes(place)){
      // Neighboring districts share continuous parks. Round off the corners
      // where the outskirts meet natural water and unbuilt countryside.
      const ax=Math.abs(px),ay=Math.abs(py)
      const westEast=ax>170&&wards.includes(site(cellX+Math.sign(px),cellY))
      const northSouth=ay>120&&wards.includes(site(cellX,cellY+Math.sign(py)))
      const dx=westEast?96:265-ax,dy=northSouth?96:204-ay
      const bank=Math.min(dx,dy,Math.max(dx,dy)*.28+Math.min(dx,dy)-19)+patch*12
      home=Math.max(home,bank)
      // Fade a tended green into the natural edge instead of laying a
      // rectangular foundation over the entire landscape. Fields keep the
      // enclosing biome, as do the orchard and hamlet on the outskirts.
      if(!['fields','orchards','hamlet'].includes(place)){
        lawn=Math.max(0,Math.min(1,(bank-7+patch*25+grain*9)/31))
      }
    }else if(place==='cave'||place==='dungeon'||place==='quarry'||place==='ruins'){
      home=Math.max(home,111-Math.sqrt(px*px+(py+69)**2)+patch*12)
    }
    const legacyShore=Math.max(original,home),legacyHeight=Math.min(ridge,-home/110)
    if(place==='harbor')home=Math.max(home,Math.min(222-Math.abs(px),164-py,137+py)+patch*6)
    // Keep discovery camps, markets and their fires above the flood line.
    if(['fair','caravan','graveyard','waystone','oasis','shipwreck','sanctuary','watchpost','observatory'].includes(place)){
      const rx=place==='fair'||place==='caravan'||place==='graveyard'?212:193
      home=Math.max(home,Math.min(rx-Math.abs(px),147-Math.abs(py))+patch*11)
    }
    if(archipelago){
      // The enclosed shelf supports the same populated districts as the
      // mainland. Between them, leave navigable straits around low islands.
      const swell=noise(seed+334,x+warpX*.35,y+warpY*.35,218,154)
      const island=(swell+patch*.21+grain*.07-(z.frontier===14?.48:.36))*126
      const inlet=Math.hypot(x,y*.9)-298
      if(place==='harbor'){
        const bay=152-Math.hypot(Math.max(0,Math.abs(px)-112)*1.08,py*.97)
        home=Math.max(bay+patch*25+grain*6,64-Math.hypot(px,py+129),
          52-Math.hypot(px-165,py-101),42-Math.hypot(px+203,py-83),
          38-Math.hypot(Math.max(0,Math.abs(px)-160),py-112))
      }
      open=Math.max(home,Math.min(island,inlet))
    }
    // The pirate port and its offshore island share one navigable sound.
    // Both sides evaluate the channel in port coordinates, including the
    // sampling lattice across the seam. Fade back before the outer edges.
    if(raid){
      const u=x-X,v=y-Y
      const bay=raid.kind==='pirates'||raid.kind==='island'
      const a=u+(raid.kind==='island'?W:0)
      const fade=Math.min(1,(201-Math.abs(v))/28,bay?Math.min(a+265,W+265-a)/33:(260-Math.abs(u))/30)
      if(fade>0){
        const beach=patch*10+grain*4
        const natural=Math.max(open,home)
        let ground=Math.max(natural,166-Math.hypot(u*.72,v)+beach)
        if(bay){
          const quay=162-Math.hypot((a+24)*.74,v)+beach
          const cay=143-Math.hypot((a-W)*.76,v)+beach+9*Math.sin(v/33)
          const sound=Math.hypot((a-459)*.48,v)-205+beach
          ground=Math.max(quay,cay,Math.min(natural,sound),-51)
        }
        open=lerp(natural,ground,smooth(fade))
        home=lerp(home,Math.min(open,80),smooth(fade))
        if(bay)home=Math.min(home,open)
      }
    }
    const n={
      climate,biome:archipelago?(z.frontier===14?3:biomeIndex%2?1:5):biomeIndex,lawn,
      shore:open,legacyShore,legacyHeight,laneA,oldPath,salt,bed,hollow,creek,
      // The face projects up to 16 pixels toward the camera. Flatten the
      // bank before projecting it so the bottom reaches solid ground,
      // including where a steep tributary cuts across a high terrace.
      height:Math.min(ridge,-home/110,(open-27)/89),
      kind:trailA<trailB?0:1,
      light:patch*.71+grain*.52+detail*.29,
      feature:noise(seed+15,x,y,32,28)
    }
    // The new saltwater shelf is continuous across region seams. Keep
    // the original inland channels, then flatten a strip of walkable sand
    // and grade it into deep water. Outlying islands rise above the shelf.
    if(x*x+y*y>(chart.half*.38)**2){
      const gap=coastDistance(chart,x,y)
      if(gap<850||x*x+y*y>(chart.half*.72)**2){
        const edge=gap*.19+patch*1.6+grain
        const island=x*x+y*y>(chart.half*.72)**2
        const weight=island?1:smooth(Math.min(1,Math.max(0,(850-gap)/530)))
        n.shore=n.legacyShore=lerp(open,edge,weight)
        n.shelf=gap<320||island
        if(n.shelf){
          n.salt=1;n.bed=0;n.hollow=n.creek=1
          n.height=n.legacyHeight=Math.min(n.height,-.22)
          n.oldPath=99;n.lawn=0
        }
      }
    }
    nodes.set(key,n)
    return n
  }
  // No road or bridge can end in the open ocean. Keep the local streets
  // inside each town and use the skiff between districts.
  const vacant=()=>[]
  const {plan,path,ridge}=archipelago?
    {plan:Object.assign(vacant,{between:vacant}),path:()=>99,ridge:(_,band)=>band*H*2+H/2}:
    trails(goals,z,seed,site,raw,hydro.course,noise,hash)
  // Level the outskirts from both sides of each town boundary. Include
  // corners and the southern projection, even on a neighboring map tile.
  function townMargin(x,y){
    const i=Math.round(x/W),j=Math.round(y/H),u=x-i*W,v=y-j*H
    if(wards.includes(site(i,j))||site(i,j)==='harbor')return 0
    const dx=W/2-Math.abs(u),dy=H/2-Math.abs(v)-(v>0?16:0)
    const a=i+Math.sign(u),b=j+Math.sign(v)
    let gap=Infinity
    if(dx<38&&wards.includes(site(a,j)))gap=dx
    if(dy<38&&(wards.includes(site(i,b))||v>0&&site(i,b)==='harbor'&&Math.abs(u)<40))gap=Math.min(gap,dy)
    if(dx<38&&dy<38&&wards.includes(site(a,b)))gap=Math.min(gap,Math.hypot(dx,Math.max(0,dy)))
    return gap
  }
  function node(x,y){
    const n=raw(x,y)
    if(n.path===undefined){
      const gap=n.shelf?99:path(x,y)
      // Keep the original clamp for the trail mask at sharp bends.
      n.path=Math.min(11,gap)
      if(n.height>-.24){
        // Grade the shoulder before projecting a wall sixteen pixels south.
        // A cut through two stacked terraces should form a single pass.
        const verge=Math.min(gap,gap<54?path(x,y+16):Infinity,townMargin(x,y))
        if(verge<38){
          // Blend into natural rock instead of tracing a second straight
          // road with the rim. Low hills recede farther than high peaks.
          const shoulder=Math.max(0,(verge-5)/33)
          const weight=smooth(shoulder)
          const floor=-.18-.065*n.light
          if(n.height>floor)n.height=lerp(floor,n.height,weight)
        }
      }
    }
    return n
  }
  const value={seed,realm,frozen:z.frontier===1,painted:!Number.isInteger(z.frontier),palette:planetary[z.frontier]||tints[realm],X,Y,raw,node,plan,ridge,archipelago}
  fields.set(z,value)
  return value
}

// Navigation uses the same surveyed crossings and trade road as the painter.
export function tradeRoad(z){
  const {plan,ridge}=field(z)
  return {crossings:plan.between,ridge}
}

// Bits 0..7 palette, 8..11 material, 12..14 elevation, 15 deep water.
// Higher bits carry the water body, deck details or a steep cliff face.
function classify(f,x,y,a,b,c,d,e,l,g,k,u,v,legacy=false,paint=false,underDeck=false){
  const h=hash(f.seed,x,y)
  const rough=(h&255)/255-.5
  const jitter=hash(f.seed+10,Math.floor(x/3),Math.floor(y/2))/4294967296-.5
  const shade=sample(a.light,b.light,c.light,d.light,u,v)+jitter*.34+rough*.13
  const climate=u+jitter*.33>.5?(v+rough*.18>.5?d:b):(v+rough*.18>.5?c:a)
  const band=climate.biome,kind=baseKinds[band]
  if(!legacy&&!underDeck&&!(a.shelf||b.shelf||c.shelf||d.shelf)){
    // Each lattice square only checks decks that can affect this square.
    if(a.decks===undefined){
      const sites=f.plan(x,y)
      const bx=x-u*8,by=y-v*8
      a.decks=sites.filter(s=>Math.abs(s.x-bx)<91&&Math.abs(s.y-by)<94)
    }
    for(let i=0;i<a.decks.length;i++){
      const s=a.decks[i],lane=x-s.x,along=y-s.y
      const run=Math.abs(along),width=Math.abs(lane)
      if(run<=span&&width<=halfDeck)return deckCode(false,along,lane)
    }
  }
  const bed=legacy?sample(a.legacyShore,b.legacyShore,c.legacyShore,d.legacyShore,u,v):
    sample(a.shore,b.shore,c.shore,d.shore,u,v)
  const path=(legacy?sample(a.oldPath,b.oldPath,c.oldPath,d.oldPath,u,v):
    sample(a.path,b.path,c.path,d.path,u,v))+rough*1.3+jitter*2.5
  if(band!==7&&bed>4&&path>=0&&(a.lawn||b.lawn||c.lawn||d.lawn)&&sample(a.lawn,b.lawn,c.lawn,d.lawn,u,v)>.46+rough*.13+jitter*.19){
    const tone=shade<-.88?2:shade<-.3?3:shade<.42?4:shade<.96?5:6
    const material=f.realm===1?5:f.realm===3?1:0
    return (material<<8)|(112+f.realm*8+tone)
  }
  let shore=bed+rough*1.5+jitter*1.4
  let lake=false
  if(!f.archipelago&&x>18&&x<108&&y>22&&y<91){
    const dx=(x-62)/34,dy=(y-56)/20,angle=Math.atan2(dy,dx)
    shore=Math.min(shore,(Math.sqrt(dx*dx+dy*dy)-.71)*20+
      Math.sin(3*angle+.8)*1.4+Math.sin(5*angle+.1)*.84+Math.cos(9*angle)*.45+rough*.8)
    lake=shore<8
  }
  const rightOnRoad=path<0&&!lake
  if(legacy&&shore<6&&rightOnRoad){
    // Ford the smaller tracks on natural bars of sand. Timber only spans
    // sections of the primary roads crossing a stream or an inlet.
    if(climate.kind===1)return (2<<8)|sand+(shade>.22?5:3)
    const stride=(y%7+7)%7
    const nail=path> -3&&path< -1.5&&stride===2
    return (8<<8)|planks+(path> -1.6?1:stride===0?0:stride===1?6:nail?1:stride===6?2:shade>0?4:3)
  }
  if(shore<0){
    const waves=(hash(f.seed,Math.floor(x/7),y)&255)/255
    const edge=-shore+waves*1.45+rough*.4
    const tone=edge<1.6?7:edge<3.2?6:edge<5?5:edge<8?4:edge<13?3:edge<19?2:edge<25?1:0
    const abyss=!lake&&bed< -7
    const tint=abyss?Math.min(3,tone+(waves>.94?1:0)):Math.max(4,tone)
    let body=2,mix=0
    if(!lake){
      const salt=sample(a.salt,b.salt,c.salt,d.salt,u,v)
      const channel=sample(a.bed,b.bed,c.bed,d.bed,u,v)
      const hollow=sample(a.hollow,b.hollow,c.hollow,d.hollow,u,v)
      const creek=sample(a.creek,b.creek,c.creek,d.creek,u,v)
      const lowest=Math.min(channel,hollow,creek)
      body=lowest===hollow?2:lowest===creek?3:salt>.35?1:0
      if(paint&&body<2)mix=Math.round(16*smooth(Math.min(1,salt*1.55)))
    }
    return (6<<8)|ocean+tint|(abyss?deep:0)|(body<<16)|(mix<<18)
  }
  const bank=shore<6+shade*3&&(!rightOnRoad||legacy)
  if(bank&&!paint){
    const level=shore<1.1?1:shore<2?2:shore<3?5:shore<4?4:3
    return (2<<8)|sand+(rough>.41?level-1:level)
  }
  const elevation=(legacy?sample(a.legacyHeight,b.legacyHeight,c.legacyHeight,d.legacyHeight,u,v):
    sample(a.height,b.height,c.height,d.height,u,v))+rough*.008+jitter*.027
  const above=legacy?sample(e.legacyHeight,l.legacyHeight,g.legacyHeight,k.legacyHeight,u,v):
    sample(e.height,l.height,g.height,k.height,u,v)
  if(paint&&(elevation>-.12||above>-.12)){
    const ink=cliffInk(f.seed,x,y,f.frozen?7:kind,elevation,above,path,shade,rough,a,b,c,d,u,v,g,k,wall)
    if(ink>=0)return (9<<8)|ink
  }
  if(bank){
    const level=shore<1.1?1:shore<2?2:shore<3?5:shore<4?4:3
    return (2<<8)|sand+(rough>.41?level-1:level)
  }
  if(rightOnRoad){
    if(!paint&&above>0&&elevation<0)return (9<<8)|208+((y%5+5)%5===0?2:6)
    const stamp=climate.climate
    const snow=paint&&f.painted&&!f.realm?((stamp&15)===7?14-(stamp>>8):(stamp>>4&15)===7?stamp>>8:0):0
    return (snow<<16)|(7<<8)|trail+(path>-2?2:shade>.35?4:shade<-.55?2:3)
  }
  if(!paint&&above>0&&elevation<=0){
    const stratum=Math.min(1,-elevation/(above-elevation))
    const facet=(hash(f.seed+41,Math.floor(x/6),Math.floor(y/51))>>>30)
    const tone=stratum<.10?1:stratum<.24?4:stratum<.73?facet+1:stratum<.91?2:0
    return (9<<8)|cliff+(rough>.43&&tone>1?tone-1:tone)
  }
  if(!paint&&elevation>0&&elevation<.027)return (9<<8)|cliff+(elevation<.013?3:7)
  const facet=sample(a.feature,b.feature,c.feature,d.feature,u,v)
  // Mineral glints on the two outer worlds are natural veins, never
  // rectangular flagstones. The only brickwork is connected town paving.
  if(f.realm>1&&facet>.80+rough*.039){
    return (10<<8)|lunar+(facet>.91?6:rough>.34?5:4)
  }
  const ground=kind===0&&f.realm===1?5:soil[band]
  const tint=elevation>0?1:0
  const tone=shade<-.77?1:shade<-.42?2:shade<.13?3:shade<.46?4:shade<.85?5:6
  return (ground<<8)|(kind*8+tone+tint)|(f.painted?stampBits(climate.climate):0)
}

function point(f,x,y,legacy=false,paint=false,underDeck=false){
  const ax=Math.floor(x/8)*8,ay=Math.floor(y/8)*8,n=legacy?f.raw:f.node
  return classify(f,x,y,n(ax,ay),n(ax+8,ay),n(ax,ay+8),n(ax+8,ay+8),
    n(ax,ay-16),n(ax+8,ay-16),n(ax,ay-8),n(ax+8,ay-8),(x-ax)/8,(y-ay)/8,legacy,paint,underDeck)
}

// Actors sample the same few pixels every frame. Cache only the immutable
// terrain code, never dynamic town paving or objects. Slots are direct-mapped
// and bounded at 2 KiB per active field, even on a long walk.
function probe(f,x,y,paint=false){
  x=Math.floor(x);y=Math.floor(y)
  if(x< -W/2||x>=W/2||y< -H/2||y>=H/2)return point(f,f.X+x,f.Y+y,false,paint)
  const key=1+x+W/2+(y+H/2)*W+(paint?W*H:0) // zero is an empty slot
  const slot=(Math.imul(key,2654435761)>>>24)*2
  const cache=f.probes??=new Int32Array(512)
  if(cache[slot]===key)return cache[slot+1]
  const code=point(f,f.X+x,f.Y+y,false,paint)
  cache[slot]=key
  cache[slot+1]=code
  return code
}

export function landscape(z,x,y){
  return materials[probe(field(z),x,y)>>8&15]
}

export function mapMaterial(z,x,y,distinguish=false,climateCode=false){
  const f=field(z)
  const code=point(f,f.X+Math.floor(x),f.Y+Math.floor(y))
  if(distinguish){
    const material=code>>8&15
    if(material===6)return (code&deep?'deep-':'')+bodies[code>>16&3]
    if(material===8)return 'wood'
    if((code&248)===208)return 'dirt'
    // The atlas worker only has a seed and coordinates. Reconstruct the
    // town plan once per sampled tile so the roads do not stop at town.
    if(f.town===undefined){
      const type=z.type||areaAt(z.worldSeed,z.r,z.i,z.j,true,z.frontier)
      f.town=z.roads?z:type==='harbor'||wards.includes(type)?
        generate(z.worldSeed,z.r,z.i,z.j,'',true,undefined,undefined,z.frontier):null
    }
    if(f.town&&paving(f.town,x,y))return 'road'
    if(climateCode&&f.painted&&(code&255)>=112&&(code&255)<144)return climateSample(z.worldSeed,z.r,z.i+x/W,z.j+y/H)
    if((code>>>16)&&!(code&wall)){
      const stamp=stampOf(code)
      if(climateCode)return stamp
      if((stamp&15)>=8)return biomes[stamp&15]
    }
  }
  return code&deep?'deep':materials[code>>8&15]
}

// Existing harvest and combat saves identify procedural objects by their
// original generation order. Widening a river must not reshuffle that order.
landscape.clearBase=(z,x,y,radius,box,kind)=>{
  if(onStreet(z,x,y,box))return false
  const f=field(z)
  x+=f.X;y+=f.Y
  // Reject submerged roots, props on a cliff face and obstacles across
  // either end of a bridge, including its sloping approach.
  const r=Math.ceil(Math.min(20,radius))
  for(const s of f.plan(x,y)){
    if(Math.abs(s.x-x)<halfDeck+r&&Math.abs(s.y-y)<span+18+r)return false
  }
  if(box){
    // Bilinear interpolation never falls below the smallest corner.
    // Include the full canopy, wind offset and neighbouring world tiles.
    const [w,h]=box
    if(x+w>29&&x-w<95&&y>32&&y-h<80)return false
    for(let u=Math.floor((x-w)/8)*8;u<=x+w+7;u+=8){
      for(let v=Math.floor((y-h)/8)*8;v<=y+9;v+=8){
        const n=f.node(u,v)
        // The largest subpixel offset along a worn trail is 1.9 px.
        // Looking at all four corners includes stairs and winding edges.
        if(n.shore<3||n.path<2)return false
      }
    }
    // Flat beds, fencing and stacked goods need a single level foundation
    // across their base. A narrow isolated terrace is not a storage site.
    if(['crates','garden','fence','hay','flowers'].includes(kind)){
      for(let dx=-w;dx<=w;dx+=4)for(let dy=-Math.min(14,h);dy<=2;dy+=4){
        const ax=Math.floor((x+dx)/8)*8,ay=Math.floor((y+dy)/8)*8
        if(f.node(ax,ay).height>0||(point(f,x+dx,y+dy,false,true)&255)>=144)return false
      }
    }
    for(const dy of [0,-h]){
      for(const s of f.plan(x,y+dy)){
        if(Math.abs(s.x-x)<halfDeck+w+2&&y>s.y-span-8&&y-h<s.y+span)return false
      }
    }
  }
  for(let i=0;i<5;i++){
    const dx=i===1?-r:i===2?r:0,dy=i===3?-(r>>1):i===4?r>>1:0
    const code=point(f,x+dx,y+dy,false,true)
    const mat=code>>8&15
    if(mat===6||mat===8||(code&255)>=144)return false
  }
  return true
}

landscape.placement=(z,x,y)=>{
  const f=field(z)
  if(f.archipelago||f.raw(f.X+Math.floor(x/8)*8,f.Y+Math.floor(y/8)*8).shelf)return landscape(z,x,y)
  return materials[point(f,f.X+Math.floor(x),f.Y+Math.floor(y),true)>>8&15]
}

function crossing(z,x,y){
  if(!z?.continent||z.inside)return 0
  return probe(field(z),x,y)
}

export function waterKind(z,x,y,underDeck=false){
  if(!z?.continent||z.inside)return ''
  const f=field(z)
  const code=underDeck?point(f,f.X+Math.floor(x),f.Y+Math.floor(y),false,false,true):probe(f,x,y)
  return (code>>8&15)===6?bodies[code>>16&3]:''
}

export function riverDepth(z,x,y){
  const code=crossing(z,x,y)
  return code&deep?2:(code>>8&15)===6?1:0
}

// Query the same projected face used by the painter, even before a tile
// has been rendered. Town paving covers the old slope but never a river.
export function terrainBlock(z,x,y,streetGrid,index){
  if(!z?.continent||z.inside)return ''
  x=Math.floor(x);y=Math.floor(y)
  // NPC routes sample fixed grid points. Cache only the terrain underneath
  // them. Whether streets cover cliffs is specific to this pilot's town.
  const code=streetGrid?(streetGrid[index]||=probe(field(z),x,y,true)):probe(field(z),x,y,true)
  // Only interpret collision flags on their own material. Other terrain
  // data (including colour blends) must never block an open shoulder.
  const material=code>>8&15
  if(material===6&&code&deep)return 'water'
  if(material===9&&code&wall&&!(z.streets&&paving(z,x,y)))return 'cliff'
  return ''
}

export function bridgeHeight(z,x,y){
  return crossing(z,x,y)>>12&7
}

// A staircase sounds like stone, but it still carries the road. Placement
// must leave it clear even when the terrain texture is not in memory.
export function onRoute(z,x,y){
  if(!z?.continent||z.inside)return false
  if(z.roads&&paving(z,x,y))return true
  const code=probe(field(z),x,y,true)
  const ramp=code&248
  return ramp===trail||ramp===planks||ramp===208
}

// Keep the native palette indices of recently painted tiles for the moving
// surface layer. The terrain cache may outlive a generated zone object. This
// bounded cache matches it by world and coordinates, without retaining zones
// or generating any extra fields for map and collision queries.
const surfaces=new Map()
const surfaceKey=z=>[z.worldSeed,z.r,z.i,z.j,z.estateSize||0,z.frontier].join('/')
export function surfacePalette(z){
  const key=surfaceKey(z),surface=surfaces.get(key)
  // Keep the animated layer resident as long as its tile is being used.
  if(surface){
    surfaces.delete(key)
    surfaces.set(key,surface)
  }
  return surface
}
export const waterStart=ocean

// Scatter decoration on a global lattice. Include one cell of overscan
// so the two halves of a flower or ripple match at a streaming boundary.
function decorate(f,pixels,surface,left,top,paths){
  const palette=f.palette
  const light=blend(0xffedb5,0,0)
  const orange=blend(0xffad48,0,0)
  const violet=blend(0xf792ca,0,0)
  const spring=!f.realm&&f.painted
  const accents=spring?[blend(0xfffce0,0,0),blend(0xffdb54,0,0),blend(0xa89df6,0,0),light]:[light,orange,violet,palette[7]]
  let sourceRamp=0
  function dot(x,y,c){
    if(x<0||x>=W||y<0||y>=H)return
    const i=x+y*W
    if((surface[i]&248)===sourceRamp)pixels[i]=c
  }
  function line(x,y,w,c){for(let j=0;j<w;j++)dot(x+j,y,c)}
  function sprig(x,y,d,b,h){
    line(x-2,y,5,d)
    for(let i=0;i<h;i++)dot(x-(i>>1),y-i,d)
    dot(x+1,y-1,d);dot(x+2,y-2,d);dot(x-2,y-1,d)
    dot(x-3,y-2,b);dot(x+2,y-3,b);dot(x-(h>>1),y-h,b)
  }
  for(let gy=Math.floor(top/10)-1;gy<=(top+H+10)/10;gy++){
    for(let gx=Math.floor(left/12)-1;gx<=(left+W+12)/12;gx++){
      const n=hash(f.seed+306,gx,gy),r=n>>>27
      const wx=gx*12+n%12,wy=gy*10+(n>>>8)%10,x=wx-left,y=wy-top
      const code=point(f,wx,wy,false,true),mat=code>>8&15,ramp=code&248
      if(paths&&ramp===trail)continue
      const dye=mat===7&&code>>>16?trailColors[code>>>16]:code>>>16&&ramp<64&&!(code&wall)?rampFor(f,code):null
      const dark=dye?.[1]??palette[ramp+1],lit=dye?.[6]??palette[ramp+6],bright=dye?.[7]??palette[ramp+7]
      sourceRamp=ramp
      if(ramp>=144)continue
      if(ramp>=112){
        // Distant clusters of clover and petals keep the pavement legible.
        if(r===1||r===2)sprig(x,y,palette[ramp+2],lit,2)
        if(r===5){
          line(x,y,3,palette[ramp+3]);dot(x+1,y-1,bright)
          dot(x+3,y-2,accents[n%3])
        }else if(r<12)line(x,y,2+(n&1),palette[ramp+3])
      }else if(mat===6){
        if(r<17)continue
        line(x-3,y,3+(n&3),palette[ocean+4])
        dot(x+4,y-1,palette[ocean+5])
        if(r===28||r===25){
          line(x,y-2,4,palette[ocean+5]);line(x+2,y+2,5,palette[ocean+4])
          dot(x+1,y-2,palette[ocean+7]);dot(x-3,y+1,palette[ocean+6])
        }
      }else if(mat===8){
        if(r>14)line(x,y,3,palette[planks+2])
      }else if(ramp===cliff){
        if(r<12)continue
        line(x,y,2+(n&3),palette[cliff+2]);dot(x,y-1,lit)
        if(r>24){
          for(let j=0;j<(n&7)+4;j++){
            dot(x,y+j,palette[9]);dot(x+(j%2?1:-1),y+j,palette[11+j%3])
          }
        }
      }else if(mat===2||mat===7||mat===4||mat===10){
        if(r>20){
          const w=2+(n&3)
          line(x,y,w,dark);line(x,y-1,w,lit);line(x+1,y-2,w-1,bright)
          dot(x+w+1,y,lit)
        }else{
          line(x,y,1+(n&3),dye?.[2]??palette[ramp+2]);dot(x+3,y-1,lit)
          if(r>6)line(x-3,y+1,2,lit)
        }
      }else{
        if(r<10){
          sprig(x,y,dark,bright,3+(n&1))
          if(r===1)sprig(x+5,y+2,palette[ramp+2],lit,2)
        }else if(r<28){
          line(x,y,1+(n&3),palette[ramp+2]);dot(x+4,y-1,lit)
          if(n&16){line(x-2,y-1,2,lit);dot(x,y+3,palette[ramp+2])}
        }else{
          // Tiny wildflowers grow in loose drifts. Keep forageable plants
          // larger and more saturated than the decoration around them.
          if(spring&&ramp===0){
            const patch=hash(f.seed+215,Math.floor(wx/38),Math.floor(wy/32))
            if(patch%4===0){
              const petal=accents[(patch>>9)&3]
              for(let j=0;j<2+(n>>14&1);j++){
                const u=x+j*4-4,v=y+((n>>(j*3))&7)-3
                line(u-1,v+3,3,dark);dot(u,v+2,dark)
                dot(u+1,v+1,lit);line(u-1,v,3,petal)
                dot(u,v-1,petal);dot(u,v,orange);dot(u,v+1,petal)
              }
            }else if(r===30)sprig(x,y,dark,lit,3)
            else line(x,y,2,lit)
            continue
          }
          const petal=accents[n>>11&3]
          for(let j=0;j<1+(n>>16&3);j++){
            const u=x+(j*5%9)-3,v=y+((n>>(j+9))&7)-4
            line(u,v+1,2,dark);line(u,v,2,petal)
            if(j===0){dot(u,v-1,petal);dot(u+2,v,light)}
          }
        }
      }
    }
  }
}

// Project raised planks from the same coordinates used by movement. The
// upper apron of the next tile can project into this one, as can a nearby
// post or shadow. Sample the short overhangs before drawing back to front.
function bridges(f,pixels,surface,rows,left,top){
  const palette=f.palette
  function sampleEdge(x,y){
    const code=point(f,left+x,top+y)
    if((code>>8&15)===8)(rows[y]??=[]).push(x,code)
  }
  for(let y=-6;y<H+14;y++){
    if(y<0||y>=H){
      for(let x=-7;x<W+3;x+=8){
        if(!f.plan(left+x,top+y).length)continue
        for(let i=x;i<x+8;i++)sampleEdge(i,y)
      }
    }else{
      for(let x=-7;x<0;x++)sampleEdge(x,y)
      for(let x=W;x<W+3;x++)sampleEdge(x,y)
    }
  }
  const rails=[],posts=[]
  function dot(x,y,c){
    if(x<0||x>=W||y<0||y>=H)return
    const i=x+y*W
    surface[i]=planks+c
    pixels[i]=palette[planks+c]
  }
  function shadow(x,y){
    if(x<0||x>=W||y<0||y>=H)return
    const i=x+y*W
    if((surface[i]&248)===ocean)pixels[i]=palette[ocean]
  }
  for(let y=-6;y<H+14;y++){
    const row=rows[y]
    if(!row)continue
    for(let j=0;j<row.length;j+=2){
      const x=row[j],code=row[j+1],h=code>>12&7
      const v=y-h,rail=code&(1<<17),across=code&(1<<16)
      if(h>0){
        shadow(x+Math.ceil(h*.9),y+4)
        shadow(x+3,y+4)
        shadow(x+1,y+3)
        for(let d=1;d<=h;d++)dot(x,v+d,d===2?2:0)
      }
      dot(x,v,rail?1:code&7)
      if(!rail)continue
      rails.push(x,v,!!across,!!(code&(1<<18)))
      if(code&(1<<19))posts.push(x,v,h)
    }
  }
  for(let n=0;n<rails.length;n+=4){
    const x=rails[n],y=rails[n+1],across=rails[n+2],side=rails[n+3]?1:-1
    if(across){
      dot(x,y-3,0);dot(x,y-4,3);dot(x,y-5,6)
    }else{
      dot(x+side,y-3,0);dot(x+side,y-4,0);dot(x,y-4,5);dot(x-side,y-4,1)
    }
  }
  for(let n=0;n<posts.length;n+=3){
    const x=posts[n],y=posts[n+1],h=posts[n+2]
    for(let d=-6;d<=h+1;d++){
      dot(x-1,y+d,0);dot(x,y+d,d<0?4:2);dot(x+1,y+d,1)
    }
    for(let dx=-2;dx<=2;dx++){
      dot(x+dx,y-5,0);dot(x+dx,y-6,dx===2?2:5)
      dot(x+dx,y+h+2,0)
    }
    dot(x-1,y-7,7);dot(x,y-7,6);dot(x+1,y-7,3)
    dot(x,y-3,6);dot(x-1,y-1,5);dot(x,y,7)
  }
}

// A nearby tile can be drawn a few lattice rows at a time as the player
// approaches. Drop the closure to cancel. No partial tile reaches the GPU.
export function prepareContinent(z){
  const c=document.createElement('canvas')
  c.width=W;c.height=H
  const ctx=c.getContext('2d')
  const image=ctx.createImageData(W,H),pixels=new Uint32Array(image.data.buffer)
  const surface=new Uint8Array(W*H),decks=[]
  const f=field(z),n=f.node,palette=f.palette
  const paths=pathStyle(z)
  const left=f.X-W/2,top=f.Y-H/2
  let next=Math.floor(top/8)*8
  function stripe(by){
    for(let bx=left;bx<left+W;bx+=8){
      const a=n(bx,by),b=n(bx+8,by),d=n(bx,by+8),e=n(bx+8,by+8)
      const g=n(bx,by-16),k=n(bx+8,by-16),q=n(bx,by-8),s=n(bx+8,by-8)
      for(let y=Math.max(top,by);y<by+8&&y<top+H;y++){
        let index=(y-top)*W+bx-left
        for(let x=bx;x<bx+8;x++){
          const code=classify(f,x,y,a,b,d,e,g,k,q,s,(x-bx)*.125,(y-by)*.125,false,true)
          if((code>>8&15)===8)(decks[y-top]??=[]).push(x-left,code)
          surface[index]=code&255
          if((code>>8&15)===6){
            const body=code>>16&3
            const ramp=body<2?estuaries[f.realm][code>>18]:depthTints[f.realm][body]
            pixels[index++]=ramp[code&7]
          }else if((code&248)===trail&&code>>>16){
            pixels[index++]=trailColors[code>>>16][code&7]
          }else if(paths&&(code&248)===trail){
            pixels[index++]=paths.trail[(x&63)+((y&63)<<6)+((code&7)-2)*4096]
          }else if((code>>>16)&&!(code&wall)&&(code>>8&15)!==8)pixels[index++]=rampFor(f,code)[code&7]
          else pixels[index++]=palette[code&255]
        }
      }
    }
  }
  return function paint(deadline=Infinity){
    while(next<top+H){
      stripe(next)
      next+=8
      if(deadline!==Infinity&&performance.now()>=deadline)return null
    }
    decorate(f,pixels,surface,left,top,paths)
    bridges(f,pixels,surface,decks,left,top)
    if(z.streets)streets(pixels,z,surface)
    ctx.putImageData(image,0,0)
    const key=surfaceKey(z)
    surfaces.delete(key)
    surfaces.set(key,surface)
    if(surfaces.size>16)surfaces.delete(surfaces.keys().next().value)
    return c
  }
}

export function continent(z){return prepareContinent(z)()}
