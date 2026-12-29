import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {advanceShots} from '../public/combat.js'
import {guard} from '../public/adventure.js'
import {createOpenCombat} from '../online/open-combat.js'

function pair(pvp=true){
  const players=new Map(),busy=new Set()
  const bind=createOpenCombat({players,frontier:{active:id=>busy.has(id)},people:{hidden:(a,b)=>a.blocked||b.blocked}})
  function join(id,y){
    const p={id,name:id,events:[],dirty:0},g=new Game(newGame(413))
    Object.assign(g.s,{x:0,y})
    g.zone.objects=[]
    g.hurt=0
    players.set(id,p)
    if(pvp)bind(p,g,()=>p.dirty++)
    return [p,g]
  }
  const [a,g]=join('Moss',0),[b,h]=join('Reed',18)
  return {a,b,g,h,busy,players}
}

test('private PvP melee prioritizes pilots, spends stamina and observes both cooldowns',()=>{
  const {a,b,g,h}=pair()
  const monster={kind:'slime',hp:50,x:0,y:8}
  g.zone.objects.push(monster)
  const before=g.s.adventure.stamina
  g.attack()
  assert.ok(g.s.adventure.stamina<before)
  assert.equal(monster.hp,50)
  assert.equal(h.s.hp,39)
  assert.deepEqual([a.dirty,b.dirty],[1,1])
  assert.match(a.events[0].text,/Reed.*11 HP/)
  assert.match(b.events[0].text,/Moss.*11 HP/)
  assert.equal(g.s.xp,0)
  assert.ok(!g.s.skullUntil)
  g.attack()
  assert.equal(a.events.length,1)
  g.cd=0
  g.attack()
  assert.equal(h.s.hp,39)
  assert.match(a.events.at(-1).text,/blocked/)
})

test('PvE, spent energy, blocked pilots, travel and separate rooms cannot cause damage',()=>{
  for(const [mode,alter] of [
    [false,()=>{}],
    [true,({g})=>g.s.adventure.stamina=0],
    [true,({b})=>b.blocked=true],
    [true,({b,busy})=>busy.add(b.id)],
    [true,({a,busy})=>busy.add(a.id)],
    [true,({h})=>h.s.inOrbit=true],
    [true,({h})=>h.s.i++],
    [true,({g})=>g.s.j++],
    [true,({h})=>h.s.r++],
    [true,({h})=>h.s.frontier=2],
    [true,({h})=>h.s.inside='bank'],
    [true,({h})=>h.s.y=200],
    [true,({g})=>g.face=[0,-1]],
    [true,({g})=>g.s.slot=1],
  ]){
    const p=pair(mode)
    alter(p)
    p.g.attack()
    assert.equal(p.h.s.hp,50)
    assert.equal(p.b.dirty,0)
  }
})

test('private PvP has no town, interior or bank immunity and uses normal death and respawn',()=>{
  const {a,b,g,h}=pair()
  for(const game of [g,h]){
    game.s.inside='bank'
    game.zone.objects.push({kind:'bank',x:0,y:8})
  }
  h.s.hp=1
  g.special()
  assert.ok(g.specialCD>0)
  assert.equal(h.s.hp,0)
  assert.ok(h.fallen>0)
  assert.match(a.events[0].text,/defeated Reed/)
  assert.match(b.events[0].text,/Defeated by Moss/)
  h.tick(.8)
  assert.equal(h.s.hp,h.max)
  assert.ok(h.hurt>0)
})

test('facing parry is effective but cannot farm defensive training',()=>{
  const {g,h}=pair()
  h.face=[0,-1]
  const xp=h.s.professions.defense
  assert.ok(guard(h))
  g.attack()
  assert.equal(h.s.hp,50)
  assert.ok(h.riposteUntil>h.time)
  assert.equal(h.s.professions.defense,xp)
})

test('server shots consume mana, take flight time, miss on sidestep or exit, and cannot be forged',()=>{
  for(const scenario of ['hit','sidestep','exit','left','forged']){
    const {g,h,b,players}=pair()
    h.s.y=85
    const mana=g.s.adventure.mana
    g.cast('air')
    assert.ok(g.s.adventure.mana<mana)
    assert.equal(h.s.hp,50)
    if(scenario==='sidestep')h.s.x=19
    if(scenario==='exit')h.s.i++
    if(scenario==='left')players.delete(b.id)
    if(scenario==='forged')g.openCombat.strike({x:h.s.x,y:h.s.y,kind:'pilot'},9999)
    else advanceShots(g,.4)
    if(scenario==='hit')assert.ok(h.s.hp<50)
    else assert.equal(h.s.hp,50)
  }
})
