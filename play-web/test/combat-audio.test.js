import test from 'node:test'
import assert from 'node:assert/strict'
import {combatSound} from '../public/combat-audio.js'
import {advanceShots} from '../public/combat.js'
import {disciplines,equipArt} from '../public/disciplines.js'
import {Game,newGame} from '../public/game.js'
import {W,H} from '../public/world.js'
import {ambience,mix,play,unlock} from '../public/sound.js'

test('every weapon and spell rank has distinct, bounded release and impact layers',t=>{
  // Hold pitch jitter and particle spacing constant to compare the designs.
  t.mock.method(Math,'random',()=>.5)
  function signature(cue){
    const layers=[]
    combatSound(cue,(...params)=>layers.push(params))
    assert.ok(layers.length>0&&layers.length<=12,cue.combat)
    for(const [type,from,to,length,level,delay,rise] of layers){
      assert.ok(['noise','sine','triangle'].includes(type))
      assert.ok(from>0&&to>0&&level>0&&level<.5)
      assert.ok(rise>0&&rise<length&&length<1&&delay>=0)
    }
    return JSON.stringify(layers)
  }
  const seen=new Set()
  for(const art of [...Object.values(disciplines).flat(),{id:'axe'},{id:'pick'}]){
    const cue={combat:art.school||art.id,rank:art.rank}
    for(const hit of [false,true]){
      const sound=signature({...cue,hit})
      assert.ok(!seen.has(sound),art.id)
      seen.add(sound)
      if(art.school)assert.notEqual(signature({...cue,hit,wand:true}),sound)
    }
    assert.notEqual(signature({...cue,special:true}),signature(cue))
  }
})

function encounter(){
  const cues=[]
  const game=new Game(newGame(10),(type,value)=>{
    if(type==='sound'&&value.combat)cues.push(value)
  })
  const foe={kind:'slime',hp:500,max:500,x:70,y:0}
  game.zone.objects=[foe]
  Object.assign(game.s,{x:0,y:0})
  return {game,foe,cues}
}

test('impact keeps the original spell after switching weapons, and misses stay silent',()=>{
  const {game,foe,cues}=encounter()
  equipArt(game.s,'staff','air')
  game.attack(foe)
  equipArt(game.s,'sword','sword')
  advanceShots(game,.01)
  assert.deepEqual(cues.map(c=>c.combat),['air'])
  advanceShots(game,.15)
  assert.ok(foe.hp<500)
  assert.deepEqual(cues[1],{...cues[0],hit:true,side:1})
  game.cd=0
  game.attack()
  assert.deepEqual(cues.map(c=>c.combat),['air','air','sword'])
  assert.equal(cues[2].hit,undefined)
})

test('a melee volley has one impact even when multiple enemies take damage',()=>{
  const {game,foe,cues}=encounter()
  foe.x=18
  const other={...foe,y:6}
  game.zone.objects.push(other)
  game.special()
  assert.ok(foe.hp<500&&other.hp<500)
  assert.equal(cues.length,2)
  assert.ok(cues.every(c=>c.special&&c.combat==='sword'))
  assert.equal(cues[1].hit,true)
})

test('moving behind cavern rock blocks the projectile and its impact sound',()=>{
  const {game,foe,cues}=encounter()
  const stride=W/4+1
  const field=new Float32Array(stride*(H/4+1)).fill(20)
  // A solid wall at x=40, entirely below the original line of fire.
  for(let y=H/8+2;y<=H/4;y++)field[y*stride+W/8+10]=-20
  game.zone.cavern={field}
  equipArt(game.s,'gun','gun')
  game.attack(foe)
  advanceShots(game,.01)
  const shot=game.fx.find(f=>f.shot)
  assert.ok(shot.life>0)
  foe.y=40
  advanceShots(game,.5)
  assert.equal(shot.life,0)
  assert.equal(foe.hp,500)
  assert.equal(cues.length,1)
})

test('underwater and cave soundscapes share two loops and respect pause and mute',t=>{
  const previous=globalThis.window
  t.after(()=>{if(previous)globalThis.window=previous;else delete globalThis.window})
  t.mock.method(globalThis,'fetch',async()=>({ok:false}))
  let loops=0,voices=0
  const param={setValueAtTime(){},setTargetAtTime(){},linearRampToValueAtTime(){},
    exponentialRampToValueAtTime(){},cancelScheduledValues(){}}
  const node=()=>({frequency:param,gain:param,Q:param,connect(){},disconnect(){},
    start(){if(this.loop)loops++;else voices++},stop(){this.onended?.()}})
  const context={state:'running',sampleRate:8000,currentTime:0,
    createGain:node,createOscillator:node,createBiquadFilter:node,createBufferSource:node,
    createBuffer:(_,n)=>({getChannelData:()=>new Float32Array(n)}),async suspend(){}}
  globalThis.window={AudioContext:class{constructor(){return context}}}
  unlock()
  for(const motif of ['roots','kiln','shards','void','sand','reef']){
    const before=voices
    const cavern={motif,depth:5}
    ambience('cave',0,'',cavern)
    context.currentTime++
    ambience('cave',1,'',cavern)
    assert.ok(voices>before,motif)
  }
  const before=voices
  ambience('rain',0,'sea',null,{sub:true,paused:true,air:10})
  assert.equal(voices,before)
  ambience('rain',0,'sea',null,{sub:true,air:10})
  assert.equal(voices,before+2)
  assert.equal(loops,2)
  mix(true,false,0,false,0)
  context.currentTime+=10
  ambience('rain',0,'sea',null,{sub:true,air:5})
  play('sonar')
  play({combat:'water'})
  assert.equal(voices,before+2)
})
