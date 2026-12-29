import test from 'node:test'
import assert from 'node:assert/strict'

// Track the actual envelopes sent to Web Audio, with a separate graph for
// each case. Complete short voices immediately so test time can jump ahead.
async function weatherGraph(t){
  const loops=[],voices=[]
  const param=()=>({
    setTargetAtTime(n){assert.ok(Number.isFinite(n));this.target=n},
    setValueAtTime(n){this.first=n},
    linearRampToValueAtTime(n){assert.ok(n>0&&n<=.5);this.peak=n},
    exponentialRampToValueAtTime(n){assert.ok(n>0)},
    cancelScheduledValues(){}
  })
  const node=()=>({
    Q:param(),frequency:param(),gain:param(),pan:param(),
    connect(dest){this.to=dest},
    disconnect(){},
    start(time,offset=0){assert.ok(offset>=0);this.startTime=time;if(this.loop)loops.push(this)},
    stop(time){
      if(time!=null){
        const filter=this.buffer?this.to:this
        const duration=time-this.startTime
        assert.ok(duration>0&&duration<=1)
        voices.push({pitch:filter.frequency.first,duration,side:filter.to.to?.pan?.value})
      }
      this.onended?.()
    }
  })
  const ctx={
    state:'running',sampleRate:8000,currentTime:0,
    createGain:node,createBiquadFilter:node,createBufferSource:node,createOscillator:node,createStereoPanner:node,
    createBuffer:(_,n)=>({getChannelData:()=>new Float32Array(n)}),async suspend(){},async resume(){}
  }
  const previous=globalThis.window
  t.after(()=>{if(previous)globalThis.window=previous;else delete globalThis.window})
  t.mock.method(globalThis,'fetch',async()=>({ok:false}))
  t.mock.method(Math,'random',()=>.5)
  globalThis.window={AudioContext:class{constructor(){return ctx}}}
  const {unlock,mix,ambience,play}=await import('../public/sound.js?test='+encodeURIComponent(t.name))
  unlock()
  function tick(change={},kind='wind',dive=null,water=''){
    const conditions={sky:kind,wind:.12,intensity:.3,direction:1,effect:'plain',storm:'',...change}
    ambience(kind,ctx.currentTime,water,null,dive,null,{seed:42},conditions)
    ctx.currentTime+=.25
  }
  return {tick,ctx,mix,play,voices,loops}
}

test('wind direction, gusts and rain intensity reshape the same two loops',async t=>{
  const {tick,loops,voices}=await weatherGraph(t)
  tick({intensity:.1},'rain')
  const [low,high]=loops.map(source=>source.to.to)
  const drizzle=high.gain.target,calm=low.gain.target
  assert.ok(low.to.pan.target>0)
  assert.equal(voices.length,0)
  tick({wind:1,intensity:1,direction:-1,storm:'Thunderstorm'},'rain')
  assert.ok(low.to.pan.target<0)
  assert.ok(high.gain.target>drizzle*3)
  assert.ok(low.gain.target>calm*3)
  assert.ok(voices.length>0)
  tick({intensity:.1},'mist')
  assert.ok(high.gain.target<drizzle)
  tick({},'off',null,'stream')
  assert.equal(low.gain.target,0)
  assert.equal(high.gain.target,0)
  assert.equal(loops.length,2)
})

test('distant thunder follows each visible flash once, on its side of the screen',async t=>{
  const {tick,voices}=await weatherGraph(t)
  const flash=(age,id=0,x=.15)=>tick({storm:'Thunderstorm',lightning:{id,age,x}},'rain')
  for(let i=0;i<10;i++)tick({storm:'Thunderstorm'},'rain')
  flash(0)
  flash(.25)
  flash(.5)
  assert.equal(voices.length,0)
  flash(.75)
  assert.ok(voices.length>0&&voices[0].side<0)
  const once=voices.length
  for(let i=4;i<12;i++)flash(i/4)
  assert.equal(voices.length,once)
  flash(.25,1,.88)
  flash(1,1,.88)
  assert.equal(voices.length,once*2)
  assert.ok(voices[once].side>0)
})

test('surface accents and ground strikes are distinct and stay silent below water, indoors and on pause',async t=>{
  const {tick,ctx,play,mix,voices,loops}=await weatherGraph(t)
  const signatures=new Set()
  const record=()=>{
    assert.ok(voices.length>0&&voices.length<=7)
    signatures.add(voices.splice(0).map(v=>v.pitch).join(','))
  }
  for(const effect of ['dust','solar','electric','toxic','sea','frost','ember']){
    ctx.currentTime+=10
    tick({effect})
    record()
  }
  for(const name of ['stormWarning','thunder','solarFlare','iceStorm','dustStorm','cinderStorm','gale']){
    play(name)
    record()
  }
  assert.equal(signatures.size,14)
  const storm={effect:'electric',lightning:{id:0,age:.75,x:0},wind:1,intensity:1}
  for(const [kind,dive] of [['rain',{sub:true,paused:true}],['cave'],['off']]){
    ctx.currentTime+=10
    tick(storm,kind,dive)
    play('thunder')
  }
  tick()
  for(const muted of [true,false]){
    mix(muted,!muted,0,false,0)
    ctx.currentTime+=10
    tick(storm,'rain')
    play('stormWarning')
    play('gale')
  }
  assert.equal(voices.length,0)
  assert.equal(loops.length,2)
})
