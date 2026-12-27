import test from 'node:test'
import assert from 'node:assert/strict'
import {drawPlanet,drawAscent} from '../public/art/ascent.js'

function context(canvas){
  const calls=[]
  const record=(operation,...args)=>{
    assert.ok(args.every(Number.isFinite),operation)
    calls.push([operation,...args])
  }
  return {
    canvas,calls,
    save(){},restore(){},clearRect(){},fillRect(){},
    drawImage(image,...args){
      record('image',image.width,image.height,...args)
      if(image.pixels)this.pixels=image.pixels
    },
    translate(...args){record('origin',...args)},
    rotate(...args){record('angle',...args)},
    scale(...args){record('scale',...args)},
    createLinearGradient(){return {addColorStop(t){assert.ok(t>=0&&t<=1)}}},
    createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},
    putImageData(image,x,y,u,v,w,h){
      const data=new Uint32Array(image.data.buffer)
      canvas.pixels=new Uint32Array(w*h)
      for(let row=0;row<h;row++)canvas.pixels.set(data.subarray(row*canvas.width,row*canvas.width+w),row*w)
    },
  }
}
test.before(()=>{
  globalThis.document={createElement(){return {getContext(){return this.ctx??=context(this)}}}}
})
test.after(()=>{delete globalThis.document})

test('planets are seeded, rotate through a fixed terminator and crop to the viewport',()=>{
  const g=context({width:120,height:120})
  const render=(r,time,seed)=>{
    drawPlanet(g,60,60,45,r,time,seed)
    return g.pixels
  }
  const a=render(0,0,413)
  assert.equal(a[0]>>>24,0)
  assert.equal(a[50*102+50]>>>24,255)
  for(let r=1;r<=6;r++)assert.notDeepEqual(render(r,0,413),a)
  assert.notDeepEqual(render(0,0,780),a)
  assert.notDeepEqual(render(0,5,413),a)
  assert.deepEqual(render(0,0,413),a)
  drawPlanet(g,60,900,855,0,0,413)
  assert.ok(g.pixels.length<=120*120)
  assert.ok(g.pixels.some(x=>(x>>>24)===0)&&g.pixels.some(x=>(x>>>24)===255))
  const n=g.calls.length
  drawPlanet(g,-800,-800,60)
  assert.equal(g.calls.length,n)
})

test('the hull lifts off its ground anchor, retracts gear and centers at the flight scale on both routes',()=>{
  const ground={width:428,height:238}
  const g=context(ground)
  for(const descending of [false,true]){
    for(const altitude of [0,.12,.2,.31,.43,.58,.75,.9,1]){
      g.calls.length=0
      drawAscent(g,{altitude,descending,ground,x:117,y:158,reduced:true,shipIndex:descending?3:0})
      const origin=g.calls.find(c=>c[0]==='origin')
      const ship=g.calls.find(c=>c[0]==='image'&&c[1]===86&&c[2]===72)
      assert.ok(ship)
      if(altitude===0)assert.deepEqual(origin,['origin',117,122])
      if(altitude===.12)assert.deepEqual(origin,['origin',117,107])
      if(altitude===1){
        assert.deepEqual(origin,['origin',214,119])
        assert.equal(ship.at(-2),41)
        const planet=g.calls.find(c=>c[0]==='image'&&c.length===11)
        assert.equal(planet.at(-4)+planet.at(-2)/2,128)
        assert.equal(planet.at(-3)+planet.at(-1)/2,119)
      }
    }
  }
})
