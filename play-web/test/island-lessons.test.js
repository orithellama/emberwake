import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stations,supplies,lessonResult} from '../public/island-lessons.js'
import {scoreSkills} from '../public/score-skills.js'
import {recipes} from '../public/game.js'
import {guildRecipes} from '../public/guild-data.js'

const route=stations.flatMap(site=>site.steps)
const action=id=>route.find(step=>step.answer===id)

test('Gullwake visits twelve mentors and teaches every skill on the path to Bloomreach',()=>{
  assert.deepEqual(stations.map(({x,y})=>[x,y]),[
    [106,322],[254,322],[396,322],[534,322],
    [534,200],[396,200],[254,200],[106,200],
    [106,84],[254,84],[396,84],[534,84]
  ])
  assert.equal(new Set(stations.map(site=>site.mentor)).size,12)
  assert.deepEqual(stations.flatMap(site=>site.skills).sort(),[...scoreSkills].sort())
  assert.deepEqual(route.flatMap(s=>s.trial?[s.trial]:[]),['chop','fish','forge','dodge','land'])
  const final=route.at(-1)
  assert.equal(final.choices.find(c=>c.id===final.answer).label,'Sail to Bloomreach')
})

test('prompts fit the lesson panel and use existing inventory artwork',()=>{
  // icon() falls back to a relic for unknown keys, so check the original designs.
  const source=readFileSync(new URL('../public/art/icons.js',import.meta.url),'utf8')
  const icons=new Set(Array.from(source.matchAll(/^\s+(\w+):\s*\[/gm),m=>m[1]))
  const checkIcon=key=>assert.ok(icons.has(key),'Missing icon '+key)
  for(const item of Object.values(supplies))checkIcon(item.icon)
  for(const site of stations){
    checkIcon(site.icon)
    assert.ok(site.steps.length>=3&&site.steps.length<=6,site.title)
    for(const step of site.steps){
      assert.ok(step.text.length<=96,step.text)
      assert.ok(step.choices.length>=2&&step.choices.length<=4,step.text)
      assert.equal(new Set(step.choices.map(c=>c.id)).size,step.choices.length)
      assert.ok(step.choices.some(c=>c.id===step.answer))
      if(step.desktop||step.touch){
        assert.ok(step.desktop?.length<=65,step.text)
        assert.ok(step.touch?.length<=65,step.text)
      }
      for(const option of step.choices){
        checkIcon(option.icon)
        assert.ok(option.label.length<=21,option.label)
        if(option.id!==step.answer)assert.ok(option.hint?.trim(),option.label)
      }
      for(const items of [step.cost,step.gain]){
        for(const [key,n] of Object.entries(items||{})){
          assert.ok(Object.hasOwn(supplies,key),key)
          assert.ok(Number.isSafeInteger(n)&&n>0,key)
        }
      }
    }
  }
})

test('a player can try every wrong answer, reshuffle and finish with an empty satchel',()=>{
  let bag={}
  for(const step of route){
    Object.freeze(bag)
    const shuffled={...step,choices:[...step.choices].reverse()}
    for(const option of shuffled.choices){
      if(option.id===step.answer)continue
      assert.deepEqual(lessonResult(shuffled,bag,option.id),{ok:false,message:option.hint})
    }
    assert.equal(lessonResult(shuffled,bag,'unknown').ok,false)
    const result=lessonResult(shuffled,bag,step.answer)
    assert.ok(result.ok,step.text+' '+result.message)
    assert.notEqual(result.bag,bag)
    assert.equal(result.message,step.success)
    bag=result.bag
    assert.ok(Object.keys(bag).length<=8,step.text)
    assert.ok(Object.values(bag).every(n=>Number.isSafeInteger(n)&&n>0))
    if(step.answer==='light')assert.deepEqual(bag,{beacon:1})
  }
  assert.deepEqual(bag,{})
})

test('missing any ingredient rejects the entire exchange without changing earlier stacks',()=>{
  for(const step of route){
    for(const item of Object.keys(step.cost||{})){
      const partial=Object.freeze({...step.cost,[item]:step.cost[item]-1})
      const result=lessonResult(step,partial,step.answer)
      assert.equal(result.ok,false,step.text)
      assert.ok(result.message.includes(supplies[item].label))
      assert.equal(result.bag,undefined)
    }
  }
})

test('island practice follows live camp, equipment and guild recipes',()=>{
  for(const id of ['fire','bow','manaPotion']){
    const answer=id==='manaPotion'?'mana':id
    assert.deepEqual(action(answer).cost,recipes.find(r=>r.id===id).cost)
  }
  for(const [answer,recipe] of [['parts','gearwork'],['braces','frame'],['vest','vest']]){
    const reference=guildRecipes.find(r=>r.id===recipe)
    assert.deepEqual(action(answer).cost,reference.cost)
    if(answer!=='vest')assert.deepEqual(action(answer).gain,reference.gain)
  }
})
