import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {guard} from '../public/adventure.js'
import {heroMotion,monsterMotion,paintDefeat} from '../public/art/motion.js'
import {actor} from '../public/art/actors.js'
import {steer} from '../public/enemies.js'
import {windUp,impact} from '../public/bosses.js'
import {monsters} from '../public/world.js'

const courier=g=>heroMotion(g,{x:0,y:0})
test('the two-foot cycle follows distance and stays in sync in shallows and at a run',()=>{
  const g=new Game(newGame(420))
  assert.equal(courier(g).pose,'idle:sword')
  g.time=11
  assert.equal(courier(g).pose,'stretch:sword')
  g.walking=true
  for(let i=0;i<12;i++){
    g.stride=(i%6)*16/6
    g.foot=i<6?0:1
    assert.equal(courier(g).f,i)
  }
  g.running=true
  assert.equal(courier(g).pose,'run:sword')
  Object.defineProperty(g,'ground',{value:'water'})
  assert.equal(courier(g).pose,'wade:sword')
  g.walking=false
  assert.equal(courier(g).pose,'soak:sword')
  g.angling={start:g.time,key:g.zone.key,ttl:.55}
  assert.equal(courier(g).pose,'cast:hands')
  g.angling.reel=true
  assert.equal(courier(g).pose,'reel:hands')
  g.gesture('axe',null,.36)
  assert.equal(courier(g).pose,'strike:axe')
  g.dodge()
  assert.equal(courier(g).pose,'roll')
  g.time+=2;g.dash=0
  assert.equal(courier(g).pose,'soak:sword')
})

test('chained cuts and recovery do not change combat timing or persist in saves',()=>{
  const g=new Game(newGame(420))
  const e=g.zone.objects.find(e=>e.kind==='slime')
  Object.assign(e,{x:g.s.x,y:g.s.y-14,hp:999})
  for(const pose of ['strike','return','thrust','strike']){
    const hp=e.hp
    g.attack(e)
    assert.ok(e.hp<hp)
    assert.equal(g.cd,.31)
    assert.equal(courier(g).pose,pose+':sword')
    assert.equal(courier(g).dir,2)
    g.time+=.31;g.cd=0
  }
  g.special()
  assert.equal(courier(g).pose,'special:sword')
  g.time+=1
  assert.ok(guard(g))
  assert.equal(courier(g).pose,'brace:shield')
  g.face=[0,-1];g.hurt=0
  const hp=g.s.hp
  g.takeHit(3,e)
  assert.equal(g.s.hp,hp)
  assert.equal(courier(g).pose,'parry:shield')
  g.time+=.5;g.hurt=0
  g.takeHit(3,e)
  assert.equal(courier(g).pose,'hurt:sword')
  assert.ok(g.s.hp<hp)
  assert.equal(g.s.swing,undefined)
})

test('windup and recovery track the AI clock, including boss warning duration',()=>{
  const g=new Game(newGame(420))
  const o=g.zone.objects.find(e=>e.kind==='slime')
  const read=()=>monsterMotion(g,{x:0,y:0,o},1)
  Object.assign(o,{x:g.s.x+12,y:g.s.y,alert:20,ready:0})
  steer(g,o,1/60)
  assert.deepEqual(read(),{dir:1,pose:'windup',f:0})
  g.time=o.until*.51
  assert.equal(read().f,6)
  g.time=o.until
  steer(g,o,1/60)
  assert.equal(read().pose,'rush')
  g.time=o.until+.01
  steer(g,o,1/60)
  assert.equal(read().pose,'land')
  g.time+=.5
  o.hit=.16
  assert.equal(read().pose,'hit')
  o.hit=0;o.stunned=.2
  assert.equal(read().pose,'stun')
  o.kind='guardian';o.boss=true;o.stage=3;o.stunned=0
  windUp(g,o)
  o.warning.life=o.warning.ttl*.2
  assert.equal(read().f,9)
  o.warning.life=0
  impact(g,o)
  assert.equal(read().pose,'land')
})

// Record the pixel drawing commands, including nested hand/body canvases.
test('sprite cels are distinct and all rendered actor coordinates are finite',t=>{
  const old=globalThis.document
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document})
  globalThis.document={createElement(){
    let hash=0
    const record=(...args)=>{
      for(const arg of args){
        assert.ok(Number.isFinite(arg))
        hash=(Math.imul(hash,31)+arg)|0
      }
    }
    const c={
      get hash(){return hash},
      getContext(){return c},
      fillRect:record,clearRect:record,rotate:record,translate:record,
      drawImage(src,...args){record(src.hash,...args)},
      save(){},restore(){}
    }
    return c
  }}
  for(const pose of ['walk:sword','run:axe','wade:pick','strike:sword','return:sword','thrust:sword','strike:gun','strike:bow','strike:axe','strike:pick','strike:staff','special:staff','roll']){
    const hashes=new Set()
    for(let f=0;f<12;f++)hashes.add(actor('hero',1,f,1,pose).hash)
    assert.ok(hashes.size>=6,pose+' had only '+hashes.size+' distinct cels')
  }
  for(const kind of monsters){
    for(const pose of ['windup','rush','hit','stun','land']){
      const sprites=Array.from({length:12},(_,i)=>actor(kind,1,i,3,pose))
      assert.ok(new Set(sprites.map(s=>s.hash)).size>=3,kind+' '+pose)
    }
    const ctx=document.createElement('canvas'),sprite=actor(kind)
    for(const p of [0,.25,.5,.8,1])paintDefeat(ctx,sprite,{defeat:kind,dir:3},120,142,p)
  }
})

test('boots plant against travel and attack silhouettes retain a full outline',t=>{
  const old=globalThis.document
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document})
  // Replay 1:1 native pixel layers so the tests see the final silhouette.
  globalThis.document={createElement(){
    return {
      pixels:new Map(),
      getContext(){return this},
      fillRect(x,y,w,h){
        for(let i=0;i<w;i++)for(let j=0;j<h;j++)this.pixels.set((y+j)*this.width+x+i,this.fillStyle)
      },
      drawImage(src,x,y){
        for(const [i,tint] of src.pixels){
          const u=x+i%src.width,v=y+Math.floor(i/src.width)
          this.pixels.set(v*this.width+u,tint)
        }
      }
    }
  }}
  function sole(action,f){
    const c=actor('hero',1,f,1,action+':sword')
    return [...c.pixels].filter(([i,tint])=>Math.floor(i/c.width)===c.height-3&&tint==='#17152e')
      .map(([i])=>i%c.width)
  }
  for(const start of [0,6]){
    const steps=Array.from({length:6},(_,i)=>sole('walk',start+i))
    assert.ok(steps.every(s=>s.length))
    assert.ok(steps.slice(1).every((s,i)=>Math.max(...s)<Math.max(...steps[i])))
    assert.ok(sole('run',start).length)
    assert.equal(sole('run',start+5).length,0)
  }
  for(const pose of ['strike:sword','return:sword','special:sword','thrust:sword','strike:axe',
    'strike:pick','strike:bow','strike:staff','strike:gun','special:staff','special:gun']){
    for(let dir=0;dir<4;dir++)for(let f=0;f<12;f++){
      const {pixels,width:w,height:h}=actor('hero',1,f,dir,pose)
      for(const [i,tint] of pixels){
        if(i%w===0||i%w===w-1||i>=w*(h-1))assert.equal(tint,'#251933',pose+' clipped at '+dir+'/'+f)
      }
    }
  }
})
