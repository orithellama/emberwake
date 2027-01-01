import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {paving,shops} from '../public/districts.js'
import {areaAt,H,monsters} from '../public/world.js'
import {pointTo,follow,hasPath} from '../public/path.js'
import {occupiedBase} from '../public/obstacles.js'
import {moveStack} from '../public/pack.js'
import {wilderness} from '../public/charters.js'
import {landscape,terrainBlock} from '../public/art/continents.js'

test('the north road reaches a populated town on foot even with different world seeds',()=>{
  for(let seed=0;seed<60;seed++){
    const g=new Game(newGame(seed))
    for(let i=0;i<250;i++)g.tick(.02,0,-1)
    assert.equal(g.zone.type,'haven')
    assert.ok(g.zone.objects.filter(o=>o.resident).length>9)
    assert.ok(g.zone.objects.some(o=>o.kind==='inn'))
    assert.equal(g.ground,'stone')
  }
})

test('capital districts, village farms and all building interiors are reachable',()=>{
  const g=new Game(newGame(335))
  for(let r=0;r<4;r++){
    g.jump(0,0,0,0,'',r)
    const {city:[i,j],village:[x,y]}=g.goals
    assert.deepEqual([[i-1,j],[i+1,j],[i,j-1],[i,j+1]].map(([u,v])=>areaAt(335,r,u,v,true)),['ward','arts','fort','quays'])
    assert.equal(areaAt(335,r,x-1,y,true),'orchards')
    assert.equal(areaAt(335,r,x+1,y,true),'fields')
    const visited=new Set()
    for(const [a,b] of [[i,j],[i,j-1],[x,y]]){
      g.jump(a,b)
      for(const shop of g.zone.objects.filter(o=>o.doorway)){
        g.move(shop.x,shop.y+20)
        assert.equal(g.nearby?.id,shop.id)
        g.use()
        assert.equal(g.zone.shop,shop.kind)
        visited.add(g.zone.shop)
        const h=new Game(JSON.parse(JSON.stringify(g.s)))
        assert.equal(h.zone.shop,shop.kind)
        h.move(0,-24)
        assert.equal(h.nearby?.service,shop.kind)
        h.move(0,86)
        h.use()
        assert.equal(h.s.inside,'')
        assert.deepEqual([h.s.x,h.s.y],[shop.x,shop.y+21])
        g.leaveRoom()
      }
    }
    assert.deepEqual(visited,new Set(shops))
  }
})

test('a bank visit can be made entirely by tapping from the street, including after a reload',()=>{
  let opened
  const hear=(type,id)=>{if(type==='panel')opened=id}
  let g=new Game(newGame(413),hear)
  function tap(o){
    assert.ok(o)
    assert.ok(pointTo(g,o,o))
    for(let n=0;n<300&&hasPath(g);n++){
      const [x,y]=follow(g,1/30)
      g.move(g.s.x+x*2,g.s.y,true)
      g.move(g.s.x,g.s.y+y*2,true)
      g.time+=1/30
    }
    assert.ok(!hasPath(g))
  }
  for(let r=0;r<4;r++){
    g.jump(0,0,0,0,'',r)
    for(const [kind,[i,j]] of Object.entries({city:g.goals.city,village:g.goals.village,haven:[0,-1]})){
      g.jump(i,j,0,36)
      const bank=g.zone.objects.find(o=>o.kind==='bank')
      assert.ok(paving(g.zone,bank.x,bank.y+21))
      assert.ok(!occupiedBase(g.zone,bank.x,bank.y+21,3))
      assert.equal(moveStack(g,'potion'),false)
      tap(bank)
      assert.equal(g.s.inside,'room-bank')
      if(!r&&kind==='city')assert.ok(moveStack(g,'potion',false,1))
      g=new Game(structuredClone(g.s),hear)
      assert.equal(g.zone.shop,'bank')
      const stations=g.zone.objects.filter(o=>o.service==='bank')
      assert.equal(stations.length,3)
      for(const station of stations){
        opened=''
        tap(station)
        assert.equal(opened,'bank')
      }
      if(r===3&&kind==='haven')assert.ok(moveStack(g,'potion',true,1))
      tap(g.zone.objects.find(o=>o.exit))
      assert.equal(g.s.inside,'')
      assert.deepEqual([g.s.x,g.s.y],[bank.x,bank.y+21])
    }
  }
  assert.equal(g.s.bag.potion,2)
})

test('ship and shop visits cannot deposit or withdraw bank items',()=>{
  const g=new Game(newGame(413))
  g.jump(...g.goals.city,0,25,'room-bank')
  assert.ok(moveStack(g,'potion',false,1))
  for(const inside of ['cabin','room-inn','']){
    g.jump(0,0,0,25,inside)
    assert.equal(g.s.inside,inside)
    assert.equal(moveStack(g,'potion'),false)
    assert.equal(moveStack(g,'potion',true),false)
    assert.equal(g.s.pack.locker.potion,1)
    assert.equal(g.s.bag.potion,1)
  }
})

test('older saves move both the player and their stocked chest clear of a new bank',()=>{
  const g=new Game(newGame(413))
  g.jump(...g.goals.city)
  const bank=g.zone.objects.find(o=>o.kind==='bank')
  const {r,i,j}=g.s
  g.s.x=bank.x
  g.s.y=bank.y
  g.s.outposts=[{type:'chest',r,i,j,x:bank.x+18,y:bank.y-7,stash:{ore:9}}]
  const loaded=new Game(structuredClone(g.s))
  assert.equal(occupiedBase(loaded.zone,loaded.s.x,loaded.s.y,5),false)
  const chest=loaded.zone.objects.find(o=>o.camp?.type==='chest')
  assert.ok(Math.hypot(chest.x-bank.x,chest.y-bank.y)>40)
  assert.equal(chest.camp.stash.ore,9)
  loaded.move(bank.x,bank.y+20)
  assert.equal(loaded.action,'Enter Crown Bank')
})

test('pursuit, projectile positions and hit cooldowns persist across wilderness seams',()=>{
  const g=new Game(newGame(45))
  // The two adjoining rainforests meet on dry ground away from town guards.
  const j=7,next=g.at(5,j+1)
  g.jump(5,j,0,H/2-1)
  assert.equal(g.s.y,H/2-1)
  for(const [zone,y] of [[g.zone,H/2-1],[next,-H/2],[next,-H/2+1]]){
    assert.ok(wilderness(zone))
    assert.ok(!['wood','water'].includes(landscape(zone,0,y)))
    assert.equal(terrainBlock(zone,0,y),'')
    assert.ok(!occupiedBase(zone,0,y))
  }
  g.hurt=.26
  const e={id:'chaser',kind:'bat',hp:30,max:30,homeX:0,homeY:176,x:0,y:H/2-19,alert:2}
  assert.ok(monsters.includes(e.kind))
  const previous=g.zone
  previous.objects.push(e)
  g.fx.push({bolt:true,x:5,y:H/2-13,dx:1,dy:0,life:1,ttl:1})
  g.move(0,H/2+1)
  assert.equal(g.zone,next)
  assert.ok(!previous.objects.includes(e))
  assert.ok(g.zone.objects.includes(e))
  assert.equal(g.fx[0].y,-H/2-13)
  assert.equal(g.hurt,.26)
  g.move(0,-H/2-1)
  assert.equal(g.zone,previous)
  assert.equal(g.zone.objects.filter(o=>o.id===e.id).length,1)
})
