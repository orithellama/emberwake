import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {surfaceAt,walkable} from '../public/art/terrain.js'

test('all terrain materials are reachable and bridge planks and water match their footprints',()=>{
  const surfaces=new Set()
  for(let realm=0;realm<4;realm++){
    for(const inside of ['','cave','dungeon']){
      for(const seed of [1234,53]){
        const ground=(x,y)=>surfaceAt(x,y,seed,realm,inside,!inside)
        if(!inside){
          assert.equal(ground(63,58),'water')
          assert.equal(ground(0,200),'wood')
          assert.equal(ground(-265,0),'wood')
        }
        for(let x=-270;x<270;x+=4)for(let y=-215;y<215;y+=4)
          if(walkable(x,y,seed,inside))surfaces.add(ground(x,y))
      }
    }
  }
  for(const name of ['wood','stone','grass','dirt','sand','moonstone','water','ash','moss','crystal','snow','gravel'])
    assert.ok(surfaces.has(name),name)
})

test('walking into the void produces no footsteps, steps alternate feet and wading leaves wet tracks',()=>{
  const steps=[]
  const game=new Game(newGame(55,false),(type,step)=>{if(type==='step')steps.push(step)})
  const s=game.s
  s.x=0;s.y=-170
  for(let i=0;i<60;i++)game.tick(1/60,1)
  const n=steps.length
  assert.ok(n>0)
  for(let i=0;i<60;i++)game.tick(1/60,1)
  assert.equal(steps.length,n)
  assert.equal(steps[0].surface,'wood')
  s.x=50;s.y=58
  for(let i=0;i<65;i++)game.tick(1/60,1)
  assert.ok(steps.some(e=>e.surface==='water'))
  assert.ok(game.fx.some(e=>e.wet&&e.surface!=='water'))
  for(let i=1;i<steps.length;i++)assert.notEqual(steps[i].foot,steps[i-1].foot)
})
