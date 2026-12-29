import test from 'node:test'
import assert from 'node:assert/strict'
import {region,H,W} from '../public/world.js'
import {sampleRows,previewColor,biomeInk} from '../public/map-terrain.js'
import {regionInfo} from '../public/regions.js'

test('Bloomreach meadows are green on the atlas, minimap and key without recoloring survey worlds',()=>{
  const home=region(413,0,0,0),outer=region(413,0,0,0,13)
  const green=([r,g,b])=>g>r&&g>b
  assert.ok(green(previewColor(home)))
  assert.ok(green(biomeInk(home,regionInfo(home)).slice(1).match(/../g).map(v=>parseInt(v,16))))
  assert.equal(biomeInk(outer,regionInfo(outer)),regionInfo(outer).color)
  assert.deepEqual(previewColor(outer),[207,120,82])
  for(const n of [13,36,70]){
    const m=Math.round(n*H/W),pixels=new Uint8ClampedArray(4*n*m)
    sampleRows(home,n,m,pixels)
    let count=0
    for(let i=0;i<pixels.length;i+=4)if(green(pixels.subarray(i,i+3)))count++
    assert.ok(count>n*m/2)
  }
})

test('a map worker batch matches the sliced fallback at all atlas and minimap scales',async t=>{
  let result
  const previous=globalThis.self
  t.after(()=>{if(previous===undefined)delete globalThis.self;else globalThis.self=previous})
  globalThis.self={postMessage(pixels,transfer){
    result=structuredClone(pixels,{transfer})
    assert.equal(pixels.buffer.byteLength,0)
  }}
  await import('../public/map-worker.js')
  const points=[[0,0],[-13,3],[2,-10]]
  for(const [index,n] of [5,10,20,32,56,70,7,13,22,36,62].entries()){
    const m=Math.round(n*H/W),r=index%4,worldSeed=413+index
    const relief=index>=6
    self.onmessage({data:{worldSeed,r,n,m,points,relief}})
    const size=n*m*(relief?5:4)
    assert.equal(result.length,size*points.length)
    for(const [k,[i,j]] of points.entries()){
      const expected=new Uint8ClampedArray(size)
      const zone=region(worldSeed,r,i,j)
      for(let y=0;y<m;y++)sampleRows(zone,n,m,expected,y,y+1)
      assert.deepEqual(result.subarray(k*size,(k+1)*size),expected)
      for(let p=3;p<n*m*4;p+=4)assert.equal(expected[p],255)
      if(relief)assert.ok(expected.subarray(n*m*4).every(v=>v<=5))
    }
  }
})
