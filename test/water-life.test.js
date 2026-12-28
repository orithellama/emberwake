import test from 'node:test'
import assert from 'node:assert/strict'
import {W,H,generate} from '../public/world.js'
import {continent,landscape,surfacePalette,waterStart} from '../public/art/continents.js'
import {paintEnvironment} from '../public/art/environment.js'
import {waterLight} from '../public/art/water-life.js'

function scene(t,i,j){
  const before=globalThis.document
  globalThis.document={createElement:()=>({getContext(){return {
    canvas:this,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},fillRect(){}
  }}})}
  t.after(()=>{if(before)globalThis.document=before
    else delete globalThis.document})
  const s={seed:413,r:0,i,j,x:0,y:0,inside:'',continent:true,minutes:480}
  const zone=generate(s.seed,s.r,i,j,'',true,landscape)
  continent(zone)
  return {s,zone,time:4}
}

function draw(game,q=3,player=true){
  const marks=[],beams=[]
  const g={save(){},restore(){},
    fillRect(...args){marks.push([this.fillStyle,...args,this.globalAlpha])},
    drawImage(src,sx,sy,sw,sh,x,y,w,h){
      if(h!==1)return
      assert.ok(sx>=0&&sx+sw<=src.width&&sy>=0&&sy+sh<=src.height)
      beams.push([sx,sy,x,y,w])
    }}
  paintEnvironment(g,game,W,H,W/2,H/2,player?[{o:{kind:'hero'}}]:[],q,'clear')
  return {marks,beams}
}

test('refracted light, fish, flowers and the tideline stay inside painted water and clear of bridge planks',t=>{
  const game=scene(t,3,0)
  const ink=surfacePalette(game.zone)
  function check(x,y,w,h){
    for(let u=x;u<x+w;u++)for(let v=y;v<y+h;v++){
      assert.ok(u>=0&&v>=0&&u<W&&v<H)
      assert.equal(ink[u+v*W]&248,waterStart)
    }
  }
  const first=draw(game)
  assert.deepEqual(first,draw(game))
  assert.ok(first.beams.length)
  for(const color of ['#ffba65','#16444e','#cefff5'])assert.ok(first.marks.some(a=>a[0]===color),color)
  const light=draw(game,1)
  assert.equal(light.beams.length,0)
  assert.ok(light.marks.some(a=>a[0]==='#ffba65'))
  for(let frame=0;frame<12;frame++){
    game.time+=.45
    const {marks,beams}=draw(game)
    for(const [,,x,y,w] of beams)check(x,y,w,1)
    for(const [color,x,y,w,h] of marks)if(['#ffba65','#092447','#16444e','#cefff5'].includes(color))check(x,y,w,h)
    assert.notDeepEqual(beams,first.beams)
  }
})

test('wake responds to heading, skiff and landing without leaving a trail in flight',t=>{
  const game=scene(t,3,3)
  Object.assign(game.s,{x:92,y:145})
  Object.assign(game,{ground:'water',walking:true,face:[1,0]})
  const wake=(player=true)=>draw(game,1,player).marks.filter(([color])=>color==='#cefff5'||color==='#0c4562')
  const east=wake()
  assert.ok(east.length>wake(false).length+10)
  game.face=[-1,0]
  assert.notDeepEqual(east,wake())
  game.s.frontier=0
  assert.ok(wake().length>east.length)
  game.dash=.3
  game.motion={id:'jump'}
  assert.deepEqual(wake(),wake(false))
  game.dash=0
  assert.ok(wake().length>wake(false).length)
  assert.ok(!draw(game,1,false).marks.some(([color])=>color==='#0c4562'))
})

test('refracted light tracks a pan between animation ticks and refreshes on a tile or quality change',t=>{
  scene(t,3,0)
  let renders=0
  const cache={surface:{clearRect(){renders++},drawImage(){},canvas:{}}}
  const calls=[]
  const g={drawImage(_,x,y){calls.push([x,y])}}
  const tile={l:0,b:0,data:{waves:[1],sites:{edge:[]},ink:new Uint8Array(W*H)}}
  const view={t:1,cx:0,cy:0,q:2,w:200,h:100,kind:'clear'}
  const draw=()=>waterLight(g,view,[tile],()=>[0,10],cache)
  draw()
  view.cx+=3;view.cy-=1;tile.l-=3;tile.b+=1
  draw()
  assert.equal(renders,1)
  assert.deepEqual(calls[1],[calls[0][0]-3,calls[0][1]+1])
  view.t+=.1;draw()
  tile.data={...tile.data};draw()
  view.q=3;draw()
  assert.equal(renders,4)
  view.q=1;draw()
  assert.equal(calls.length,5)
})
