import test from 'node:test'
import assert from 'node:assert/strict'
import { biomeSprite } from '../public/art/biome-sprites.js'
import { spriteSize } from '../public/art/footprints.js'
import { raw,rawId } from '../public/harvests.js'
import { surveys } from '../public/starfields.js'

function captureCanvas(t){
  const previous=globalThis.document
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document})
  globalThis.document={createElement(){
    const pixels=[]
    return {pixels,getContext(){
      return {fillRect(x,y){pixels.push([x,y,this.fillStyle])}}
    }}
  }}
}

const planets=[0,1,2,3].map(r=>({r})).concat(surveys.map(({palette:r},frontier)=>({r,frontier})))

test('ordinary resource art follows the harvested material and keeps its original footprint',t=>{
  captureCanvas(t)
  for(const kind of ['log','cactus','ore']){
    const [width,height]=spriteSize(kind)
    const src={width,height},o={kind,x:0,y:0,v:0}
    const designs=new Set()
    for(const z of planets){
      const frame=biomeSprite(src,o,z)
      assert.equal(frame,biomeSprite(src,o,z,4))
      assert.deepEqual([frame.width,frame.height],[width,height])
      assert.equal(biomeSprite(src,{...o,native:{kind}},z),src)
      assert.equal(biomeSprite(src,o,{...z,inside:'deep5'}),src)
      if(frame===src)continue
      assert.ok(frame.pixels.length>120)
      assert.ok(frame.pixels.every(([x,y,c])=>x>=0&&x<width&&y>=0&&y<height&&/^#[\da-f]{6}$/i.test(c)))
      const material=raw[rawId(z,kind)]
      if(material)assert.ok(frame.pixels.some(([, ,color])=>color===material.color),material.name)
      if(kind==='log')assert.equal(frame,biomeSprite(src,o,z,1))
      if(kind==='ore')assert.notDeepEqual(frame.pixels,biomeSprite(src,o,z,1).pixels)
      designs.add(JSON.stringify(frame.pixels))
    }
    assert.equal(designs.size,planets.length-1)
  }
})

test('Bloomreach keeps familiar orchard logs while alpine and elven wood retain local colors',t=>{
  captureCanvas(t)
  const src={width:26,height:16},z={r:0}
  const log=habitat=>biomeSprite(src,{kind:'log',habitat},z)
  assert.equal(log('meadow'),src)
  assert.notDeepEqual(log('tundra').pixels,log('elfwood').pixels)
  assert.equal(log('rainforest'),log('rainforest'))
})
