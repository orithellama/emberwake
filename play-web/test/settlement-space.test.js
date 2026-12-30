import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {W,H,areaAt,monsters} from '../public/world.js'
import {foundingIssue,townRadius} from '../public/settlement-space.js'
import {ratify} from '../public/charters.js'
import {buildEstate,estateReady,estateSiteIssue,moveEstate,nearestWilderness,removeEstate} from '../public/homestead.js'
import {placeCamp} from '../public/build.js'
import {skillThreshold} from '../public/progression.js'
import {openSite,resettle,trainCamper} from './estate-fixtures.js'

function buildReady(r=0){
  const g=new Game({...newGame(413),r})
  Object.assign(g.s.bag,{wood:100,ore:30,flower:20,coin:1000})
  g.s.professions.construction=skillThreshold(35)
  return g
}

test('deeds and all placement paths refuse protected land without payment while camps remain usable',()=>{
  const g=buildReady(),s=g.s
  g.jump(-1,0,210,-120)
  const before={...s.bag}
  assert.match(ratify(g),/Rosegate.*4,500 px/)
  assert.deepEqual(s.bag,before)
  assert.ok(!s.realms[0].d.charter)
  openSite(g)
  assert.equal(ratify(g),'')
  assert.equal(s.bag.coin,500)
  g.jump(-1,0,210,-120)
  const bill={...s.bag}
  assert.match(estateReady(g,'house'),/4,500 px/)
  for(const options of [{},{auto:true},{x:-190,y:-152}])assert.match(buildEstate(g,'house',options),/4,500 px/)
  assert.deepEqual(s.bag,bill)
  assert.equal(s.estates[0],undefined)
  trainCamper(g)
  assert.equal(placeCamp(g,'tent',154,-152),'')
})

test('the house center may sit exactly 4,500 px away but cannot move inside the radius',()=>{
  const g=buildReady(),s=g.s
  openSite(g,210)
  resettle(g,'Homestead')
  g.zone.objects=[]
  // Move the simulated capital onto a precise test axis. The measured
  // terrain and the house use the real 560 × 440 coordinate scale.
  const city=s.realms[0].sites[0]
  Object.assign(city,{i:s.i,j:s.j-10})
  assert.equal(foundingIssue(s,0,100),'')
  assert.match(foundingIssue(s,0,99),/4,499 px/)
  Object.assign(city,{i:s.i-8,j:s.j})
  assert.equal(estateReady(g,'house'),'')
  assert.match(estateSiteIssue(g,'house',19,0),/4,499 px/)
  assert.match(buildEstate(g,'house',{x:19,y:0}),/4,499 px/)
  assert.equal(buildEstate(g,'house',{x:20,y:0}),'')
  assert.match(moveEstate(g,'house',19,0),/4,499 px/)
  assert.equal(s.estates[0].plots[0].x,20)
  assert.equal(moveEstate(g,'house',21,0),'')
})

test('an existing near-town settlement can upgrade, but a cleared deed cannot found there again',()=>{
  const {s}=buildReady()
  Object.assign(s,{i:-1,j:0,x:110,y:-120})
  s.estates={0:{i:-1,j:0,name:'Old Manor',plots:[{kind:'house',x:-220,y:-152,last:480}]}}
  s.bag.coin=5000
  s.realms[0].d.charter=1
  s.journey.rep.thorns=20
  const g=new Game(structuredClone(s))
  assert.match(foundingIssue(g.s),/4,500 px/)
  assert.equal(g.zone.estateName,'Old Manor')
  assert.equal(buildEstate(g,'well'),'')
  assert.equal(ratify(g),'')
  assert.equal(removeEstate(g,'well'),'')
  assert.equal(removeEstate(g,'house'),'')
  assert.match(buildEstate(g,'house',{auto:true}),/4,500 px/)
})

test('Pin land finds buildable wilderness beyond known towns and unregistered boroughs on every home planet',()=>{
  for(let r=0;r<4;r++){
    const g=buildReady(r),s=g.s
    const before=structuredClone(s),loaded=g.zones.size
    const p=nearestWilderness(s)
    assert.ok(p)
    assert.equal(p.r,r)
    assert.deepEqual(s,before)
    assert.equal(g.zones.size,loaded)
    g.jump(p.i,p.j)
    for(const enemy of g.zone.objects)if(monsters.includes(enemy.kind))enemy.gone=true
    assert.equal(ratify(g),'')
    assert.equal(buildEstate(g,'house',{auto:true}),'')
    const home=s.estates[r].plots[0]
    const far=(i,j)=>Math.hypot((s.i-i)*W+home.x,(s.j-j)*H+home.y)>=townRadius
    for(const place of s.realms[r].sites)assert.ok(far(place.i,place.j))
    for(let i=s.i-10;i<=s.i+10;i++)for(let j=s.j-12;j<=s.j+12;j++){
      if(areaAt(s.seed,r,i,j,true)==='borough')assert.ok(far(i,j))
    }
  }
})
