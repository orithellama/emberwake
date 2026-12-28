import test from 'node:test'
import assert from 'node:assert/strict'
import {scenery} from '../public/art/scenery.js'
import {biomeSprite} from '../public/art/biome-sprites.js'
import {movingTree,shakingLeaves} from '../public/art/lighting.js'
import {oreMotion,harvestFX} from '../public/art/harvest-motion.js'
import {raw,rawId} from '../public/harvests.js'
import {surveys} from '../public/starfields.js'

function capture(t){
  const old=globalThis.document
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document})
  globalThis.document={createElement(){
    const canvas={pixels:[],layers:[]}
    canvas.getContext=()=>({
      fillRect(...rect){canvas.pixels.push([...rect,this.fillStyle])},
      drawImage(...args){canvas.layers.push(args)},
      save(){},restore(){},translate(){},scale(){}
    })
    return canvas
  }}
}

test('Bloomreach canopies and outcrops keep their footprint, regional colors and cache',t=>{
  capture(t)
  const habitats=['meadow','forest','wetlands','rainforest','elfwood','tundra','highlands','coast','desert']
  for(const kind of ['tree','rock'])for(let v=0;v<4;v++){
    const source=scenery(kind,v),forms=new Set(),zone={r:0}
    for(const habitat of habitats){
      const obj={kind,v,habitat}
      const image=biomeSprite(source,obj,zone)
      assert.equal(image,biomeSprite(source,obj,zone,3))
      assert.equal(source.width,image.width)
      assert.equal(source.height,image.height)
      assert.ok(image.pixels.length>100)
      assert.ok(image.pixels.every(([x,y,,,c])=>Number.isInteger(x)&&Number.isInteger(y)&&/^#[\da-f]{6}$/i.test(c)))
      forms.add(JSON.stringify(image.pixels))
    }
    assert.equal(forms.size,habitats.length)
  }
  const rock=scenery('rock')
  const stones=surveys.map((_,frontier)=>JSON.stringify(biomeSprite(rock,{kind:'rock'},{r:0,frontier}).pixels))
  assert.equal(new Set(stones).size,surveys.length)
})

test('the canopy moves independently of the feet with bounded cels',t=>{
  capture(t)
  const src=scenery('tree'),tree={x:7,y:13,v:0,habitat:'wetlands'}
  assert.equal(movingTree(src,tree,1,'wind',1),src)
  const frames=new Set()
  for(let i=0;i<1800;i++)frames.add(movingTree(src,tree,i/30,'wind',3))
  assert.ok(frames.size>6&&frames.size<=21)
  for(const image of frames)if(image!==src){
    const last=image.layers.at(-1)
    assert.equal(Math.abs(last[5]),0)
    assert.equal(last[6]+last[8],src.height)
  }
  const fx=document.createElement('canvas')
  shakingLeaves(fx.getContext('2d'),5,8,{image:src,o:{...tree,shake:1},cell:{r:0}},.9,3)
  assert.ok(fx.pixels.length)
})

test('ore catches light, fractures in stages and breaks into local fragments',t=>{
  capture(t)
  const src=scenery('ore'),o={x:0,y:0}
  const frames=new Set()
  for(let i=0;i<256;i++)frames.add(oreMotion(src,o,i/14,3))
  assert.equal(frames.size,9)
  assert.equal(oreMotion(src,o,0,1),src)
  const first=oreMotion(src,{...o,cuts:1},.2,3)
  const last=oreMotion(src,{...o,cuts:2},.2,3)
  assert.ok(last.pixels.length>first.pixels.length&&first.pixels.length>0)
  assert.equal(oreMotion(src,{...o,cuts:1},3,1),first)
  const ore={r:0,frontier:15}
  const draw=breaking=>{
    const canvas=document.createElement('canvas')
    harvestFX(canvas.getContext('2d'),35,50,{ore,side:-1,breaking},.56,3)
    return canvas.pixels
  }
  const hit=draw(false),shatter=draw(true)
  assert.ok(shatter.length>hit.length)
  assert.ok(shatter.some(([, , , ,color])=>color===raw[rawId(ore,'ore')].color))
})
