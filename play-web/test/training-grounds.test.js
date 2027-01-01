import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {monsters} from '../public/world.js'
import {trainingGrounds} from '../public/frontier-ecology.js'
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
