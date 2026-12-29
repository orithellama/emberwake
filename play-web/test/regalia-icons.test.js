import test from 'node:test'
import assert from 'node:assert/strict'
import {gearArt} from '../public/art/gear.js'
import {regaliaGear} from '../public/regalia.js'

test('each outfit piece has its own visible inventory sprite',t=>{
  const previous=globalThis.document
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document})
  globalThis.document={createElement:()=>({
    getContext(){return this},
    createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},
    putImageData({data}){this.pixels=data}
  })}
  const images=new Set()
  for(const item of regaliaGear){
    const {width,height,pixels}=gearArt(item)
    assert.equal(width,48)
    assert.equal(height,48)
    assert.ok(pixels.some(Boolean),item.name+' is empty')
    const key=Buffer.from(pixels).toString('base64')
    assert.ok(!images.has(key),item.name+' reuses another outfit icon')
    images.add(key)
  }
})
