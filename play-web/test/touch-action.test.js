import test from 'node:test'
import assert from 'node:assert/strict'
import {parseHTML} from 'linkedom'
import {Game,newGame} from '../public/game.js'
import {updateTouchAction} from '../public/touch-action.js'

test('touch interaction follows the current prompt and keeps the icon between hits',t=>{
  const game=new Game(newGame(21))
  game.s.skill.wood=9_999_999
  const {document,HTMLCanvasElement}=parseHTML('<button id="use"></button>')
  const previous=globalThis.document
  t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document})
  globalThis.document=document
  t.mock.method(HTMLCanvasElement.prototype,'getContext',()=>({fillRect(){}}))
  const button=document.querySelector('#use')
  function show(prompt,caption){
    updateTouchAction(button,prompt)
    assert.equal(button.textContent,caption)
    assert.equal(button.title,prompt||'Interact')
    assert.equal(button.querySelectorAll('canvas').length,1)
    return button.firstElementChild
  }
  show(game.action,'')
  for(const [kind,verb] of [['flower','Pick'],['ore','Mine'],['tree','Chop']]){
    const target=game.zone.objects.find(o=>o.kind===kind&&!o.story)
    game.s.x=target.x;game.s.y=target.y+15
    const sprite=show(game.action,verb)
    if(target.hardness){
      target.cuts++
      assert.equal(show(game.action,verb),sprite)
    }
  }
  show('Cast a line','Cast')
  const reel=show('Reel in · Line 2 · 2s','Reel')
  assert.equal(show('Reel in · Line 2 · 1s','Reel'),reel)
  show('Collect catch · 2','')
  show('Pick up Star ore × 2','Pick')
  show('Trade · Valley Market','Trade')
  show('Moth · Board or take off','Board')
  show('','')
})
