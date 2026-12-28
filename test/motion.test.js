import {test} from 'node:test'
import {crc32} from 'node:zlib'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {guard,colors} from '../public/adventure.js'
import {heroMotion,heroPose,monsterMotion,paintDefeat} from '../public/art/motion.js'
import {courierFX,enemyFX,impactFX,bladeFX,burnFX} from '../public/art/battle.js'
import {projectile} from '../public/art/ballistics.js'
import {disciplines} from '../public/disciplines.js'
import {gearCount,gearInfo} from '../public/gear.js'
import {regalia,regaliaGear} from '../public/regalia.js'
import {actor} from '../public/art/actors.js'
import {steer} from '../public/enemies.js'
import {windUp,impact} from '../public/bosses.js'
import {monsters} from '../public/world.js'

const courier=g=>heroMotion(g,{x:0,y:0})
test('the offhand follows equipped shield material, selected bow, wand, staff and guard',()=>{
  const g=new Game(newGame(111))
  const {s}=g
  const items=Array.from({length:gearCount},(_,id)=>gearInfo(id))
  const shield=items.find(item=>item.slot==='shield')
  s.armory.equipped.shield=shield.id
  s.slot=6;s.gear.bow=1;s.mastery.gun=1200;s.arts.bow='crossbow'
  const suffix='|shield,'+[shield.material,shield.tier,shield.rune].join(',')
  assert.equal(courier(g).pose,'idle:crossbow'+suffix)
  s.arts.bow='bow'
  assert.equal(courier(g).pose,'idle:bow'+suffix)
  g.swing={tool:'bow',weapon:'crossbow',start:0,ttl:1,dx:1,dy:0,dir:1}
  assert.equal(courier(g).pose,'strike:crossbow'+suffix)
  g.time=2;g.guardUntil=2.75
  assert.equal(courier(g).pose,'brace:shield'+suffix)
  g.time=3;s.slot=0;s.style='staff'
  assert.equal(courier(g).pose,'idle:staff'+suffix)
  delete s.armory.equipped.shield
  assert.equal(courier(g).pose,'idle:staff')
  const wand=items.find(item=>item.slot==='wand')
  s.armory.equipped.wand=wand.id
  assert.match(courier(g).pose,/^idle:wand\|weapon,/)
  s.slot=1
  g.swing={tool:'staff',weapon:'firewave',start:3,ttl:1,dx:1,dy:0,dir:1}
  assert.equal(courier(g).pose,heroPose(s,'strike','wand'))
  delete s.armory.equipped.wand
  assert.equal(courier(g).pose,'strike:staff')
})
test('Q draws only the active weapon from four assigned families',()=>{
  const g=new Game(newGame(111)),{s}=g
  const kit=['sword','gun','wand','bow'].map(slot=>regaliaGear.find(item=>item.slot===slot))
  s.armory.equipped=Object.fromEntries(kit.map(item=>[item.slot,item.id]))
  s.gear.bow=1
  s.mastery.sword=s.mastery.gun=1200
  Object.assign(s.arts,{sword:'saber',gun:'rifle',bow:'crossbow'})
  for(const [index,grip] of ['saber','rifle','wand','bow'].entries()){
    const pose='idle:'+grip+'|weapon,u'+kit[index].uniform
    assert.equal(heroPose(s),pose)
    assert.equal(courier(g).pose,pose)
    g.changeStyle()
  }
  assert.equal(courier(g).pose,'idle:saber|weapon,u'+kit[0].uniform)
  assert.equal(s.arts.bow,'crossbow')
})
test('ranged attacks keep the assigned grip and fire the selected technique',()=>{
  for(const [slot,technique,grip] of [
    ['bow','crossbow','bow'],['bow','longbow','longbow'],
    ['crossbow','bow','crossbow'],['crossbow','longbow','crossbow']
  ]){
    const g=new Game(newGame(111)),{s}=g
    const item=regaliaGear.find(o=>o.slot===slot)
    s.armory.equipped[slot]=item.id
    s.gear.bow=1;s.mastery.gun=1200;s.arts.bow=technique
    const enemy=g.zone.objects.find(o=>o.kind==='slime')
    Object.assign(enemy,{x:s.x+24,y:s.y,hp:5000,max:5000})
    const hand=':'+grip+'|weapon,u'+item.uniform
    g.selectStyle('bow')
    assert.equal(courier(g).pose,'idle'+hand)
    g.attack(enemy)
    assert.equal(g.swing.weapon,technique)
    assert.equal(courier(g).pose,'strike'+hand)
    g.time+=1
    g.special()
    assert.equal(g.swing.weapon,technique)
    assert.equal(courier(g).pose,'special'+hand)
  }
})
test('every forge design changes the worn sprite and pack upgrades show from the back',t=>{
  const previous=globalThis.document
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document})
  // Compare the composited colours. A checksum per sprite keeps the
  // memory cost small when rendering the complete wardrobe.
  const palette=new Map()
  class Sprite{
    getContext(){
      this.pixels=new Uint16Array(this.width*this.height)
      return this
    }
    fillRect(x,y,w,h){
      if(!palette.has(this.fillStyle)){
        assert.match(this.fillStyle,/^#[a-f0-9]{6}$/i)
        palette.set(this.fillStyle,palette.size+1)
      }
      for(let j=0;j<h;j++)this.pixels.fill(palette.get(this.fillStyle),(y+j)*this.width+x,(y+j)*this.width+x+w)
    }
    drawImage(image,x,y){
      const {pixels,width:w}=image
      for(let i=0;i<pixels.length;i++)if(pixels[i]){
        this.pixels[(y+Math.floor(i/w))*this.width+x+i%w]=pixels[i]
      }
    }
    key(){return crc32(new Uint8Array(this.pixels.buffer))}
  }
  globalThis.document={createElement:()=>new Sprite()}
  const s={armory:{},style:'sword',pack:{tier:0}}
  const wielded=new Set(['axe','pick','sword','staff','gun','wand','bow','crossbow'])
  const images=new Set()
  for(let id=0;id<gearCount;id++){
    const item=gearInfo(id),{slot}=item
    s.armory.equipped={[slot]:id}
    const pose=heroPose(s,'idle',wielded.has(slot)?slot:'sword')
    const image=actor('hero',0,0,0,pose)
    const key=image.key()
    assert.ok(!images.has(key),item.name+' repeated an earlier design')
    images.add(key)
  }
  for(const [action,dir,f] of [['idle',0,0],['walk',1,5],['idle',2,0],['strike',3,4],['roll',1,6]]){
    const uniforms=new Set()
    for(const {index,slot,name} of regalia){
      s.armory.equipped=Object.fromEntries(regaliaGear.filter(g=>g.uniform===index).map(g=>[g.slot,g.id]))
      const pose=heroPose(s,action,slot)
      assert.ok(pose.includes('|helmet,u'+index+'|armor,u'+index+'|legs,u'+index),name)
      const key=actor('hero',0,f,dir,pose).key()
      assert.ok(!uniforms.has(key),name+' repeated a '+action+' design')
      uniforms.add(key)
    }
  }
  s.adventure={outfit:'suit'}
  s.armory.equipped={helmet:regaliaGear[0].id}
  assert.equal(heroPose(s),'idle:sword|helmet,u0|armor,usuit|legs,usuit')
  s.adventure.outfit=null
  const packs=new Set()
  s.armory.equipped={}
  for(s.pack.tier=0;s.pack.tier<=6;s.pack.tier++){
    packs.add(actor('hero',0,0,2,heroPose(s)).key())
  }
  assert.equal(packs.size,7)
})
test('the three movement actions have independent poses and stop at the simulation deadline',()=>{
  for(const id of ['jump','roll','teleport']){
    const game={s:{x:35,y:90,dir:0,style:'sword'},time:2.5,gravity:1,
      motion:{id,start:2,ttl:1,x:10,y:90,dx:1,dy:0}}
    const item={x:35,y:90,footX:35,footY:90}
    const pose=heroMotion(game,item)
    assert.equal(pose.pose,id==='roll'?id:id+':sword')
    assert.equal(pose.f,6)
    assert.equal(pose.dir,1)
    assert.equal(item.y,90-({jump:18,roll:5,teleport:0})[id])
    assert.equal(game.s.y,item.footY)
    const draws=[]
    courierFX((...args)=>draws.push(args),()=>{},item,game,colors,2)
    if(id!=='jump')assert.ok(draws.length)
    for(const draw of draws)assert.ok(draw.slice(0,4).every(Number.isFinite))
    game.time=3
    assert.equal(courier(game).pose,'idle:sword')
  }
})

test('weapon releases, impacts and windup cues stay finite and distinct at all detail settings',()=>{
  const item={x:110,y:88,footX:110,footY:88}
  for(const q of [1,2,3]){
    const seen=new Set(),draws=[]
    const pixel=(x,y,w,h,c)=>{
      assert.ok([x,y,w,h].every(Number.isFinite)&&w>0&&h>0)
      assert.ok(c)
      draws.push([x,y,w,h,c])
    }
    const glow=(x,y,r,c)=>pixel(x,y,r,r,c)
    for(const [tool,arts] of Object.entries(disciplines))for(const art of arts){
      draws.length=0
      const element=art.element==='cycle'?'frost':art.element
      const cast={tool,art,weapon:art.id,element,color:colors[element]||'#ffcb60',special:true}
      const swing={...cast,dx:.6,dy:.8,start:2,ttl:1}
      for(const p of [0,.25,.5,.94]){
        courierFX(pixel,glow,item,{time:2+p,swing},colors,q)
        if(art.speed){
          projectile(pixel,glow,{dx:.6,dy:.8,shot:cast,ttl:1,life:1-p},110,88,2+p,q)
          impactFX(pixel,cast,110,88,p,q)
        }else bladeFX(pixel,{blade:art.id,special:false},112,88,84,85,p,q)
      }
      const signature=JSON.stringify(draws)
      assert.ok(!seen.has(signature),art.name)
      seen.add(signature)
    }
    const o={kind:'slime',state:'windup',aim:{x:1,y:0,length:30},windup:1,until:2}
    draws.length=0
    enemyFX(pixel,{...item,o},1.4,q)
    assert.ok(draws.some(([x])=>x>140))
  }
})
test('the crawler warns at the locked radius and lowers its claws after the slam',()=>{
  const o={crawler:true,state:'windup',windup:10,until:11.1,aim:{x:1,y:0,length:80,radius:34}}
  const item={o,x:20,y:50,footX:20,footY:50}
  for(const time of [10,10.5,11.08]){
    const pixels=[]
    enemyFX((...p)=>pixels.push(p),item,time,2)
    assert.ok(pixels.some(([x,y,w])=>x===66&&y===50&&w===68))
    assert.equal(monsterMotion({time},item,1).pose,'windup')
  }
  Object.assign(o,{state:'wait',recovery:11.1,burn:{remaining:1}})
  assert.equal(monsterMotion({time:11.2},item,1).pose,'rush')
  assert.equal(monsterMotion({time:11.5},item,1).pose,'land')
  const fire=t=>{
    const pixels=[]
    burnFX((...p)=>pixels.push(p),()=>{},item,t,2)
    return pixels
  }
  assert.notDeepEqual(fire(11.3),fire(11.5))
  assert.equal(o.burn.remaining,1)
})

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
  for(const pose of ['jump:sword','teleport:staff','walk:sword','run:axe','wade:pick','strike:sword','return:sword','thrust:sword','strike:gun','strike:bow','strike:axe','strike:pick','strike:staff','special:staff','roll']){
    const hashes=new Set()
    for(let f=0;f<12;f++)hashes.add(actor('hero',1,f,1,pose).hash)
    assert.ok(hashes.size>=6,pose+' had only '+hashes.size+' distinct cels')
  }
  for(const kind of [...monsters,'crawler']){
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
  const outfit='|pack,6|helmet,7,4,1|armor,11,4,3|boots,7,4,4|legs,7,4,2|ring,8,4,1|band,7,4,1|charm,7,4,1|shield,6,4,3|weapon,9,4,5'
  const geared=['sword','dagger','saber','staff','wand','bow','longbow','crossbow','gun','scattergun','rifle','axe','pick']
    .map(id=>'strike:'+id+outfit)
  for(const pose of [...geared,'jump:bow','jump:saber','strike:longbow','special:dagger','strike:rifle',
    'strike:sword','return:sword','special:sword','thrust:sword','strike:axe',
    'strike:pick','strike:bow','strike:staff','strike:gun','special:staff','special:gun',
    'strike:crossbow:shield:1','special:crossbow:shield:2','brace:shield:shield:7','parry:shield:shield:11',
    'jump:staff:shield:8','strike:staff:shield:10','special:staff:shield:4',
    'jump:wand:shield:8','strike:wand:shield:10','special:wand:shield:4']){
    for(let dir=0;dir<4;dir++)for(let f=0;f<12;f++){
      const {pixels,width:w,height:h}=actor('hero',1,f,dir,pose)
      for(const [i,tint] of pixels){
        if(i%w===0||i%w===w-1||i>=w*(h-1))assert.equal(tint,'#251933',pose+' clipped at '+dir+'/'+f)
      }
    }
  }
})
