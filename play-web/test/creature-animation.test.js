import test from 'node:test'
import assert from 'node:assert/strict'
import {actor} from '../public/art/actors.js'
import {monsterMotion,paintDefeat} from '../public/art/motion.js'
import {frontierSprite} from '../public/art/frontier-fauna.js'
import {guardianSprite} from '../public/art/guardians.js'
import {storyBosses} from '../public/bosses.js'
import {wildlife} from '../public/wildlife.js'
import {frontierPacks,cavePacks} from '../public/frontier-ecology.js'
import {roaming} from '../public/roaming-species.js'

test('grounded enemy foot cycles follow distance and stop when the camera moves past',()=>{
  for(const steps of [6,30,60]){
    const o={kind:'tuskboar',x:0,y:0,phase:0}
    const read=(time,x=0)=>monsterMotion({time},{o,x,y:0},1)
    assert.equal(read(0).f,0)
    for(let i=1;i<=steps;i++){
      o.x=8.5*i/steps
      read(i/steps)
    }
    assert.deepEqual(read(1),{pose:'patrol',dir:1,f:6})
    assert.equal(read(1.25,120).pose,'idle')
    assert.equal(read(1.26,120).f,read(1.26,220).f)
    assert.deepEqual(o,{kind:'tuskboar',x:8.5,y:0,phase:0})
  }
  const o={kind:'bat',x:0,y:0}
  const wing=time=>monsterMotion({time},{o,x:0,y:0},1)
  assert.notEqual(wing(0).f,wing(.3).f)
  assert.equal(wing(.6).pose,'patrol')
})

class Canvas {
  getContext(){return this}
  fillRect(x,y,w,h){
    if(this.globalCompositeOperation==='source-atop')this.flashes=(this.flashes||0)+1
    else if(w===1&&h===1&&this.fillStyle!=='#251933'&&(!x||!y||x===this.width-1||y===this.height-1))this.cut=[x,y]
    this.count=(this.count||0)+1
  }
  drawImage(sprite){this.cut=sprite.cut}
}
function sprites(t){
  const old=globalThis.document
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document})
  globalThis.document={createElement:()=>new Canvas()}
}

test('paws, horns and wings stay inside the pixel outline through the attack cycle',t=>{
  sprites(t)
  const shapes=new Map()
  for(const species of [...wildlife.flat(),...roaming.flat(),...frontierPacks.flat(),...cavePacks]){
    const id=species.shape+'/'+species.form
    if(!shapes.has(id))shapes.set(id,species)
  }
  const enemies=['slime','bat','demon','wraith','crawler','hellBeast','thornling','mossguard','sporecap','tuskboar','reedstalker','duskwing',...shapes.values()]
  for(const enemy of enemies)for(const pose of ['patrol','windup','rush','land']){
    for(let i=0;i<12;i++){
      const image=typeof enemy==='string'?actor(enemy,0,i,1,pose):frontierSprite(enemy,i,1,pose)
      assert.equal(image.cut,undefined,(enemy.name||enemy)+' '+pose+' '+i)
    }
  }
})

test('veteran markings and hit cels are cached without changing the ordinary creature',t=>{
  sprites(t)
  const normal=wildlife[0][0],veteran={...normal,skin:normal,veteran:4}
  const base=frontierSprite(normal),elite=frontierSprite(veteran)
  assert.ok(elite.count>base.count)
  assert.equal(frontierSprite(veteran),elite)
  assert.equal(frontierSprite(normal),base)
  for(const profile of Object.values(storyBosses)){
    const neutral=guardianSprite(profile,2)
    const hit=guardianSprite(profile,2,1,'hit')
    assert.ok(hit.flashes>0)
    assert.equal(neutral.flashes,undefined)
    assert.equal(guardianSprite(profile,2,1,'hit'),hit)
  }
})

test('aerial and grounded defeats have distinct trajectories and bounded fragment counts',()=>{
  const scatter=(native,p)=>{
    const draws=[]
    const g={save(){},restore(){},rotate(){},translate(){},fillRect(){},
      drawImage(_, ...args){draws.push(args)}}
    paintDefeat(g,{width:110,height:114},{defeat:'demon',dir:1,native},20,30,p)
    return draws
  }
  const grounded={lair:true},flying={lair:true,flies:true}
  const dust=scatter(grounded,.5)
  assert.ok(dust.length>0&&dust.length<=144)
  assert.notDeepEqual(dust,scatter(flying,.5))
  for(const o of [grounded,flying])assert.equal(scatter(o,1).length,0)
})
