import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {shipModels,shipNames,selectShip} from '../public/flight.js'
import {worldPages} from '../public/wiki-world.js'
import {Expedition} from '../public/space.js'
import {sortie} from '../public/dogfight.js'
import {flightStats} from '../public/upgrades.js'

test('hull perks add to fleet installations, change with the selected ship and disappear on Moth',()=>{
  const game=new Game(newGame(21)),s=game.s
  Object.assign(s.upgrades,{thrusters:2,cannons:1,drill:3})
  const base=flightStats(s.upgrades)
  const specs=[[20,0,0],[0,12,0],[0,0,30],[12,0,20],[0,24,0],[15,15,15]]
  for(const [i,values] of specs.entries()){
    Object.assign(s.bag,{coin:8000,crystal:100})
    assert.ok(selectShip(game,i+1))
    const {systems}=new Expedition(game)
    for(const [j,key] of ['thrust','fireRate','drilling'].entries()){
      assert.equal(Math.round((systems[key]-base[key])*100),values[j])
    }
    const fight=sortie(0,21,false,s.upgrades,shipModels[i+1].bonus)
    assert.equal(fight.systems.fireRate,systems.fireRate)
  }
  assert.ok(selectShip(game,0))
  assert.deepEqual(new Expedition(game).systems,base)
})

test('the free shuttle and every purchased hull keep their IDs across saves',()=>{
  const game=new Game(newGame(413)),s=game.s
  assert.deepEqual(shipNames.slice(0,3),['Moth','Kestrel','Sunbell'])
  assert.equal(shipNames.length,7)
  assert.deepEqual(s.fleet,[0])
  assert.equal(s.shipIndex,0)
  s.upgrades.engine=2
  const sheets=worldPages()
  for(const [index,ship] of shipModels.entries()){
    const page=sheets.find(p=>p.id==='ship-'+ship.name.toLowerCase())
    assert.equal(page.art[2],index)
    assert.equal(page.stats.Class,ship.role)
    if(!index)continue
    assert.ok(ship.coin>shipModels[index-1].coin&&ship.crystal>shipModels[index-1].crystal)
    assert.equal(page.stats.Cost,ship.coin.toLocaleString('en-US')+' crowns and '+ship.crystal+' aether')
    Object.assign(s.bag,{coin:ship.coin,crystal:ship.crystal})
    assert.ok(selectShip(game,index))
    assert.equal(s.bag.coin+s.bag.crystal,0)
    assert.ok(!selectShip(game,index))
    const saved=new Game(JSON.parse(JSON.stringify(s))).s
    assert.deepEqual(saved.fleet,s.fleet)
    assert.equal(saved.shipIndex,index)
    assert.equal(saved.upgrades.engine,2)
    assert.ok(selectShip(game,0))
    assert.ok(selectShip(game,index))
    assert.equal(s.bag.coin+s.bag.crystal,0)
  }
  assert.deepEqual(s.fleet,shipModels.map((_,i)=>i))
})

test('legacy ownership stays free and invalid or unaffordable purchases have no effect',()=>{
  const old=newGame(413)
  old.fleet=[1,2,2,'5',1.5,7,-1]
  old.shipIndex=2
  const game=new Game(old)
  assert.deepEqual(old.fleet,[0,1,2])
  assert.equal(old.shipIndex,2)
  assert.ok(selectShip(game,1))
  const {coin,crystal}=shipModels[6]
  for(const funds of [{coin:coin-1,crystal},{coin,crystal:crystal-1}]){
    Object.assign(old.bag,funds)
    const before=JSON.stringify(old)
    for(const index of [6,7,'6',-1,1.3,NaN])assert.ok(!selectShip(game,index))
    assert.equal(JSON.stringify(old),before)
  }
})
