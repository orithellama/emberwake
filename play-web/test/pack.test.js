import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {capacity,stacks,fitsPack,packUpgrades,upgradePack,dropStack,takeLoot,moveStack} from '../public/pack.js'

const reload=g=>new Game(JSON.parse(JSON.stringify(g.s)))
const stock=s=>Object.fromEntries(stacks(s).map(({id,count})=>[id,count]))
const pickups=g=>g.zone.objects.filter(o=>o.kind==='pickup'&&!o.gone)
const branch=g=>g.jump(...g.goals.city,0,25,'room-bank')
function collection(n){
  const s=newGame(413)
  s.armory={owned:Array.from({length:n},(_,id)=>({id,count:id+1})).reverse(),equipped:{sword:0}}
  return new Game(s)
}

test('legacy overflow migrates once, keeping equipped gear and every copy',()=>{
  const g=collection(31),s=g.s
  assert.equal(stacks(s).length,28)
  assert.equal(stock(s)['gear:0'],undefined)
  assert.equal(Object.keys(s.pack.locker).length,5)
  assert.deepEqual(s.pack.floor,{})
  const h=reload(g)
  assert.deepEqual(h.s.pack,s.pack)
  const all={...stock(h.s),...h.s.pack.locker}
  assert.equal(h.s.armory.equipped.sword,0)
  assert.equal(h.s.armory.owned.find(o=>o.id===0).count,1)
  for(let i=1;i<31;i++)assert.equal(all['gear:'+i],i+1)
  branch(h)
  assert.equal(moveStack(h,'gear:1',true),false)
  assert.ok(moveStack(h,'shroom'))
  assert.ok(moveStack(h,'gear:1',true))
  assert.equal(stock(h.s)['gear:1'],2)
})

test('rewards beyond 28 slots land nearby without displacing existing stacks',()=>{
  const g=collection(26),s=g.s
  const before=stock(s)
  g.gain('wood',2)
  g.gain('wood',3)
  s.drops.pearl++
  s.armory.stock[0]+=2
  s.armory.owned.unshift({id:45,count:1})
  g.emit('save')
  assert.deepEqual(stock(s),before)
  assert.deepEqual(s.pack.locker,{})
  assert.deepEqual(Object.fromEntries(pickups(g).map(o=>[o.item,o.count])),
    {wood:5,pearl:1,'metal:0':2,'gear:45':1})
  const old=pickups(g)[0]
  assert.equal(takeLoot(g,old),false)
  g.jump(7,7)
  assert.equal(pickups(g).length,0)
  assert.equal(takeLoot(g,old),false)
  g.jump(0,0)
  const h=reload(g)
  assert.equal(pickups(h).length,4)
  assert.ok(dropStack(h,'potion',2))
  const wood=pickups(h).find(o=>o.item==='wood')
  assert.ok(takeLoot(h,wood))
  assert.equal(takeLoot(h,wood),false)
  assert.equal(h.s.bag.wood,5)
  assert.ok(!pickups(reload(h)).some(o=>o.item==='wood'))
})

test('bank and floor round-trip every ledger independently across saves',()=>{
  const g=collection(0),s=g.s
  branch(g)
  s.armory.owned.push({id:0,count:3})
  s.armory.stock[0]=s.fishing.held[0]=s.fishing.meals[0]=s.drops.resin=3
  Object.assign(s.workshop,{parts:3,rune:1,lining:1,sentinel:1})
  const before=stock(s)
  assert.deepEqual(Object.keys(before).sort(),
    ['potion','shroom','crystal','parts','resin','gear:0','metal:0','fish:0','meal:0'].sort())
  for(const [id,count] of Object.entries(before)){
    assert.ok(moveStack(g,id,false,1))
    assert.ok(dropStack(g,id,count-1))
  }
  const h=reload(g)
  assert.deepEqual(stock(h.s),{})
  for(const id of Object.keys(before))assert.ok(moveStack(h,id,true))
  for(const o of pickups(h))assert.ok(takeLoot(h,o))
  const saved=reload(h).s
  assert.deepEqual(stock(saved),before)
  assert.deepEqual(saved.pack,{tier:0,locker:{},floor:{}})
})

test('equipped designs can shed spare copies but always retain the worn one',()=>{
  const g=collection(1),s=g.s
  branch(g)
  s.armory.owned[0].count=3
  assert.equal(dropStack(g,'gear:0',3),false)
  assert.ok(dropStack(g,'gear:0',1))
  assert.ok(moveStack(g,'gear:0'))
  assert.equal(moveStack(g,'gear:0'),false)
  assert.equal(dropStack(g,'gear:0'),false)
  assert.equal(s.pack.locker['gear:0'],1)
  assert.equal(stock(s)['gear:0'],undefined)
  assert.equal(reload(g).s.armory.equipped.sword,0)
})

test('each upgrade requires the right level and funds, adds seven slots and persists',()=>{
  let g=collection(0)
  assert.equal(capacity(g.s),28)
  for(const {coin,level} of packUpgrades){
    const slots=capacity(g.s)
    g.s.level=level-1
    g.s.bag.coin=coin
    assert.equal(upgradePack(g),false)
    assert.equal(g.s.bag.coin,coin)
    g.s.level++
    g.s.bag.coin--
    assert.equal(upgradePack(g),false)
    g.s.bag.coin++
    assert.ok(upgradePack(g))
    g=reload(g)
    assert.equal(capacity(g.s),slots+7)
    assert.equal(g.s.bag.coin,0)
  }
  assert.equal(capacity(g.s),70)
  assert.equal(upgradePack(g),false)
})

test('invalid records and oversized transfers cannot damage a saved inventory',()=>{
  const s=newGame(413)
  s.pack={tier:42,locker:{coin:9,wood:3,pearl:2,'gear:999999':1,'fish:-1':1},
    floor:{'0:0:0:':[null,{item:'wood',count:-1,x:1,y:1},{item:'wood',count:1,x:999,y:0}]}}
  const g=new Game(s)
  branch(g)
  assert.deepEqual(s.pack,{tier:0,locker:{wood:3,pearl:2},floor:{}})
  s.drops.pearl=1
  assert.ok(dropStack(g,'pearl'))
  s.bag.wood=1e9-1
  s.drops.pearl=1e6
  assert.equal(moveStack(g,'wood',true),false)
  assert.ok(moveStack(g,'wood',true,1))
  assert.equal(moveStack(g,'pearl',true),false)
  assert.equal(takeLoot(g,pickups(g)[0]),false)
  assert.ok(fitsPack(s,{wood:2},{wood:2}))
  assert.equal(fitsPack(s,{wood:2},{wood:1}),false)
  const h=reload(g)
  assert.deepEqual(h.s.pack.locker,{wood:2,pearl:2})
  assert.equal(pickups(h)[0].item,'pearl')
})
