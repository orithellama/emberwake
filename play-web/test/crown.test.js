import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, newGame } from '../public/game.js'
import { crownNote, initCrown, intrigue } from '../public/crown.js'

function courier(seed=3) {
  const v={}
  const emit=(type,value)=>{
    if(type==='dialog')v.page=value
    if(type==='save')v.save=JSON.stringify(v.game.s)
  }
  v.load=(s=JSON.parse(v.save))=>{
    initCrown(s)
    v.game=new Game(s,emit)
    return v.game.s
  }
  v.load(newGame(seed))
  v.visit=role=>{
    intrigue(v.game,role)
    return v.page
  }
  v.choose=label=>{
    const option=v.page.buttons.find(([name])=>name===label)
    assert.ok(option,'Expected option '+label+' in '+v.page.title)
    const action=option[1]
    action()
    return action
  }
  v.act=(role,label)=>{
    v.visit(role)
    return v.choose(label)
  }
  v.act('king','Take the seal')
  v.act('guard','Take the key')
  return v
}

test('old saves and malformed royal cases safely resume at a playable stage',()=>{
  assert.equal(initCrown({}).stage,0)
  assert.equal(initCrown({crown:{stage:99}}).stage,0)
  assert.equal(initCrown({crown:{stage:5,turn:5,witness:'named'}}).turn,0)
  assert.equal(initCrown({crown:{stage:8,verdict:'trial'}}).stage,3)
  for(const verdict of ['broadcast','constructor','__proto__',{}]){
    const c=initCrown({crown:{stage:8,witness:'named',verdict,claimed:6}})
    assert.equal(c.stage,7)
    assert.equal(c.claimed,-1)
  }
})

test('the archive requires materials and an explicit choice, each applied once',()=>{
  const v=courier(),s=v.game.s
  assert.match(crownNote(v.game),/Sunleaf 0\/1/)
  assert.ok(!v.visit('relay').buttons)
  assert.ok(!v.visit('archive').buttons)
  v.game.gain('flower',1)
  const [use]=v.visit('archive').buttons
  v.game.gain('flower',-1)
  use[1]()
  assert.equal(s.crown.stage,2)
  assert.equal(s.bag.shroom,3)
  v.game.gain('flower',1)
  const reuse=v.act('archive','Use 2 shrooms and 1 sunleaf')
  reuse()
  assert.equal(s.bag.shroom,1)
  assert.equal(s.bag.flower,0)
  assert.equal(s.skill.gather,18)
  const stale=v.page.buttons[1][1]
  v.choose('Later')
  stale()
  assert.equal(s.crown.stage,3)
  v.load()
  const rename=v.act('archive','Name Oona · 25 crowns')
  rename()
  assert.equal(v.load().bag.coin,49)
  assert.equal(v.game.s.crown.witness,'named')
  assert.ok(!v.visit('archive').buttons)
})

test('each of the six relay orders can be solved from its clue after leaving and reloading',()=>{
  const orders=new Set()
  for(const seed of [1,2,3,16,17,18]){
    const v=courier(seed)
    v.game.gain('flower',1)
    v.act('archive','Use 2 shrooms and 1 sunleaf')
    v.choose('Protect Oona')
    v.act('lunar','Take the listening horn')
    const [,b,a,c]=v.visit('relay').body.match(/(\w+) sounds immediately after (\w+)\. (\w+) never sounds first/)
    orders.add(a+b+c)
    v.choose(c)
    assert.equal(v.game.s.crown.turn,0)
    const again=v.choose(a)
    again()
    assert.equal(v.load().crown.turn,1)
    assert.match(crownNote(v.game),/1\/3/)
    v.act('relay',b)
    v.choose('Later')
    assert.equal(v.load().crown.turn,2)
    const finish=v.act('relay',c)
    finish()
    assert.equal(v.load().crown.stage,6)
    assert.equal(v.game.s.skill.craft,28)
    assert.ok(!v.visit('relay').buttons)
  }
  assert.equal(orders.size,6)
})

for(const [verdict,label,role,claim,item,n] of [
  ['trial','Demand a trial','guard','Drill with Ives','potion',1],
  ['silence','Sell the cylinder','king','Collect pension','coin',30],
  ['broadcast','Send the clean copy','lunar','Run the press','crystal',2],
]){
  test(verdict+' needs confirmation and grants its benefit once per day across realms',()=>{
    const v=courier()
    v.game.gain('flower',1)
    v.act('archive','Use 2 shrooms and 1 sunleaf')
    v.choose(verdict==='broadcast'?'Protect Oona':'Name Oona · 25 crowns')
    v.act('lunar','Take the listening horn')
    v.act('relay','Gull')
    v.choose('Bell')
    v.choose('Tower')
    v.act('lunar','Carry the evidence')
    const options=v.visit('king').buttons.map(([label])=>label)
    assert.equal(options.includes('Send the clean copy'),verdict==='broadcast')
    v.choose(label)
    const stale=v.page.buttons[0][1]
    v.choose('Go back')
    stale()
    assert.equal(v.game.s.crown.stage,7)
    v.choose(label)
    const confirm=v.choose('Confirm')
    confirm()
    const s=v.load()
    assert.equal(s.crown.verdict,verdict)
    assert.equal(s.skill.craft,88)
    assert.match(crownNote(v.game),/reward ready/)
    const before=s.bag[item]
    s.style='gun'
    const repeat=v.act(role,claim)
    repeat()
    assert.equal(s.bag[item],before+n)
    if(verdict==='trial')assert.equal(s.professions.marksmanship,24)
    if(verdict==='broadcast')assert.equal(s.skill.craft,106)
    v.load()
    v.game.jump(0,0,0,-42,'',1)
    assert.ok(!v.visit(role).buttons)
    assert.match(crownNote(v.game),/Return tomorrow/)
    v.game.s.minutes+=1440
    v.act(role,claim)
    assert.equal(v.load().bag[item],before+2*n)
    assert.ok(!v.game.p.letter)
  })
}
