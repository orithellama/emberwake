import test from 'node:test'
import assert from 'node:assert/strict'
import {generate,W,H} from '../public/world.js'
import {continent,landscape,prepareContinent} from '../public/art/continents.js'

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

test('packed streets preserve the original seeded pixels for harbors, capitals, villages and wilds',t=>{
  const uploads=canvas(t)
  // Rolling checksums of the four original terrain and street composites.
  const cases=[
    [0,0,0,284686573],
    [1,6,2,-333347415],
    [2,2,-4,1932207550],
    [3,13112,-4515,-582793697]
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
