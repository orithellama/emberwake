import test from 'node:test'
import assert from 'node:assert/strict'
import {dressCitizens,speakerFor} from '../public/cultures.js'
import {islandTowns} from '../public/island-towns.js'
import {portrait} from '../public/art/portraits.js'
import {townSprite} from '../public/art/town-life.js'
import {biomeSprite} from '../public/art/biome-sprites.js'

function canvases(t){
  const previous=globalThis.document
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document})
  globalThis.document={createElement(){
    const pixels=[],layers=[]
    return {pixels,layers,style:{},setAttribute(){},append(child){this.firstChild=child},getContext(){
      return {
        fillRect(x,y,w,h){pixels.push([x,y,this.fillStyle])},
        drawImage(...args){layers.push(args)},
        createImageData(w,h){return {data:new Uint8ClampedArray(4*w*h)}},
        putImageData({data}){pixels.push(...data)}
      }
    }}
  }}
}

test('offshore residents keep their identities while walking, working and speaking',t=>{
  canvases(t)
  const bodies=new Set(),faces=new Set()
  for(const folk of Object.keys(islandTowns)){
    const person={kind:'villager',resident:1}
    dressCitizens({folk,seed:24,i:0,j:1,r:0,objects:[person]})
    const frame=f=>townSprite({width:24,height:30},person,{s:{minutes:720}},f)
    const still=frame(0)
    assert.ok(still===frame(0))
    assert.deepEqual([still.width,still.height],[24,30])
    bodies.add(still.pixels.map(([x,y])=>y*24+x).join())
    faces.add(portrait(speakerFor(person,'villager'),false).firstChild.pixels.join())
    person.activity='Mending tools'
    assert.ok(frame(0).layers[0][0]===still)
    person.walking=true
    person.facing=3
    assert.notDeepEqual(frame(1).pixels,frame(3).pixels)
    person.facing=2
    assert.notDeepEqual(frame(0).pixels,still.pixels)
  }
  assert.equal(bodies.size,4)
  assert.equal(faces.size,4)
})

test('island skylines replace the roofs and keep shop entrances in place',t=>{
  canvases(t)
  for(const [kind,width,height,y] of [['market',61,53,23],['bank',65,64,27],['inn',89,94,41],['gate',83,66]]){
    const source={width,height},shapes=new Set()
    for(const folk of Object.keys(islandTowns)){
      const scene={r:0,folk}
      const img=biomeSprite(source,{kind},scene,0)
      assert.ok(img===biomeSprite(source,{kind,folk},{r:0},4))
      assert.ok(source===biomeSprite(source,{kind},{...scene,inside:true},0))
      assert.deepEqual([img.width,img.height],[width,height])
      if(y){
        assert.deepEqual(img.layers[0],[source,0,y,width,height-y,0,y,width,height-y])
        shapes.add(img.layers[1][0].pixels.map(([x,y])=>y*width+x).join())
      }else shapes.add(img.pixels.join())
    }
    assert.equal(shapes.size,4,kind)
  }
})
