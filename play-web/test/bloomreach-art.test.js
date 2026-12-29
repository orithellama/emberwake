import test from 'node:test'
import assert from 'node:assert/strict'
import {bloomEnemies} from '../public/bloomreach-enemies.js'
import {actor} from '../public/art/actors.js'
import {monsterMotion} from '../public/art/motion.js'
import {wikiArt} from '../public/wiki-art.js'

class Sprite{
  getContext(){
    this.pixels=new Uint32Array(this.width*this.height)
    return this
  }
  fillRect(x,y,w,h){
    assert.match(this.fillStyle,/^#[a-f0-9]{6}$/i)
    for(let i=0;i<w;i++)for(let j=0;j<h;j++){
      this.pixels[(y+j)*this.width+x+i]=parseInt(this.fillStyle.slice(1),16)
    }
  }
  key(){return Buffer.from(this.pixels.buffer).toString('base64')}
}

test('Bloomreach patrols each have twelve distinct cels and matching fieldbook artwork',t=>{
  const old=globalThis.document
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document})
  globalThis.document={createElement:()=>new Sprite()}
  const seen=new Set()
  for(const kind of Object.keys(bloomEnemies)){
    assert.equal(wikiArt(kind).key(),actor(kind,0,1).key(),kind)
    for(let f=0;f<12;f++){
      const a=actor(kind,0,f,1,'patrol'),b=actor(kind,0,f,3,'patrol')
      assert.ok(!seen.has(a.key()),kind+' patrol '+f)
      seen.add(a.key())
      for(let y=0;y<a.height;y++)for(let x=0;x<a.width;x++){
        const p=a.pixels[y*a.width+x]
        assert.equal(p,b.pixels[(y+1)*a.width-1-x],kind+' facing')
        if(!x||!y||x===a.width-1||y===a.height-1){
          assert.ok(!p||p===0x251933,kind+' clipped at '+x+','+y)
        }
      }
    }
  }
})

test('stationary bursts show the impact and recovery before patrol resumes',()=>{
  for(const kind of ['sporecap','mossguard']){
    const item={o:{kind,state:'wait',recovery:5},x:100}
    assert.equal(monsterMotion({time:5.1},item,1).pose,'rush')
    assert.equal(monsterMotion({time:5.6},item,1).pose,'land')
    assert.equal(monsterMotion({time:6},item,1).pose,'patrol')
    assert.equal(item.x,100)
  }
})
