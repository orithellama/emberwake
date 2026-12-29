import test from 'node:test'
import assert from 'node:assert/strict'
import {conditions,weatherLayers} from '../public/forecast.js'
import {weatherFX} from '../public/climate.js'
import {daylight} from '../public/art/lighting.js'
import {flurry,stormSky,weatherStrikes} from '../public/art/weather.js'

function brush(){
  const stack=[]
  return {
    pixels:[],layers:[],globalAlpha:1,
    save(){stack.push(this.globalAlpha)},
    restore(){this.globalAlpha=stack.pop()},
    fillRect(x,y,w,h){
      assert.ok([x,y,w,h].every(Number.isInteger))
      assert.ok(this.globalAlpha>=0&&this.globalAlpha<=1)
      this.pixels.push([x,y,w,h,this.fillStyle,this.globalAlpha])
    },
    drawImage(image,...args){
      assert.ok(args.every(Number.isInteger))
      assert.ok(this.globalAlpha>=0&&this.globalAlpha<=1)
      this.layers.push({image,args,opacity:this.globalAlpha})
    }
  }
}
function sprites(t){
  const before=globalThis.document
  globalThis.document={createElement(){return {getContext:brush}}}
  t.after(()=>{if(before)globalThis.document=before;else delete globalThis.document})
}

test('only forecast lightning lights up an electrical storm, with a stable branching shape',()=>{
  const flash={id:17,age:.06,x:.5}
  const paint=(storm,lightning,still=false)=>{
    const g=brush()
    stormSky(g,520,320,45,{storm,lightning,intensity:1,opacity:1},3,still)
    return g.pixels
  }
  assert.deepEqual(paint('Thunderstorm',null),[])
  assert.deepEqual(paint('',flash),[])
  assert.deepEqual(paint('Thunderstorm',{...flash,age:.6}),[])
  assert.deepEqual(paint('Ion storm',flash,true),[])
  const cloud=paint('Thunderstorm',flash)
  assert.ok(cloud.some(p=>p[4]==='#ffffff'))
  assert.ok(cloud.some(p=>p[4]==='#c4eaff'))
  assert.ok(paint('Ion storm',flash).some(p=>p[4]==='#8efffe'))
  const late=paint('Thunderstorm',{...flash,age:.15})
  assert.deepEqual(late.map(p=>p.slice(0,5)),cloud.map(p=>p.slice(0,5)))
  assert.ok(late.every((p,i)=>p[5]<cloud[i][5]))
})

test('storm impacts terminate at the world target and reduced motion leaves a ground marker',()=>{
  const paint=(weatherImpact,still=false)=>{
    const g=brush()
    const fx={weatherImpact,x:40,y:-10,life:.35,ttl:.42}
    weatherStrikes(g,[fx],520,320,100,120,2,still)
    return g.pixels
  }
  for(const storm of ['Thunderstorm','Ion storm','Solar flare']){
    const dots=paint(storm)
    assert.ok(dots.some(([x,y,w])=>x===137&&y===110&&w===7))
    assert.ok(dots.some(([,y])=>y<=0))
    const reduced=paint(storm,true)
    assert.ok(reduced.length>0&&reduced.every(([,y])=>y>=100))
  }
  assert.deepEqual(paint('Gale'),[])
  assert.ok(paint('Solar flare').some(([x,y,w,h])=>x===139&&y===0&&w===3&&h===110))
})

function sample(frontier,match){
  const s={seed:413,r:0,frontier,i:0,j:0,x:0,y:0}
  for(let i=0;i<160;i++){
    s.minutes=540+i*360
    const current=conditions(s)
    s.minutes+=2*(current.start+10)
    if(match(conditions(s)))return s
  }
  assert.fail('No matching forecast on '+frontier)
}
function draw(s,q=2){
  const g=brush()
  weatherFX(g,{s,zone:null,time:4.2},520,320,q)
  assert.equal(g.globalAlpha,1)
  return g
}

test('rain density and length scale with intensity, crossfades respect layer opacity',()=>{
  const quiet=sample(6,c=>c.sky==='rain'&&c.intensity<.33)
  const heavy=sample(6,c=>c.sky==='rain'&&c.intensity>.88&&!c.lightning)
  const frame=draw(heavy)
  assert.ok(frame.pixels.length>draw(quiet).pixels.length*2)
  assert.ok(frame.pixels.length>draw(heavy,1).pixels.length)
  assert.deepEqual(frame.pixels,draw(heavy).pixels)
  const boundary={...quiet,minutes:900}
  const layers=weatherLayers(boundary)
  assert.deepEqual(layers.map(l=>l.opacity),[.5,.5])
  assert.ok(draw(boundary).pixels.every(p=>p[5]<=.5))
})

test('solar curtains and airborne dust use cached native art and scale with quality',t=>{
  sprites(t)
  for(const [frontier,storm] of [[10,'Solar flare'],[2,'Dust storm']]){
    const s=sample(frontier,c=>c.storm===storm)
    const a=draw(s,3),b=draw(s,3)
    assert.ok(a.layers.length>draw(s,1).layers.length)
    assert.ok(a.layers.every(({image},i)=>image===b.layers[i].image))
  }
})

test('sunlight, dust and solar curtains ease through the start and end of a storm',t=>{
  sprites(t)
  for(const frontier of [2,10]){
    const s=sample(frontier,c=>!!c.storm)
    const start=s.minutes-20,end=start+conditions(s).duration*2
    const at=minutes=>({...s,minutes})
    for(const time of [start,end]){
      const before=at(time-.001),after=at(time+.001)
      assert.notEqual(conditions(before).storm,conditions(after).storm)
      assert.ok(Math.abs(daylight(before).exposure-daylight(after).exposure)<.001)
      const a=draw(before).layers,b=draw(after).layers
      assert.ok(a.length>0&&a.length===b.length)
      // Banks can move one whole pixel into the clear area around the player.
      assert.ok(a.every((p,i)=>Math.abs(p.opacity-b[i].opacity)<.01))
    }
    assert.equal(conditions(at(start-38)).surge,0)
    assert.equal(conditions(s).surge,1)
    assert.equal(conditions(at(end+38)).surge,0)
  }
})

test('blizzard drift and streaks follow the regional wind and fade with their layer',()=>{
  const grain={x:.5,y:.5,depth:.84,phase:0,turn:0}
  const paint=(direction,opacity)=>{
    const g=brush(),game={s:{x:0,y:0},zone:{objects:[]}}
    const layer={storm:'Blizzard',direction,opacity,intensity:1,wind:1,drift:20*direction}
    flurry(g,game,200,200,0,0,0,[grain],1,0,false,layer)
    return g.pixels
  }
  const [left,trailLeft]=paint(-1,1),[right,trailRight]=paint(1,.5)
  assert.ok(left[0]<100&&right[0]>100)
  assert.equal(trailLeft[0],left[0])
  assert.equal(trailRight[0]+trailRight[2],right[0])
  assert.equal(right[5],left[5]/2)
})

test('reduced motion keeps the rain still and omits forecast flashes',async t=>{
  const before=globalThis.matchMedia
  globalThis.matchMedia=()=>({matches:true})
  t.after(()=>{if(before)globalThis.matchMedia=before;else delete globalThis.matchMedia})
  const {weatherFX:still}=await import('../public/climate.js?weather-still')
  const s=sample(15,c=>c.storm==='Ion storm')
  for(let i=0;i<150;i++,s.minutes+=.2)if(conditions(s).lightning?.age<.28)break
  assert.ok(conditions(s).lightning?.age<.28)
  const render=time=>{
    const g=brush()
    still(g,{s,time},520,320,3)
    return g.pixels
  }
  const frozen=render(1)
  assert.ok(frozen.length>1)
  assert.deepEqual(frozen,render(5))
  assert.ok(!frozen.some(p=>p[4]==='#fbffff'))
  assert.ok(draw(s,3).pixels.some(p=>p[4]==='#fbffff'))
})
