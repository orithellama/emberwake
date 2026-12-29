import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {surveys} from '../public/starfields.js'
import {W,H} from '../public/world.js'
import {biomeSprite} from '../public/art/biome-sprites.js'
import {streets} from '../public/art/streets.js'
import {footfalls} from '../public/art/footfalls.js'
import {mistBanks,flurry} from '../public/art/weather.js'
import {veil} from '../public/high-country.js'

function brush(){
  return {
    dots:[],layers:[],globalAlpha:1,
    fillRect(x,y,w,h){
      assert.ok([x,y,w,h].every(Number.isInteger))
      this.dots.push([x,y,w,h,this.fillStyle,this.globalAlpha])
    },
    drawImage(src,...args){this.layers.push({src,args,alpha:this.globalAlpha})},
    save(){},restore(){}
  }
}
function sprites(t){
  const before=globalThis.document
  t.after(()=>{if(before)globalThis.document=before;else delete globalThis.document})
  globalThis.document={createElement(){
    const ctx=brush()
    return {ctx,getContext:()=>ctx}
  }}
}

test('all landing worlds have distinct cached gates with a clear central passage and unchanged walking surfaces',t=>{
  sprites(t)
  const gates=new Set(),styles=new Set()
  const worlds=[0,1,2,3].map(r=>({r})).concat(surveys.map(({palette:r},frontier)=>({r,frontier})))
  for(const spec of worlds){
    const z=new Game(Object.assign(newGame(413),spec)).zone
    const gate=z.objects.find(o=>o.kind==='gate')
    const src={width:83,height:66}
    const art=biomeSprite(src,gate,z)
    styles.add(z.portStyle)
    assert.equal(art,biomeSprite(src,gate,z,4))
    assert.deepEqual([art.width,art.height],[83,66])
    assert.ok(art.ctx.dots.length>900)
    assert.ok(art.ctx.dots.every(([x,y])=>y<40||Math.abs(x-41)>14))
    gates.add(JSON.stringify(art.ctx.dots))
    const plain=new Uint8Array(W*H),inlaid=new Uint8Array(W*H)
    const pixels=new Uint32Array(W*H)
    streets(pixels,{...z,portStyle:undefined},plain)
    const before=pixels.slice()
    streets(pixels,z,inlaid)
    assert.deepEqual(plain,inlaid)
    assert.ok(pixels.some((value,i)=>value!==before[i]))
    assert.ok(pixels.every((value,i)=>value===before[i]||inlaid[i]===255))
  }
  assert.equal(styles.size,11)
  assert.equal(gates.size,worlds.length)
})

test('boot and hoof impressions turn with the traveller, fade and leave water ripples clear of the snow palette',()=>{
  const paint=changes=>{
    const g=brush()
    const step={surface:'snow',dx:1,dy:0,foot:1,x:60,y:70,ttl:6,life:5,...changes}
    footfalls(g,[step],0,0,160,120,2)
    return g.dots
  }
  const boot=paint({})
  assert.ok(boot.length>10)
  assert.notDeepEqual(boot,paint({dx:0,dy:-1}))
  assert.notDeepEqual(boot,paint({mounted:true}))
  assert.ok(paint({life:.5})[0][5]<boot[0][5])
  const blue=new Set(boot.map(dot=>dot[4]))
  assert.ok(paint({surface:'water',water:'river'}).every(dot=>!blue.has(dot[4])))
  assert.equal(paint({x:-44}).length,0)
})

test('mist follows the camera, uses cached layers and thins around a lantern',t=>{
  sprites(t)
  const mist=(light,x=0)=>{
    const g=brush()
    mistBanks(g,{s:{r:3,adventure:{light}}},512,288,11,x,0,3,0,'mist')
    return g.layers
  }
  const a=mist(''),b=mist('lantern')
  assert.equal(a.length,26)
  assert.ok(a.every(({src},i)=>src===b[i].src))
  assert.ok(a.every(({alpha},i)=>alpha>=b[i].alpha))
  assert.ok(a.some(({alpha},i)=>alpha>b[i].alpha))
  assert.notDeepEqual(a[0].args,mist('',32)[0].args)
})

test('snow fades over a lit fire and dusk cools the highland veil without hiding the player',()=>{
  const game={s:{x:0,y:0,adventure:{}},zone:{objects:[],biome:'tundra'},time:1}
  const snow=()=>{
    const g=brush()
    flurry(g,game,200,200,0,0,0,[{x:.5,y:.5,depth:.5,turn:.5,phase:0}],1,0,false)
    return g.dots[0]
  }
  const [x,y,,,,alpha]=snow()
  game.zone.objects.push({kind:'fire',x:x-100,y:y-106+7})
  assert.equal(snow()[5],0)
  game.zone.objects[0].gone=true
  assert.equal(snow()[5],alpha)
  function tint(night){
    const g=brush(),stops=[]
    g.createRadialGradient=()=>({addColorStop:(t,c)=>stops.push(c)})
    veil(g,game,200,200,100,100,night,'snow')
    return stops
  }
  assert.match(tint(1)[0],/,0\)$/)
  assert.notDeepEqual(tint(1),tint(0))
})
