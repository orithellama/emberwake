import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {buildIssue,campType,campRefund,moveCampIssue,moveCamp,packCampIssue,packCamp,placeCamp} from '../public/build.js'
import {setReturn} from '../public/homestead.js'
import {trainCamper} from './estate-fixtures.js'

function game(state){
  const g=new Game(state||newGame(21))
  if(!state)trainCamper(g)
  g.building=true
  return g
}
function spot(g,type,source){
  for(let d=38;d<128;d+=8)for(let a=0;a<6.28;a+=.28){
    const x=Math.round(g.s.x+Math.cos(a)*d),y=Math.round(g.s.y+Math.sin(a)*d)
    if(!(source?moveCampIssue(g,source,x,y):buildIssue(g,type,x,y)))return [x,y]
  }
  assert.fail('No spot for '+type)
}
function place(g,type){
  Object.assign(g.s.bag,{wood:30,ore:30,flower:30})
  assert.equal(placeCamp(g,type,...spot(g,type)),'')
  return g.zone.objects.findLast(o=>o.camp?.type===type)
}

test('moving a structure preserves supplies, progress and orientation across a reload without charging or training',()=>{
  for(const type of ['tent','chest','snare','rack','bench','fire']){
    const g=game(),s=g.s,o=place(g,type)
    if(type==='chest')o.camp.stash.ore=7
    if(type==='snare')o.camp.armed=false
    if(type==='rack')o.camp.ready=s.minutes+38
    if(type==='tent')s.respawn={r:s.r,i:s.i,j:s.j,x:o.x,y:o.y+6,inside:''}
    s.hp=2
    s.minutes+=9
    Object.assign(s.bag,{wood:0,ore:0,flower:0})
    const before=structuredClone(s),oldId=o.id
    const [x,y]=spot(g,type,o)
    assert.equal(moveCamp(g,o,x,y,true),'')
    assert.notEqual(o.id,oldId)
    assert.deepEqual(s.outposts,[{...before.outposts[0],x,y,flip:true}])
    for(const k of ['hp','xp','bag','skill','minutes'])assert.deepEqual(s[k],before[k])
    if(before.respawn)assert.deepEqual(s.respawn,{...before.respawn,x,y:y+6})
    const loaded=game(structuredClone(s))
    assert.deepEqual(loaded.s.outposts,s.outposts)
    assert.equal(loaded.zone.objects.find(p=>p.camp)?.id,o.id)
    assert.ok(!loaded.zone.objects.some(p=>p.id===oldId))
  }
})

test('a slight nudge ignores only the selected structure, never other buildings or stale and distant targets',()=>{
  const g=game(),o=place(g,'chest')
  const [x,y]=spot(g,'chest',o)
  const target=place(g,'snare')
  const before=structuredClone(g.s.outposts)
  for(const [source,u,v] of [[{...o},x,y],[o,target.x,target.y],[o,o.x,o.y],[o,999,0],[o,NaN,y],[o,g.s.x,g.s.y]]){
    assert.ok(moveCamp(g,source,u,v))
  }
  assert.deepEqual(g.s.outposts,before)
  assert.equal(moveCamp(g,o,o.x+1,o.y),'')
  assert.equal(o.x,before[0].x+1)
  g.s.x=o.x+150
  assert.ok(moveCamp(g,o,o.x+70,o.y))
  assert.ok(packCampIssue(g,o))
})

test('a quick-craft fire moves and packs once, restoring the earlier outpost ledger and keeping the fire age',()=>{
  const g=game(),s=g.s,key=g.zone.key,previous=place(g,'fire')
  g.craft('fire')
  const fire=g.zone.objects.find(o=>o.placed)
  assert.equal(campType(fire),'fire')
  const litAt=fire.litAt
  s.minutes+=12
  const [x,y]=spot(g,'fire',fire)
  assert.equal(moveCamp(g,fire,x,y),'')
  assert.deepEqual(s.camps[key],{x,y,litAt})
  assert.equal(s.respawn.x,x)
  assert.equal(s.respawn.y,y+6)
  const next=game(structuredClone(s)),moved=next.zone.objects.find(o=>o.placed)
  assert.equal(moved.x,x)
  assert.equal(moved.litAt,litAt)
  assert.deepEqual(campRefund(next,moved),{wood:1})
  assert.equal(packCamp(next,moved),'')
  assert.ok(packCamp(next,moved))
  assert.equal(next.s.bag.wood,s.bag.wood+1)
  assert.equal(next.s.respawn,null)
  assert.deepEqual(next.s.camps[key],{x:previous.x,y:previous.y,outpost:true})
})

test('moving an older fire leaves the selected checkpoint alone and the newest carries its ledger checkpoint',()=>{
  const g=game(),key=g.zone.key
  const first=place(g,'fire'),second=place(g,'fire')
  assert.ok(setReturn(g,key))
  const current={...g.s.respawn}
  assert.equal(moveCamp(g,first,...spot(g,'fire',first)),'')
  assert.deepEqual(g.s.respawn,current)
  assert.equal(moveCamp(g,second,...spot(g,'fire',second)),'')
  assert.equal(g.s.respawn.x,second.x)
  assert.equal(g.s.respawn.y,second.y+3)
  assert.deepEqual(g.s.camps[key],{x:second.x,y:second.y,outpost:true})
  const townFire={kind:'fire',x:first.x,y:first.y}
  g.zone.objects.push(townFire)
  assert.ok(packCamp(g,townFire))
  assert.ok(moveCamp(g,townFire,second.x,second.y))
})
