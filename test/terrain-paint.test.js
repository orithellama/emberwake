import {footprint,onStreet} from '../public/art/footprints.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {generate,W,H} from '../public/world.js'
import {continent,landscape,prepareContinent,mapMaterial,riverDepth,bridgeHeight,waterKind} from '../public/art/continents.js'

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
  // Reviewed native renders include the harbor gate, Cinderdeep's obsidian
  // capital, the village bank walk, and both dry and flooded stretches
  // of a distant wetland with a lake spilling into a river.
  const cases=[
    [0,0,0,-1979658803],
    [1,6,2,-1735962303],
    [2,2,-4,-1317744116],
    [3,13112,-4515,-1634925774],
    [3,13112,-4508,1027040191]
  ]
  for(const [r,i,j,expected] of cases){
    const z=generate(413,r,i,j,'',true,landscape)
    const image=continent(z)
    let value=0
    for(const pixel of image.pixels)value=(Math.imul(value,31)+pixel)|0
    assert.equal(value,expected,z.type)
  }
  assert.equal(uploads(),cases.length)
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
