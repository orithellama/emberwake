import assert from 'node:assert/strict'
import test from 'node:test'
import {fingerprint} from '../public/campaign-input.js'
import {Game,newGame} from '../public/game.js'

test('a city campaign still matches after rebuilding the game from a correction',()=>{
  const game=new Game({...newGame(413),i:-3,j:-4,x:-100,y:56,minutes:545})
  for(let n=0;n<60;n++)game.tick(1/30)
  const restored=new Game(JSON.parse(JSON.stringify(game.s)))
  assert.equal(fingerprint(restored.s),fingerprint(game.s))
})

test('record insertion order is irrelevant even inside arrays, but slot order and quantities matter',()=>{
  const state={bag:{ore:2,wood:3},slots:[{item:'axe',level:4},{item:'pick',level:2}]}
  const other={slots:[{level:4,item:'axe'},{level:2,item:'pick'}],bag:{wood:3,ore:2}}
  const before=JSON.stringify(state)
  const check=fingerprint(state)
  assert.equal(JSON.stringify(state),before)
  assert.equal(fingerprint(other),check)
  assert.notEqual(fingerprint({...other,slots:other.slots.slice().reverse()}),check)
  assert.notEqual(fingerprint({...other,bag:{wood:3,ore:1}}),check)
})

test('the drift check ignores local options and rounds movement to thousandths',()=>{
  const check=fingerprint({x:-2.125,muted:true,teleportReadyAt:200})
  assert.equal(fingerprint({x:-2.12501,muted:false,teleportReadyAt:0}),check)
  assert.equal(fingerprint({x:-2.12499}),check)
  assert.notEqual(fingerprint({x:-2.124}),check)
})
