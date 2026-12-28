import test from 'node:test'
import assert from 'node:assert/strict'
import {generate,layout} from '../public/world.js'
import {landscape,terrainBlock} from '../public/art/continents.js'
import {occupiedBase} from '../public/obstacles.js'
import {paving} from '../public/districts.js'
import {surveys} from '../public/starfields.js'

test('every world has a distinct port with dry approaches and a matching royal district',()=>{
  const harbors=new Set(),courts=new Set()
  const worlds=[0,1,2,3].map(r=>({r})).concat(surveys.map(({palette:r},frontier)=>({r,frontier})))
  for(const {r,frontier} of worlds){
    const scene=(i,j)=>generate(413,r,i,j,'',true,landscape,{},frontier)
    const port=scene(0,0),goals=layout(413,r,true),city=scene(...goals.city),village=scene(...goals.village)
    const doors=z=>z.objects.filter(o=>o.doorway)
    assert.ok(port.portStyle)
    assert.equal(city.portStyle,port.portStyle)
    assert.equal(village.portStyle,port.portStyle)
    harbors.add(doors(port).map(o=>[o.x,o.y].join(',')).join('/'))
    courts.add(doors(city).map(o=>[o.kind,o.x,o.y].join(',')).join('/'))
    const ship=port.objects.find(o=>o.kind==='ship')
    assert.equal(occupiedBase(port,ship.x,ship.y+24,3),false)
    assert.equal(doors(port).length,2)
    assert.ok(village.objects.some(o=>o.kind==='letter'))
    assert.ok(city.objects.some(o=>o.kind==='palace'))
    assert.ok(city.objects.some(o=>o.kind==='shuttle'))
    for(const z of [port,city,village])for(const {x,y,kind} of doors(z)){
      const address=z.portStyle+' · '+z.type+' · '+kind
      assert.ok(paving(z,x,y+21),address)
      assert.ok(!terrainBlock(z,x,y+21),address)
      assert.equal(occupiedBase(z,x,y+21,3),false,address)
    }
  }
  assert.equal(harbors.size,worlds.length)
  assert.ok(courts.size>=11)
})
