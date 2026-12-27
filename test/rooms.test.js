import test from 'node:test'
import assert from 'node:assert/strict'
import {room} from '../public/art/rooms.js'
import {shops} from '../public/districts.js'

test('every shop has a distinct inlaid floor, fixed south steps and looping light',t=>{
  const original=globalThis.document
  t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document})
  globalThis.document={createElement(){
    const pixels=new Uint32Array(342*234)
    return {pixels,getContext(){return this},fillRect(x,y,w,h){
      const color=parseInt(this.fillStyle.slice(1),16)
      for(let v=y;v<y+h;v++)pixels.fill(color,v*this.width+x,v*this.width+x+w)
    }}
  }}
  const crests=new Set()
  for(const kind of shops){
    const frame=room(kind),next=room(kind,0,1)
    assert.deepEqual([frame.width,frame.height],[342,234])
    assert.deepEqual(frame.pixels,room(kind,0,4).pixels)
    assert.notDeepEqual(frame.pixels,next.pixels)
    const crest=[]
    for(let y=129;y<160;y++)crest.push(...frame.pixels.subarray(y*342+154,y*342+188))
    assert.ok(new Set(crest).size>3,kind)
    crests.add(crest.join(','))
    for(let y=214;y<230;y++){
      const steps=y*342+158
      assert.deepEqual(frame.pixels.subarray(steps,steps+26),next.pixels.subarray(steps,steps+26))
      assert.ok(frame.pixels[steps]!==0x140e22,kind)
    }
  }
  assert.equal(crests.size,shops.length)
})
