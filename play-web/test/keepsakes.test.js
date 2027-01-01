import assert from 'node:assert/strict'
import test from 'node:test'
import {newGame,Game} from '../public/game.js'
import {sideJournal,recoverPurse,losePurse} from '../public/keepsakes.js'
const reload=g=>new Game(JSON.parse(JSON.stringify(g.s)))

test('each planet has a different cipher, two permanent endings, and no duplicate rewards',()=>{
  for(const r of [0,1,2,3])for(const ending of [0,1]){
    let g=new Game({...newGame(413),r}),ui
    const entry=()=>sideJournal(g).find(o=>o.id==='case')
    function visit(){
      g.dialog=(_,body,options)=>{ui=options}
      g.jump(...entry().target,0,24)
      const sign=g.zone.objects.find(o=>o.clue&&!o.gone)
      assert.ok(sign,'missing marker on planet '+r)
      Object.assign(g.s,{x:sign.x,y:sign.y+14})
      g.use(sign)
      return ui
    }
    visit()[0][1]()
    assert.equal(g.s.pin.quest,'case')
    g=reload(g)
    const answer=[1,2,0,1][r]
    visit()[(answer+1)%3][1]()
    assert.equal(g.s.keepsakes.cases[r],1)
    visit()[answer][1]()
    const link=g.zone.objects.find(o=>o.tunnel)
    Object.assign(g.s,{x:link.x,y:link.y+17})
    assert.equal(g.action,link.prompt)
    g.use()
    assert.deepEqual([g.s.i,g.s.j],g.goals.village)
    const choice=visit(),before=g.s.bag.coin
    choice[ending][1]()
    choice[1-ending][1]()
    assert.equal(g.s.keepsakes.cases[r],3+ending)
    assert.equal(g.s.bag.coin,before+150*ending)
    assert.ok(g.s.professions[ending?'thieving':'diplomacy']>=120)
    g=reload(g)
    assert.ok(entry().done)
    assert.equal(g.s.keepsakes.cases[r],3+ending)
    assert.ok(!g.zone.objects.some(o=>o.clue))
    assert.ok(g.zone.objects.some(o=>o.tunnel))
  }
})

test('a fatal hit leaves carried crowns outdoors, recoverable exactly once after reload',()=>{
  let g=new Game(newGame(413))
  g.s.bag.coin=1000
  losePurse(g)
  assert.equal(g.s.bag.coin,1000)
  g.s.level=10
  g.s.hp=1
  g.hurt=0
  g.takeHit(200)
  assert.equal(g.s.bag.coin,900)
  assert.equal(sideJournal(g).find(o=>o.id==='grave').steps.length,1)
  assert.equal(recoverPurse(g),false)
  const {i,j}=g.s.keepsakes.purse
  g.s.hp=g.max
  g=reload(g)
  g.jump(i,j,0,30)
  const grave=g.zone.objects.find(o=>o.grave)
  assert.ok(grave)
  Object.assign(g.s,{x:grave.x,y:grave.y+14})
  g.use(grave)
  g.use(grave)
  assert.equal(g.s.bag.coin,1000)
  assert.equal(reload(g).s.keepsakes.purse,null)
})

test('consecutive deaths merge, each loss capped, bank retrieval has a fee',()=>{
  const g=new Game(newGame(413))
  g.s.level=5
  g.s.bag.coin=3000
  losePurse(g)
  losePurse(g)
  assert.equal(g.s.keepsakes.purse.coin,500)
  assert.equal(recoverPurse(g,true),false)
  g.jump(...g.goals.city,0,50,'room-bank')
  assert.ok(recoverPurse(g,true))
  assert.equal(g.s.bag.coin,2900)
  assert.equal(recoverPurse(g,true),false)
})

test('the comet starling has bad luck protection, persists, and never displaces a companion',async()=>{
  const {rareCompanion}=await import('../public/companions.js')
  const g=new Game(newGame(413))
  g.s.companions.roster.push({kind:'dog',id:'dog',name:'Tucker'})
  g.s.companions.active='dog'
  for(let i=0;i<64;i++)rareCompanion(g)
  const c=reload(g).s.companions
  assert.equal(c.active,'dog')
  assert.equal(c.roster.filter(o=>o.kind==='starling').length,1)
  assert.ok(c.hunts>=1&&c.hunts<=32)
})
