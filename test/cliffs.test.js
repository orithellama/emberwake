import test from 'node:test'
import assert from 'node:assert/strict'
import {cliffColors,cliffInk} from '../public/art/cliffs.js'

function pixel({height,back=height,middle=back,kind=1,x=4,y=0,path=28}){
  const a={height},g={height:middle}
  return cliffInk(413,x,y,kind,height,back,path,.2,.05,a,a,a,a,0,0,g,g)
}

test('flat plateaus keep their soil while successive stone faces get biome-specific caps',()=>{
  assert.equal(pixel({height:-.42}),-1)
  assert.equal(pixel({height:.14}),-1)
  assert.equal(pixel({height:.37}),-1)
  for(const height of [.012,.252,.492]){
    const grass=pixel({height}),snow=pixel({height,kind:7})
    assert.ok(grass>=216&&grass<224)
    assert.ok(snow>=232&&snow<240)
  }
})

test('each road stair has separate riser, tread, edge and highlight pixels',()=>{
  const drop={height:-.084,back:.098,path:-6}
  const stair=Array.from({length:5},(_,i)=>pixel({...drop,y:i-7}))
  assert.equal(new Set(stair).size,5)
  assert.ok(stair.every(ink=>ink>=208&&ink<216))
  assert.notEqual(pixel({...drop,path:-1}),pixel(drop))
  assert.equal(pixel({height:.14,path:-6}),-1)
})

test('small outcrops stay attached to their intermediate ledge even between two lower samples',()=>{
  const dip={height:-.093,back:-.045}
  assert.equal(pixel(dip),-1)
  assert.ok(pixel({...dip,middle:.13})>=144)
})

test('hand-painted cliff textures stay inside the reserved palette across negative coordinates',()=>{
  const palette=cliffColors.flatMap(row=>row.split(' '))
  assert.equal(palette.length,104)
  assert.ok(palette.every(hex=>/^[0-9a-f]{6}$/.test(hex)))
  for(let kind=0;kind<8;kind++){
    const colors=new Set()
    for(let x=-45;x<0;x++)for(let y=-30;y<0;y++){
      const ink=pixel({kind,height:-.11,back:.1,x,y})
      assert.ok(Number.isInteger(ink)&&ink>=144&&ink<144+palette.length)
      colors.add(ink)
    }
    assert.ok(colors.size>=5)
  }
})
