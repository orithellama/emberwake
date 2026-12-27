import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {region} from '../public/world.js'
import {surveys} from '../public/starfields.js'
import {planetSeed} from '../public/frontier.js'
import {habitat,speciesHP} from '../public/frontier-ecology.js'
import {roaming} from '../public/roaming-species.js'
import {frontierSprite} from '../public/art/frontier-fauna.js'
import {byId} from '../public/catalogue.js'
import {wikiArt} from '../public/wiki-art.js'
import {fieldJobs} from '../public/field-jobs.js'

const visit=world=>{
  const frontier=world>=4?world-4:undefined
  const r=world<4?world:surveys[frontier].palette
  const seed=world<4?413:planetSeed(413,frontier)
  return new Game({...newGame(seed),frontier,r})
}

function patrol(g,start){
  const {seed,r,frontier}=g.s
  for(let k=0;k<48;k++){
    const i=Math.round((start+.75)*Math.cos(k*Math.PI/24)),j=Math.round((start+.75)*Math.sin(k*Math.PI/24))
    const z=region(seed,r,i,j,frontier)
    const profile=habitat(z).find(e=>e.shape==='roamer')
    if(!profile)continue
    const enemy=g.at(i,j).objects.find(o=>o.native===profile)
    if(enemy)return {i,j,enemy,preview:speciesHP(z,profile)}
  }
  assert.fail('Missing patrol on '+g.w.name+' at radius '+start)
}

test('every world has progressively tougher roaming enemies and matching previews outside safe areas',()=>{
  const found=new Set()
  for(let world=0;world<20;world++){
    const g=visit(world)
    for(const z of [g.zone,g.at(...g.goals.city),g.at(...g.goals.village),g.at(...g.goals.cave,'cave')]){
      assert.ok(!z.objects.some(o=>o.native?.shape==='roamer'))
    }
    for(const [start,hp] of [[3,100],[5,300],[8,600],[12,1200],[18,1550],[26,2125]]){
      const {enemy,preview}=patrol(g,start),e=enemy.native
      assert.equal(enemy.max,hp)
      assert.equal(preview,hp)
      assert.ok(!enemy.boss&&!enemy.champion&&!e.lair)
      assert.equal(e.world,world)
      const page=byId.get('creature-'+e.id)
      assert.equal(page.name,e.name)
      if(start<18)assert.equal(page.stats.HP,hp)
      found.add(e.name)
    }
    const {i,j}=patrol(g,8)
    g.jump(i,j)
    const target=g.zone.objects.find(o=>o.native?.shape==='roamer')
    g.defeat(target)
    assert.match(fieldJobs(g)[1].steps[0][0],/1\//)
    assert.equal(g.s.changes[target.id].returnAt,g.s.huntTime+300)
  }
  assert.equal(found.size,80)
})

test('a visible shield only reduces physical strikes during the attack warning',()=>{
  const g=visit(0)
  const e={native:roaming[0][2],kind:'sporecap',x:0,y:0,hp:600,max:600}
  function hit(style,state){
    const before=e.hp
    e.state=state
    g.hit(e,100,style,'arc')
    return before-e.hp
  }
  assert.equal(hit('sword','windup'),65)
  assert.equal(hit('gun','windup'),65)
  assert.equal(hit('staff','windup'),100)
  assert.equal(hit('sword','wait'),100)
  e.stunned=1
  assert.equal(hit('sword','windup'),100)
})

test('all roaming species have distinct cached sprites, attack poses and correct bestiary art',t=>{
  const old=globalThis.document
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document})
  globalThis.document={createElement(){
    const canvas={pixels:[]}
    canvas.getContext=()=>({
      fillRect(x,y){canvas.pixels.push([x,y,this.fillStyle])},
      drawImage(image){canvas.source=image}
    })
    return canvas
  }}
  const art=new Set()
  for(const e of roaming.flat()){
    const sprite=frontierSprite(e,2)
    assert.ok(sprite.pixels.length>140)
    assert.equal(sprite,frontierSprite(e,2))
    assert.notDeepEqual(frontierSprite(e,2,1,'windup').pixels,sprite.pixels)
    const card=byId.get('creature-'+e.id)
    assert.equal(wikiArt(...card.art.slice(1)).source,sprite)
    art.add(JSON.stringify(sprite.pixels))
  }
  assert.equal(art.size,80)
})
