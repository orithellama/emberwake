import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stations,supplies,currentTask} from '../public/island-lessons.js'
import {scoreSkills} from '../public/score-skills.js'
import {recipes} from '../public/game.js'
import {guildRecipes} from '../public/guild-data.js'
import {bits,firstLanding,islandField,resumeIsland,tickIsland,objective} from '../public/island-rules.js'

const route=stations.flatMap(site=>site.steps)
const task=id=>route.find(step=>step.id===id)
const use=(s,buttons=bits.use,op='')=>tickIsland(s,[0,0,buttons,op,1])

test('Gullwake teaches every skill through movement, combat, supplies, controls and services',()=>{
  assert.equal(stations.length,12)
  assert.equal(new Set(stations.map(site=>site.mentor)).size,12)
  assert.deepEqual(stations.flatMap(site=>site.skills).sort(),[...scoreSkills].sort())
  const source=readFileSync(new URL('../public/art/icons.js',import.meta.url),'utf8')
  const icons=new Set(Array.from(source.matchAll(/^\s+(\w+):\s*\[/gm),m=>m[1]))
  for(const {icon} of [...Object.values(supplies),...stations,...route])
    assert.ok(icons.has(icon),'Missing icon '+icon)
  for(const step of route){
    assert.ok(step.focus||step.loot||step.menu||step.fight||step.slot,step.title)
    assert.ok(!('choices' in step||'answer' in step))
    for(const items of [step.cost,step.gain])for(const [key,n] of Object.entries(items||{})){
      assert.ok(Object.hasOwn(supplies,key),key)
      assert.ok(Number.isSafeInteger(n)&&n>0,key)
    }
  }
})

test('Gullwake uses mainland quantities for wood, cooking supplies, smithing, tailoring, alchemy and bows',()=>{
  for(const id of ['fire','bow','manaPotion']){
    assert.deepEqual(task(id==='manaPotion'?'mana':id).cost,recipes.find(r=>r.id===id).cost)
  }
  for(const [id,recipe,n=1] of [['parts','gearwork'],['braces','frame'],['vest','vest'],['tan','tan',2],['buckler','buckler'],['smelt','copper',2]]){
    const reference=guildRecipes.find(r=>r.id===recipe)
    const scaled=recipe=>Object.fromEntries(Object.entries(recipe).map(([k,v])=>[k,v*n]))
    assert.deepEqual(task(id).cost,scaled(reference.cost))
    if(!['vest','buckler'].includes(id))assert.deepEqual(task(id).gain,scaled(reference.gain))
  }
})

test('E works only in reach, takes actual swings on either tree, and leaves two stumps',()=>{
  const s=resumeIsland({station:1})
  for(let i=0;i<50;i++)use(s)
  assert.equal(s.bag.wood,undefined)
  assert.equal(s.cutsByNode,undefined)
  s.x=236;s.y=300
  assert.equal(use(s).action,'axe')
  assert.equal(use(s).action,undefined)
  for(let i=0;i<25;i++)use(s,0)
  assert.equal(islandField(s).cuts,1)
  s.x=208;s.y=290
  assert.equal(islandField(s).cuts,0)
  for(let i=0;i<25;i++)use(s)
  assert.equal(s.bag.wood,1)
  assert.deepEqual(objective(s),task('timber').focus)
  for(let i=0;i<40;i++)use(s)
  assert.equal(s.bag.wood,1)
  s.x=236;s.y=300
  assert.equal(islandField(s).cuts,1)
  for(let i=0;i<17;i++)use(s)
  assert.equal(s.bag.wood,2)
  assert.equal(islandField(s).removed.filter(o=>o.kind==='tree').length,2)
  assert.equal(currentTask(s).id,'fire')
})

test('campfire consumes two logs, wait for a bite, cook at the fire, eat once to restore HP',()=>{
  const s=resumeIsland({station:2})
  s.x=363;s.y=303
  s.bag.wood=1
  assert.ok(use(s,0,'6').hint)
  assert.equal(s.bag.wood,1)
  s.bag.wood=2
  use(s,0,'6')
  assert.ok(islandField(s).fire)
  assert.equal(s.bag.wood,undefined)
  s.y=269
  use(s)
  assert.ok(islandField(s).line)
  assert.ok(use(s).hint)
  assert.equal(s.bag.fish,undefined)
  for(let i=0;i<40;i++)use(s,0)
  use(s)
  assert.equal(s.bag.fish,1)
  assert.ok(use(s,0,'menu:cook').hint)
  assert.equal(s.bag.fish,1)
  s.y=300
  use(s,0,'menu:cook')
  assert.equal(s.bag.fish,undefined)
  assert.equal(s.bag.fillet,1)
  const hp=s.hp
  use(s,0,'menu:eat')
  assert.equal(s.hp,hp+18)
  assert.equal(s.bag.fillet,undefined)
  assert.equal(currentTask(s).id,'pick')
})

test('retired quiz checkpoints keep their stop with playable supplies and graduates remain complete',()=>{
  for(let i=0;i<stations.length;i++){
    const s=resumeIsland({station:i,step:3,bag:{bogus:1}})
    assert.equal(s.step,0)
    assert.equal(s.station,i)
    assert.ok(!s.bag.bogus)
    assert.equal(resumeIsland(s),s)
  }
  assert.deepEqual(resumeIsland({complete:true}),{complete:true})
  assert.equal(firstLanding().bank,0)
})
