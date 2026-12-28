import test from 'node:test'
import assert from 'node:assert/strict'
import {generate,W,H} from '../public/world.js'
import {weather,forecastMinutes} from '../public/climate.js'
import {paintEnvironment,puddleAt} from '../public/art/environment.js'
import {continent,landscape,surfacePalette,waterKind,waterStart} from '../public/art/continents.js'

function scene(t,i,j){
  const previous=globalThis.document
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document})
  globalThis.document={createElement(){return {getContext(){return {
    canvas:this,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},fillRect(){}
  }}}}}
  const s={seed:413,r:0,i,j,x:0,y:0,inside:'',continent:true,minutes:480}
  const zone=generate(s.seed,0,i,j,'',true,landscape)
  continent(zone)
  return {s,zone,time:3}
}

function paint(game,q=3,list=[]){
  const strokes=[],deposits=[],mirrors=[],plants=[]
  const g={
    save(){},restore(){},
    fillRect(x,y,w,h){strokes.push([this.fillStyle,x,y,w,h,this.globalAlpha])},
    drawImage(src,sx,sy,sw,sh,x,y,w,h){
      if(h===8)deposits.push([x+14,y+3,sx,sy])
      if(h===1)mirrors.push([x,y,w])
      if(h===12)plants.push({x,y,w,h,sx,sy,reed:sy>=12*3*12})
    },
  }
  paintEnvironment(g,game,W,H,W/2,H/2,list,q)
  return {strokes,deposits,mirrors,plants}
}

test('the complete swaying plant stamp stays on dry ground near banks, cliffs and bridges',t=>{
  const game=scene(t,-2,1),{zone,s}=game,ink=surfacePalette(zone)
  assert.ok(ink.some(c=>(c>>3)===12))
  assert.ok(ink.some(c=>c>=144&&c<248))
  const {plants}=paint(game),reed=plants.find(p=>p.reed)
  assert.ok(reed&&plants.some(p=>!p.reed))
  const roots=new Set()
  function check(p){
    const {x,y,w,h}=p
    assert.ok(x>=0&&y>=0&&x+w<=W&&y+h<=H)
    const id=x+y*W
    if(roots.has(id))return
    roots.add(id)
    for(let u=x;u<x+w;u++)for(let v=y;v<y+h;v++){
      const row=ink[u+v*W]>>3
      assert.ok(row<8||row===10||row>=14&&row<=17)
      assert.equal(puddleAt(zone,u-W/2,v-H/2,game),false)
    }
    if(p.reed){
      const u=x+8,v=y+11
      let bank=false
      for(let d=-14;d<=14;d++){
        if(u+d>=0&&u+d<W&&(ink[u+d+v*W]&248)===waterStart)bank=true
        if(v+d>=0&&v+d<H&&(ink[u+(v+d)*W]&248)===waterStart)bank=true
      }
      assert.ok(bank,'reed should be near the shoreline')
    }
  }
  // Fill all potential pools and push the same stalk first left, then right.
  for(let i=0;i<80;i++){
    s.minutes=600+i*forecastMinutes
    if(weather(s)==='rain')break
  }
  assert.equal(weather(s),'rain')
  const bends=new Set()
  for(const q of [1,2,3])for(const offset of [-2,2]){
    s.x=reed.x+8-W/2+offset;s.y=reed.y+11-H/2
    game.time+=.25
    const current=paint(game,q).plants
    current.forEach(check)
    bends.add(current.find(p=>p.x===reed.x&&p.y===reed.y).sx)
  }
  assert.ok(bends.size>1)
  assert.equal(roots.size,plants.length)
})

// Fixed seed 413. The sea and freshwater sources occupy separate regions.
const waters=[
  ['sea',3,3,92,145,'#174872'],
  ['lake',4,-2,67,65,'#aeedff'],
  ['river',1,2,0,-120,'#c2fff1'],
  ['stream',-3,0,-84,12,'#edfff9'],
]
for(const [kind,i,j,localX,localY,tint] of waters){
  test(kind+' motion is clipped to wet pixels on each graphics setting',t=>{
    const game=scene(t,i,j),ink=surfacePalette(game.zone)
    assert.equal(waterKind(game.zone,localX,localY),kind)
    for(const q of [1,2,3]){
      // Low omits the undercurrent shadow but retains the breaking crest.
      const color=q===1&&kind==='sea'?'#edfff9':tint
      const trace=()=>paint(game,q).strokes.filter(m=>m[0]===color&&
        waterKind(game.zone,m[1]-W/2,m[2]-H/2)===kind)
      const marks=trace()
      assert.ok(marks.length,kind+' quality '+q)
      let trails=0
      for(const [index,[,x,y,w,h,alpha]] of marks.entries()){
        assert.ok(x>=0&&y>=0&&x+w<=W&&y+h<=H)
        for(let u=x;u<x+w;u++)for(let v=y;v<y+h;v++)assert.equal(ink[v*W+u]&248,waterStart)
        if(kind==='river'&&w===4){
          // The dimmer second stroke of a current must trail its head to
          // the west, even on the opposite bank where the gradient flips.
          const tail=marks[index+1]
          if(tail?.[3]===2&&Math.abs(tail[5]/alpha-.54/.66)<1e-6){
            assert.ok(tail[1]<x)
            trails++
          }
        }
      }
      if(kind==='river')assert.ok(trails>5)
      game.time+=.5
      assert.notDeepEqual(trace(),marks)
    }
  })
}

test('on land, pools fill and dry, reflect a nearby sprite, and share their footprint with footsteps',t=>{
  const game=scene(t,0,0),{zone,s}=game
  let first
  for(let start=540;start<540+100*forecastMinutes;start+=forecastMinutes){
    s.minutes=start
    if(weather(s)==='rain'&&weather({...s,minutes:start-1})!=='rain'&&
        weather({...s,minutes:start+forecastMinutes})!=='rain'){first=start;break}
  }
  assert.ok(first)
  s.minutes=first+2
  const fresh=paint(game).deposits
  s.minutes=first+70
  const full=paint(game)
  assert.ok(full.deposits.length>fresh.length)
  assert.ok(full.strokes.some(([color])=>color==='#d5faff'))
  assert.deepEqual(paint(game,1).deposits,full.deposits)
  const wet=(x,y)=>puddleAt(zone,x-W/2,y-H/2,game)
  for(const [x,y] of full.deposits){
    assert.ok(wet(x,y))
    assert.equal(waterKind(zone,x-W/2,y-H/2),'')
  }
  const [x,y]=full.deposits.find(([x,y])=>x>40&&y>40&&x<W-40&&y<H-40)
  const sprite={o:{kind:'hero'},x,y:y-5,image:{width:28,height:32}}
  const mirror=paint(game,3,[sprite]).mirrors
  assert.ok(mirror.some(([a,b,w])=>a<=x&&a+w>x&&b===y))
  for(const [a,b,w] of mirror)for(let u=a;u<a+w;u++)
    assert.ok(wet(u,b)||waterKind(zone,u-W/2,b-H/2))
  s.minutes=first+forecastMinutes+13
  const after=paint(game)
  assert.ok(after.deposits.length>0&&after.deposits.length<full.deposits.length)
  assert.ok(!after.strokes.some(([color])=>color==='#d5faff'))
  s.minutes=first+forecastMinutes+30
  assert.equal(paint(game).deposits.length,0)
  assert.equal(wet(x,y),false)
})
