import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {monsters,region} from '../public/world.js'
import {habitat,trainingGrounds} from '../public/frontier-ecology.js'
import {planetBounds,coastAt} from '../public/planet-bounds.js'
import {raiderGroup} from '../public/raiders.js'
import {planetSeed} from '../public/frontier.js'
import {surveys} from '../public/starfields.js'

const pack=z=>z.objects.filter(o=>!o.gone&&monsters.includes(o.kind))
test('training previews match the ordinary spawns on all 20 worlds and leave the map unexplored',()=>{
  const states=[0,1,2,3].map(r=>({...newGame(413),r})).concat(
    surveys.map(({palette:r},frontier)=>({...newGame(planetSeed(413,frontier)),r,frontier})))
  for(const state of states){
    const game=new Game(state)
    const saved=structuredClone(game.s),loaded=game.zones.size
    const sites=trainingGrounds(game.s)
    assert.deepEqual(sites.map(o=>o.name),['I','II','III','IV'])
    assert.deepEqual(game.s,saved)
    assert.equal(game.zones.size,loaded)
    assert.ok(pack(game.zone).every(e=>!e.native?.veteran))
    for(const [index,{z,low,high}] of sites.entries()){
      assert.equal(raiderGroup(z),null)
      const enemies=pack(game.at(z.i,z.j))
      assert.ok(enemies.length>=2)
      assert.ok(low>220)
      for(const e of enemies){
        assert.equal(e.native.veteran,index+1)
        assert.ok(!e.boss&&!e.native.lair&&e.max>=low&&e.max<=high)
      }
    }
  }
})

test('offshore hunts still offer all four ranks without directing players to sea or town',()=>{
  for(const frontier of [undefined,0,14]){
    const seed=frontier==null?413:planetSeed(413,frontier)
    const r=surveys[frontier]?.palette??0
    const {maxI,maxJ,islands}=planetBounds(seed,r,frontier)
    const i=maxI-1,j=maxJ-1
    const sea=region(seed,r,i,j,frontier)
    assert.equal(sea.type,'sea')
    assert.deepEqual(habitat(sea),[])
    const city=islands.find(p=>p.folk)
    const town=region(seed,r,city.i,city.j,frontier)
    assert.equal(town.type,'borough')
    assert.deepEqual(habitat(town),[])
    const game=new Game({...newGame(seed),r,frontier})
    for(const origin of [sea,town]){
      const sites=trainingGrounds({...game.s,i:origin.i,j:origin.j})
      assert.deepEqual(sites.map(o=>o.name),['I','II','III','IV'])
      for(const [index,{z}] of sites.entries()){
        assert.ok(z.type===z.biome&&coastAt(z)>0)
        const enemies=pack(game.at(z.i,z.j))
        assert.ok(enemies.length>=2)
        assert.ok(enemies.every(e=>e.native.veteran===index+1))
      }
    }
  }
})

test('113 and 220 damage spells keep their full force against durable veterans',()=>{
  for(const damage of [113,220]){
    const g=new Game({...newGame(413),level:20,style:'staff'})
    const [,,third,fourth]=trainingGrounds(g.s)
    for(const {z} of [third,fourth]){
      g.jump(z.i,z.j)
      const e=pack(g.zone)[0],xp=g.s.skill.combat
      const count=Math.ceil(e.max/damage)
      assert.ok(count>=(z===third.z?5:7))
      for(let i=0;i<count;i++){
        assert.ok(!e.gone)
        const before=e.hp
        g.hit(e,damage,'staff','arc')
        assert.equal(before-e.hp,damage)
      }
      assert.ok(e.gone)
      assert.ok(g.s.skill.combat-xp>18)
      assert.equal(g.s.changes[e.id].returnAt,g.s.huntTime+300)
    }
  }
})
