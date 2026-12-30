import test from 'node:test'
import assert from 'node:assert/strict'
import {gameKey} from '../public/game-keys.js'
import {allowedKey} from '../public/campaign-input.js'

test('keyboard movement, combat and slots use the same key on browser and replay',()=>{
  for(const [key,code,expected] of [
    ['ก','KeyD','d'],['Unidentified','KeyD','d'],['ส','KeyS','s'],['','KeyW','w'],
    ['Spacebar','Space',' '],['Unidentified','Space',' '],['&','Digit1','1'],
    ['','ArrowRight','ArrowRight'],['','ShiftLeft','Shift'],['Q','KeyQ','q']
  ]){
    const result=gameKey({key,code})
    assert.equal(result,expected)
    assert.ok(allowedKey.test(result))
    assert.equal(gameKey({key:result}),expected)
  }
})

test('typing with composition or dead keys cannot create game actions',()=>{
  for(const e of [{key:'Dead'},{key:'Process'},{key:'w',isComposing:true},{key:'w',keyCode:229}]){
    assert.equal(gameKey({...e,code:'KeyW'}),'')
  }
})
