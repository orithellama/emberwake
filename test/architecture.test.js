import test from 'node:test'
import assert from 'node:assert/strict'
import {scenery} from '../public/art/scenery.js'

// Record the same horizontal runs the sprite canvas draws. No browser or
// snapshot files are needed to catch flickering roofs and duplicate facades.
class PixelCanvas{
  getContext(){
    const {width,height}=this
    const data=this.data=new Uint32Array(width*height)
    return {fillRect(x,y,w,h){
      assert.match(this.fillStyle,/^#[a-f0-9]{6}$/i)
      const color=parseInt(this.fillStyle.slice(1),16)
      for(let j=0;j<h;j++)data.fill(color,(y+j)*width+x,(y+j)*width+x+w)
    }}
  }
}

test('every town facade has distinct realm art, a fixed footprint and stable animated frames',t=>{
  const previous=globalThis.document
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document})
  globalThis.document={createElement:()=>new PixelCanvas()}
  for(const [kind,width,height] of [['house',65,72],['market',61,53],['tower',64,98]]){
    const sprites=new Set()
    for(let realm=0;realm<4;realm++)for(let v=0;v<4;v++){
      const a=scenery(kind,v,realm,0),b=scenery(kind,v,realm,1)
      const label=kind+' '+realm+'/'+v
      assert.deepEqual([a.width,a.height,b.width,b.height],[width,height,width,height],label)
      const key=Buffer.from(a.data.buffer).toString('base64')
      assert.ok(!sprites.has(key),label)
      sprites.add(key)
      const changes=a.data.reduce((n,p,i)=>n+(p!==b.data[i]),0)
      assert.ok(changes>0&&changes<width*height*.02,label)
      assert.deepEqual(scenery(kind,v,realm,2).data,a.data,label)
      if(kind!=='market'){
        const x=kind==='house'?20:32
        assert.ok(a.data[(height-5)*width+x],label+' entrance')
      }
    }
  }
})
