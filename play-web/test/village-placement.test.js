import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {buildEstate,estateIssue,moveEstate,removalIssue,removeEstate,estateRefund,collectEstate} from '../public/homestead.js'
import {realm,directive} from '../public/realms.js'
import {raw} from '../public/harvests.js'
import {capacity,stacks} from '../public/pack.js'
import {exactRegion,openSite,resettle} from './estate-fixtures.js'

function start(){
  const g=new Game(newGame(420))
  openSite(g,50)
  assert.deepEqual([g.s.x,g.s.y],[50,-120],'The test site must not displace the builder')
  resettle(g,'Village')
  Object.assign(g.s.bag,{wood:200,ore:100,coin:500})
  return g
}
const reload=g=>new Game(structuredClone(g.s))
const house=g=>assert.equal(buildEstate(g,'house',{x:-62,y:-150,name:'Starlight'}),'')
const market=g=>assert.equal(buildEstate(g,'market',{x:50,y:-150}),'')
const plots=g=>g.s.estates[0].plots
const townObjects=g=>g.zone.objects.filter(o=>o.estate)

test('exact plans never fall back to another lot or spend on a blocked preview',()=>{
  const g=start(),s=g.s,bag={...s.bag}
  for(const [x,y] of [[50,-120],[50.3,-150],[-62,undefined],[undefined,undefined],[226,0],[-162,100],[55,19]]){
    assert.ok(estateIssue(g,'house',x,y))
    assert.ok(buildEstate(g,'house',{x,y}))
  }
  const tent={kind:'camp',camp:{type:'tent'},x:-62,y:-150}
  g.zone.objects.push(tent)
  assert.ok(buildEstate(g,'house',{x:-62,y:-150}))
  g.zone.objects.pop()
  assert.equal(estateIssue(g,'house',-62,-150),'')
  assert.deepEqual(s.bag,bag)
  assert.equal(s.estates[0],undefined)
  house(g)
  assert.equal(plots(g)[0].x,-62)
  assert.equal(plots(g)[0].y,-150)
  assert.match(estateIssue(g,'market',-62,-70),/more space/)
  assert.ok(buildEstate(g,'market',{x:-62,y:-70}))
  assert.equal(plots(g).length,1)
})

test('a new lane cannot be paved over an existing camp far from either building',()=>{
  const g=start()
  house(g)
  assert.equal(estateIssue(g,'market',162,-150),'')
  g.zone.objects.push({kind:'camp',camp:{type:'tent'},x:70,y:-104})
  assert.match(buildEstate(g,'market',{x:162,y:-150}),/lane/)
  assert.deepEqual(g.zone.roads,[])
  assert.equal(plots(g).length,1)
})

test('rearranging preserves doorstep, lanes, job and payday data across a reload',()=>{
  const g=start(),s=g.s
  house(g)
  market(g)
  assert.equal(directive(g,'workers'),'')
  assert.equal(directive(g,'assign',{slot:0,job:'logger'}),'')
  s.workMinutes+=359
  const before={...s.bag},xp=s.skill.craft,craft=s.professions.construction
  const previous=g.zone.estateSize,road=g.zone.roads
  assert.ok(moveEstate(g,'house',50,-150))
  assert.equal(moveEstate(g,'market',30,-60),'')
  assert.equal(moveEstate(g,'house',-90,-140),'')
  assert.notEqual(g.zone.estateSize,previous)
  assert.notDeepEqual(g.zone.roads,road)
  assert.deepEqual(g.zone.plaza,[-90,-114,32,18])
  assert.deepEqual(s.bag,before)
  assert.equal(s.professions.construction,craft)
  assert.equal(s.skill.craft,xp)
  const next=reload(g)
  assert.deepEqual(plots(next),plots(g))
  assert.deepEqual(next.zone.roads,g.zone.roads)
  assert.deepEqual(next.s.respawn,{r:0,i:exactRegion[0],j:exactRegion[1],x:-90,y:-118,inside:''})
  assert.deepEqual(next.s.waystones[next.zone.key],{...next.s.respawn,name:'Starlight'})
  assert.deepEqual(realm(next.s).d.jobs,['logger'])
  next.s.workMinutes++
  assert.match(removalIssue(next,'market'),/income/)
  assert.deepEqual(collectEstate(next),{coin:2})
})

test('dismantling respects dependencies, returns materials once and clears all streets at the final house',()=>{
  const g=start(),s=g.s
  house(g)
  market(g)
  assert.equal(buildEstate(g,'bank',{x:162,y:-150}),'')
  assert.equal(directive(g,'workers'),'')
  assert.equal(directive(g,'wall'),'')
  const refund=estateRefund(g,'bank'),bag={...s.bag}
  assert.ok(removeEstate(g,'house'))
  assert.match(removeEstate(g,'market'),/Crown Bank/)
  assert.deepEqual(s.bag,bag)
  assert.equal(removeEstate(g,'bank'),'')
  assert.deepEqual(refund,{wood:5,ore:3})
  assert.equal(s.bag.wood,bag.wood+5)
  assert.equal(s.bag.ore,bag.ore+3)
  assert.equal(s.bag.coin,bag.coin)
  assert.ok(removeEstate(g,'bank'))
  assert.equal(s.bag.ore,bag.ore+3)
  assert.equal(removeEstate(g,'market'),'')
  assert.match(removeEstate(g,'house'),/walls/)
  assert.equal(removeEstate(g,'wall'),'')
  assert.equal(g.domain().defense,0)
  assert.equal(removeEstate(g,'house'),'')
  assert.equal(s.respawn,null)
  assert.equal(s.waystones[g.zone.key],undefined)
  assert.equal(s.estates[0],undefined)
  assert.equal(g.zone.estateName,undefined)
  assert.equal(g.zone.roads,undefined)
  assert.equal(townObjects(g).length,0)
  const next=reload(g)
  assert.equal(townObjects(next).length,0)
  assert.equal(realm(next.s).d.charter,3)
  house(next)
  assert.equal(townObjects(next).filter(o=>o.employee!==undefined).length,1)
})

test('a full pack, a remote village and an unrelated respawn are safe during edits',()=>{
  const g=start(),s=g.s
  house(g)
  s.bag.wood=0
  for(const k in raw){
    if(stacks(s).length>=capacity(s))break
    s.bag[k]=1
  }
  assert.match(removeEstate(g,'house'),/full/)
  assert.equal(plots(g).length,1)
  g.jump(0,0,0,-42)
  assert.ok(removeEstate(g,'house'))
  assert.ok(moveEstate(g,'house',-90,-140))
  openSite(g,50)
  s.bag.wood=2
  s.bag[Object.keys(raw)[0]]=0
  const point={r:0,i:exactRegion[0],j:exactRegion[1],x:115,y:100,inside:''}
  s.respawn={...point}
  assert.equal(moveEstate(g,'house',-90,-140),'')
  assert.deepEqual(s.respawn,point)
  assert.equal(removeEstate(g,'house'),'')
  assert.deepEqual(s.respawn,point)
})
