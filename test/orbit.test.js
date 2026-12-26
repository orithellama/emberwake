import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {gravity} from '../public/orbit.js'
function interact(g,obj){
  assert.ok(obj)
  g.move(obj.x,obj.y+(obj.exit?-12:14))
  assert.equal(g.nearby?.id,obj.id)
  g.use()
}
const station=(g,name)=>interact(g,g.zone.objects.find(o=>o.station===name))
test('all four capitals lead to the moon, its still pays once a day and the shuttle returns',()=>{
  for(let r=0;r<4;r++){
    const g=new Game(newGame(413))
    g.jump(0,0,0,-42,'',r)
    assert.equal(g.gravity,gravity[r])
    const [i,j]=g.goals.city
    g.jump(i,j)
    interact(g,g.zone.objects.find(o=>o.kind==='king'))
    station(g,'moon')
    assert.ok(g.zone.moon)
    assert.equal(g.gravity,.22)
    assert.equal(g.ground,'moonstone')
    station(g,'extract')
    station(g,'extract')
    assert.equal(g.s.money.darkMatter,1)
    g.s.minutes+=1440
    station(g,'extract')
    assert.equal(g.s.money.darkMatter,2)
    station(g,'return')
    assert.equal(g.zone.type,'city')
    assert.equal(g.s.inside,'')
  }
})
test('lower gravity increases unassisted speed and dodge time',()=>{
  const speeds=[],times=[]
  for(const r of [1,0,3,2,4]){
    const g=new Game(newGame(33))
    g.jump(0,0,0,-42,r===4?'moon':'',r%4)
    g.tick(.01,1,0)
    speeds.push(g.s.x)
    g.dodge();times.push(g.dash)
  }
  for(const list of [speeds,times])assert.deepEqual(list,[...list].sort((a,b)=>a-b))
})
test('board, use stations, return to a remote berth, and respawn in crew quarters',()=>{
  const panels=[]
  const g=new Game(newGame(32),(event,n)=>{if(event==='panel')panels.push(n)})
  g.board()
  assert.equal(g.s.inside,'')
  g.s.upgrades.core=1
  g.move(90,-45)
  const {x,y}=g.s
  g.board()
  for(const k of ['helm','inventory','money','upgrades','bunk'])station(g,k)
  assert.deepEqual(panels,['ship','inventory','money','upgrades'])
  assert.equal(g.s.respawn.inside,'cabin')
  assert.equal(g.gravity,1)
  station(g,'exit')
  assert.equal(g.s.x,x)
  assert.equal(g.s.y,y)
  g.s.hp=0;g.fallen=.1;g.tick(.15)
  assert.ok(g.zone.cabin)
  assert.equal(g.s.hp,g.max)
})
test('scanner bonuses match loot and equipment affects real movement and health',()=>{
  const g=new Game(newGame(22))
  Object.assign(g.s.upgrades,{scanner:3,medbay:3,engine:2})
  assert.equal(g.max,95)
  g.jump(0,0,0,0,'cabin')
  g.face=[1,0];g.blink()
  assert.equal(g.s.x,96)
  g.jump(0,0,0,0,'moon')
  interact(g,g.zone.objects.find(o=>o.kind==='chest'))
  assert.equal(g.s.bag.coin,24+18+24)
  assert.equal(g.s.bag.crystal,2+1+3)
  assert.equal(g.s.money.bloom,4)
})
