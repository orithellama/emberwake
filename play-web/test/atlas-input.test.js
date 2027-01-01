import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {atlasCommand,applyAtlasCommand,validAtlasCommand} from '../public/atlas-input.js'

test('map travel replays the destination regardless of canvas size, with server-side cooldown',()=>{
  const g=new Game(newGame(413))
  const [i,j]=g.goals.city
  const command=atlasCommand('travel',{r:0,i,j})
  assert.ok(validAtlasCommand(command))
  assert.equal(applyAtlasCommand(g,command),false)
  assert.equal(g.s.teleportReadyAt,0)
  g.jump(i,j)
  g.jump(0,0)
  assert.equal(applyAtlasCommand(g,command),false)
  g.jump(i,j)
  const stone=g.zone.objects.find(o=>o.waystone)
  g.move(stone.x,stone.y+9)
  g.use(stone)
  g.jump(0,0)
  assert.equal(applyAtlasCommand(g,command),true)
  assert.deepEqual([g.s.i,g.s.j],[i,j])
  assert.equal(applyAtlasCommand(g,atlasCommand('travel',{r:0,i:0,j:0})),false)
  assert.deepEqual([g.s.i,g.s.j],[i,j])
})

test('saved point coordinates, exact map selections and user names are validated',()=>{
  const g=new Game(newGame(413))
  g.s.x=7.625
  assert.ok(applyAtlasCommand(g,atlasCommand('save',null,'Dock')))
  const p=structuredClone(g.s.waypoints[0])
  assert.equal(applyAtlasCommand(g,atlasCommand('rename',p,'Garden')),true)
  assert.equal(g.s.waypoints[0].name,'Garden')
  const [i,j]=g.goals.village
  g.jump(i,j)
  assert.equal(applyAtlasCommand(g,atlasCommand('travel',{...p,x:1.375})),false)
  g.cd=1
  assert.equal(applyAtlasCommand(g,atlasCommand('travel',p)),false)
  g.cd=0
  assert.ok(applyAtlasCommand(g,atlasCommand('travel',p)))
  assert.equal(g.s.x,7.625)
  assert.ok(applyAtlasCommand(g,atlasCommand('remove',p)))
  assert.equal(g.s.waypoints.length,0)
  for(const ref of [[],[0,1],[0,0,0,99],[0,0,0,1e6,1],[0,0,0,NaN,0],['0',0,0],[99,0,0]]){
    assert.equal(validAtlasCommand(['atlas','travel',ref,'']),false)
  }
  assert.equal(validAtlasCommand(['atlas','save',[],'a'.repeat(33)]),false)
  assert.equal(validAtlasCommand(['atlas','warp',[0,0,0],'']),false)
})
