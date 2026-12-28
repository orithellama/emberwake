import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {continent} from '../public/art/continents.js'
import {puddleAt} from '../public/art/environment.js'
import {weather,nearbyWater} from '../public/climate.js'
import {unlock,mix,step} from '../public/sound.js'

function rightFoot(game){
  const steps=[]
  game.emit=(event,value)=>{if(event==='step')steps.push(value)}
  game.stride=15.99
  game.foot=0
  game.tick(1/120,1,0)
  assert.equal(steps.length,1)
  return steps[0]
}

test('four kinds of water have distinct step cues while retaining the same wading rules',()=>{
  const game=new Game(newGame(413))
  const speeds=[]
  for(const [kind,i,x,y] of [['river',4,-88,-204],['lake',0,64,44],['stream',4,-56,-148],['sea',6,264,-156]]){
    game.jump(i,0,x,y)
    game.zone.objects=[]
    const cue=rightFoot(game)
    assert.equal(game.ground,'water')
    assert.equal(cue.surface,'water')
    assert.equal(cue.water,kind)
    assert.equal(nearbyWater(game),kind)
    assert.equal(game.fx.find(o=>o.surface).water,kind)
    assert.equal(game.wet,5)
    speeds.push(cue.speed)
  }
  assert.ok(Math.max(...speeds)-Math.min(...speeds)<1e-8)
})

test('shore ambience reaches dry banks and fades out indoors',()=>{
  const g=new Game(newGame(413))
  g.jump(0,0,62,31)
  assert.notEqual(g.ground,'water')
  assert.equal(nearbyWater(g),'lake')
  g.jump(0,0,62,31,'room-inn')
  assert.equal(nearbyWater(g),'')
})

test('a boot splashes only where rain has left a visible puddle without slowing the player',t=>{
  const before=globalThis.document
  globalThis.document={createElement(){return {getContext(){return {
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},fillRect(){}
  }}}}}
  t.after(()=>{if(before)globalThis.document=before;else delete globalThis.document})
  const game=new Game(newGame(413))
  const {s,zone}=game
  zone.objects=[]
  continent(zone)
  s.minutes=590
  while(weather(s)!=='rain'&&s.minutes<9000)s.minutes+=90
  let pool
  for(let x=-170;!pool&&x<170;x+=3)for(let y=-106;!pool&&y<106;y++){
    if(puddleAt(zone,x,y,game))pool={x,y:y+3}
  }
  assert.ok(pool)
  Object.assign(s,pool)
  const wet=rightFoot(game)
  assert.equal(wet.water,'puddle')
  assert.notEqual(wet.surface,'water')
  assert.equal(game.wet,3)
  Object.assign(s,pool,{minutes:480})
  const dry=rightFoot(game)
  assert.equal(dry.water,'')
  assert.equal(dry.surface,wet.surface)
  assert.equal(dry.speed,wet.speed)
})

test('water effects use distinct short envelopes and obey mute',t=>{
  const before=globalThis.window
  t.after(()=>{if(before)globalThis.window=before;else delete globalThis.window})
  t.mock.method(globalThis,'fetch',async()=>({ok:false}))
  const lengths=[]
  const param={setValueAtTime(){},setTargetAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},cancelScheduledValues(){}}
  function node(){
    let start=0
    return {frequency:param,Q:param,gain:param,connect(){},disconnect(){},start(t){start=t},
      stop(t){if(t!=null)lengths.push(Math.round((t-start)*1000));this.onended?.()}}
  }
  globalThis.window={AudioContext:class{
    currentTime=1
    sampleRate=8000
    state='running'
    createGain=node
    createBufferSource=node
    createOscillator=node
    createBiquadFilter=node
    createBuffer(){return {getChannelData:()=>new Float32Array(8000)}}
    async suspend(){}
  }}
  unlock()
  const profiles=new Set()
  for(const water of ['lake','river','sea','stream','puddle']){
    step(water==='puddle'?'dirt':'water',0,1,water)
    assert.ok(lengths.length>0&&lengths.length<=6)
    assert.ok(lengths.every(n=>n>0&&n<500))
    profiles.add(lengths.splice(0).join(','))
  }
  assert.equal(profiles.size,5)
  step('stone')
  const boot=lengths.splice(0)
  step('stone',0,1,'',{mounted:true})
  assert.notDeepEqual(lengths.splice(0),boot)
  step('stone',0,1,'',{wet:3})
  assert.equal(lengths.splice(0).length,boot.length+2)
  mix(true,false,0,false,0)
  step('water',1,1,'sea')
  assert.equal(lengths.length,0)
})
