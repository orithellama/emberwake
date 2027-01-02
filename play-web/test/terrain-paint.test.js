import {footprint,onStreet} from '../public/art/footprints.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {planetSeed} from '../public/frontier.js'
import {generate,W,H} from '../public/world.js'
import {continent,landscape,prepareContinent,surfacePalette,terrainBlock,mapMaterial,riverDepth,bridgeHeight,waterKind} from '../public/art/continents.js'

// Each finished surface needs one upload, even for towns with thousands
// of paved pixels. No 2D context operations are needed during prepainting.
function canvas(t){
  const document=globalThis.document
  t.after(()=>{
    if(document)globalThis.document=document
    else delete globalThis.document
  })
  let uploads=0
  globalThis.document={createElement(){
    const tile={}
    tile.getContext=()=>({
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
      putImageData(image){
        tile.pixels=new Uint32Array(image.data.buffer)
        uploads++
      }
    })
    return tile
  }}
  return ()=>uploads
}

test('preparing the next tile yields between strips and resumes to an identical image',t=>{
  const uploads=canvas(t)
  const z=generate(413,0,-3,-4,'',true,landscape)
  const paint=prepareContinent(z)
  for(let i=0;i<8;i++)assert.equal(paint(0),null)
  assert.equal(uploads(),0)
  const ready=paint()
  assert.equal(uploads(),1)
  assert.equal(ready.pixels.length,W*H)
  assert.deepEqual(ready.pixels,continent(z).pixels)
  assert.equal(uploads(),2)
})

test('bridges, banks and packed streets reproduce the seeded harbors, capitals, villages and wilds',t=>{
  const uploads=canvas(t)
  // Reviewed native renders include the orchard crest and approach bars,
  // Cinderdeep's foundry plaza and new northern districts, and Highmere's paving.
  // Cross the outer highlands into a beach and open sea. Also cover wetland paths
  // on dry ground and at a bridge where a lake meets the river.
  const cases=[
    [0,0,0,'harbor',351888216],
    [1,6,2,'city',-514986942],
    [2,2,-4,'village',1661938613],
    [3,35,0,'highlands',321540689],
    [3,41,0,'highlands',1223972455],
    [3,44,0,'coast',-1110309523],
    [3,45,0,'coast',2021675237],
    [3,47,0,'sea',1704774094],
    [3,-30,41,'wetlands',1997867055],
    [3,-25,26,'wetlands',1574604663]
  ]
  for(const [r,i,j,type,expected] of cases){
    const z=generate(413,r,i,j,'',true,landscape)
    assert.equal(z.type,type)
    const image=continent(z)
    let value=0
    for(const pixel of image.pixels)value=(Math.imul(value,31)+pixel)|0
    assert.equal(value,expected,z.type)
  }
  assert.equal(uploads(),cases.length)
})

test('Bloomreach starts on green meadow grass across seeds',t=>{
  canvas(t)
  for(const seed of [13,413,780]){
    const z=generate(seed,0,0,0,'',true,landscape)
    const {pixels}=continent(z),surface=surfacePalette(z)
    let grass=0,green=0
    for(let i=0;i<pixels.length;i++){
      if(surface[i]>=8)continue
      grass++
      const rgb=pixels[i],r=rgb&255,g=rgb>>8&255,b=rgb>>16&255
      if(g>r+12&&g>b+12)green++
    }
    assert.ok(grass>W*H/4)
    assert.ok(green>grass*.9)
  }
})

test('snow roads and the borough gate leave a walkable verge before the projected cliff',t=>{
  canvas(t)
  // Old diagonals erased entire slices of the rock face. Inspect the
  // painter's actual pixels as well as the independent movement probe.
  let faces=0,lanes=0
  for(const [seed,i,j] of [[13,5,-8],[13,-8,-5],[413,-9,-8],[413,-7,-8],[413,-8,-8],[106,-1,-1]]){
    const z=generate(seed,0,i,j,'',true,landscape)
    continent(z)
    const surface=surfacePalette(z)
    for(let y=3;y<H-3;y++)for(let x=3;x<W-3;x++){
      const n=x+y*W,ink=surface[n]
      if(ink>=144&&ink!==255)faces++
      if((ink&248)!==72&&ink!==255)continue
      lanes++
      if(x%5===0&&y%5===0)assert.equal(terrainBlock(z,x-W/2,y-H/2),'')
      for(const d of [-W,W,-1,1])for(let k=1;k<=3;k++){
        const adjacent=surface[n+k*d]
        if(adjacent>=144&&adjacent!==255)assert.fail('Cliff at road edge in '+z.key+' near '+x+','+y)
      }
    }
  }
  assert.ok(faces>5000&&lanes>5000)
})

test('Frost plain has ice shelves along its glacier roads, even in highland terrain',t=>{
  canvas(t)
  const z=generate(planetSeed(413,1),2,1,-2,'',true,landscape,undefined,1)
  continent(z)
  const surface=surfacePalette(z)
  let snow=0,stone=0,road=0
  for(let n=0;n<surface.length;n++){
    const ramp=surface[n]&248
    if(ramp===232)snow++
    if(ramp===200)stone++
    if(ramp>=144&&ramp<248)assert.ok(ramp===232||ramp===200)
    if(ramp===72){
      road++
      if(n%W>0&&n%W<W-1)for(const d of [-1,1,W,-W]){
        if(n+d>=0&&n+d<surface.length)assert.ok(surface[n+d]<144)
      }
    }
  }
  assert.ok(snow>1000&&stone>1000&&road>1000)
})

test('the atlas separates deep and shallow water while preserving the playable bridge footprint',()=>{
  const z=generate(413,0,4,0,'',true,landscape)
  const tally={water:0,deep:0,wood:0}
  for(let y=-H/2;y<H/2;y+=2)for(let x=-W/2;x<W/2;x+=2){
    const material=mapMaterial(z,x,y)
    if(!(material in tally))continue
    tally[material]++
    assert.equal(riverDepth(z,x,y),material==='deep'?2:material==='water'?1:0)
    assert.equal(landscape(z,x,y),material==='deep'?'water':material)
    if(material!=='wood')assert.equal(bridgeHeight(z,x,y),0)
  }
  for(const amount of Object.values(tally))assert.ok(amount>100)
})

test('widened rivers keep harvest IDs and move submerged objects to dry land',()=>{
  for(const [seed,i,j] of [[413,4,0],[1,-1,0],[7,0,0]]){
    const old=generate(seed,0,i,j,'',true,landscape.placement)
    const z=generate(seed,0,i,j,'',true,landscape)
    const identity=o=>[o.id,o.kind,o.v]
    assert.deepEqual(z.objects.map(identity),old.objects.map(identity))
    for(const o of z.objects){
      if(o.gone||o.kind==='gate'||o.kind==='banner')continue
      assert.equal(riverDepth(z,o.x,o.y),0,o.kind)
    }
  }
})

test('each bridge spans an uninterrupted channel and has dry landings across both regions',()=>{
  for(const [i,x,y] of [[0,0,-224],[3,32,-216],[4,240,-224],[-1,-208,-216]]){
    const south=generate(413,0,i,0,'',true,landscape)
    const north=generate(413,0,i,-1,'',true,landscape)
    for(let d=-48;d<=48;d++){
      for(let u=-13;u<=13;u++){
        const point=x+u
        const a=landscape(south,point,y+d)
        assert.equal(a==='wood',Math.abs(u)<=12)
        assert.equal(a,landscape(north,point,y+d+H))
        if(Math.abs(u)>12)continue
        if(d===0)assert.equal(waterKind(south,point,y+d,true),'river')
        if(Math.abs(d)===48)assert.equal(waterKind(south,point,y+d,true),'')
      }
    }
  }
})

test('the entire footprint of visible scenery stays off water, roads and bridge decks',()=>{
  let checked=0
  for(const [i,j] of [[0,0],[0,-1],[4,0],[-2,1],[-1,2],[-3,-1],[1,3],[3,3],
                      [7,2],[-7,-1],[-1,9],[12,-5]]){
    const z=generate(413,0,i,j,'',true,landscape)
    for(const o of z.objects){
      const box=footprint(o)
      if(o.gone||!box)continue
      assert.equal(onStreet(z,o.x,o.y,box),false,o.id+' on a public street')
      checked++
      for(let dx=-box[0];dx<=box[0];dx+=4)for(let dy=-box[1];dy<=0;dy+=4){
        const material=landscape(z,o.x+dx,o.y+dy)
        assert.ok(!['water','wood','dirt'].includes(material),o.id+' '+o.kind+' over '+material)
      }
    }
  }
  assert.ok(checked>170)
})
