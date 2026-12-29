import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {distance,region} from '../public/world.js'
import {terrains} from '../public/geography.js'
import {landscape,mapMaterial,terrainBlock} from '../public/art/continents.js'
import {pointTo,follow,hasPath} from '../public/path.js'

test('a swept step and a tap both leave the dirt road for the elfwood shoulder',()=>{
  const goal={x:-246,y:158}
  for(const tap of [false,true]){
    const g=new Game(newGame(413))
    g.jump(-4,2,goal.x,133)
    assert.equal(landscape(g.zone,g.s.x,g.s.y),'dirt')
    assert.equal(landscape(g.zone,goal.x,goal.y),'moss')
    if(tap){
      assert.ok(pointTo(g,goal))
      for(let frame=0;frame<60&&hasPath(g);frame++)g.tick(1/30,...follow(g,1/30))
      assert.equal(hasPath(g),false)
      assert.ok(distance(g.s,goal)<4)
    }else{
      g.move(goal.x,goal.y,true)
      assert.deepEqual([g.s.x,g.s.y],[goal.x,goal.y])
    }
    assert.equal(landscape(g.zone,g.s.x,g.s.y),'moss')
  }
})

test('secondary biome colors never create invisible cliffs on flat ground',()=>{
  // In packed terrain the upper bit of these four secondary color indices
  // used to overlap the collision flag. Sample whole patches, including
  // the pixels where the blend weight changes.
  for(const [r,i,j,cx,cy,secondary] of [
    [0,-5,1,0,-16,'elfwood'],
    [0,3,0,0,0,'rainforest'],
    [1,-6,-2,-48,-48,'obsidian'],
    [1,-3,-3,16,0,'sulfur']
  ]){
    const z=region(413,r,i,j)
    for(let y=cy-12;y<=cy+12;y++)for(let x=cx-12;x<=cx+12;x++){
      assert.equal(terrainBlock(z,x,y),'',`${secondary} at ${x},${y}`)
      const stamp=mapMaterial(z,x,y,true,true)
      assert.equal(terrains[stamp>>4&15],secondary)
      assert.ok((stamp>>8)>0)
    }
  }
})
