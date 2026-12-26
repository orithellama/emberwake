import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {shops} from '../public/districts.js'
import {areaAt,H,monsters} from '../public/world.js'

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

test('capital districts, village farms and all eight building interiors are reachable',()=>{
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

test('pursuit, projectile positions and hit cooldowns persist across wilderness seams',()=>{
  const g=new Game(newGame(45))
  let j=3
  while(!['meadow','forest','coast','highlands'].includes(areaAt(45,0,5,j+1,true)))j++
  g.jump(5,j,0,H/2-1)
  g.hurt=.26
  const e={id:'chaser',kind:'bat',hp:30,max:30,homeX:0,homeY:176,x:0,y:H/2-19,alert:2}
  assert.ok(monsters.includes(e.kind))
  const previous=g.zone
  previous.objects.push(e)
  g.fx.push({bolt:true,x:5,y:H/2-13,dx:1,dy:0,life:1,ttl:1})
  g.move(0,H/2+1)
  assert.ok(!previous.objects.includes(e))
  assert.ok(g.zone.objects.includes(e))
  assert.equal(g.fx[0].y,-H/2-13)
  assert.equal(g.hurt,.26)
  g.move(0,-H/2-1)
  assert.equal(g.zone.objects.filter(o=>o.id===e.id).length,1)
})
