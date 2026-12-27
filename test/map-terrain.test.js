import test from 'node:test'
import assert from 'node:assert/strict'
import {region,H,W} from '../public/world.js'
import {sampleRows} from '../public/map-terrain.js'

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
