import test from 'node:test'
import assert from 'node:assert/strict'
import {region,W,H} from '../public/world.js'
import {tradeRoad,mapMaterial,onRoute,riverDepth,bridgeHeight} from '../public/art/continents.js'

test('the harbor river is continuous but distant drainage basins leave long dry passes',()=>{
  const z=region(413,0,0,0)
  let longest=0,dry=0,total=0
  for(let b=-4;b<=4;b++){
    let run=0
    for(let x=-4*W;x<=4*W;x+=56){
      let wet=false
      for(let d=-H/2;d<=H/2;d+=11){
        const material=mapMaterial(z,x,b*2*H-H/2+d,true)
        if(material==='wood'||/river|sea|lake/.test(material)){wet=true;break}
      }
      if(!b)assert.ok(wet,'harbor river at '+x)
      else total++
      if(wet)run=0
      else{
        dry++
        longest=Math.max(longest,++run)
      }
    }
  }
  assert.ok(longest*56>3*W)
  assert.ok(dry/total>.4&&dry/total<.85)
})

test('the same trade network joins curved ridge roads across dry ground and actual bridge decks',()=>{
  const z=region(413,0,0,0)
  const {crossings,ridge}=tradeRoad(z)
  let passes=0,decks=0,bend=0
  for(let b=-6;b<=6;b++){
    for(let x=-6*W;x<6*W;x+=11){
      const y=ridge(x,b)
      assert.ok(onRoute(z,x,y))
      assert.equal(riverDepth(z,x,y),0)
      bend=Math.max(bend,Math.abs(y-b*2*H-H/2))
    }
    for(const c of crossings(-4*W,4*W,b)){
      if(c.dry)passes++
      else decks++
      assert.equal(bridgeHeight(z,c.x,c.y),c.dry?0:6)
      for(let k=-48;k<=48;k+=4){
        assert.equal(riverDepth(z,c.x,c.y+k),0)
        assert.equal(mapMaterial(z,c.x,c.y+k)==='wood',!c.dry)
        assert.ok(onRoute(z,c.x,c.y+k))
      }
    }
  }
  assert.ok(passes>5&&decks>5&&bend>120)
})
