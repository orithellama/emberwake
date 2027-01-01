import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {harvestCatalogue,harvestStack} from '../public/harvests.js'
import {woodLevel,cuttingBonus} from '../public/harvest-levels.js'
import {skillThreshold} from '../public/progression.js'
import {nearestSite,price} from '../public/realms.js'
import {quoteSale} from '../public/stores.js'
import {surveys} from '../public/starfields.js'

test('every planet has ranked trees, with no generic high-level fallback',()=>{
  for(let index=0;index<20;index++){
    const species=harvestCatalogue.filter(m=>m.index===index&&m.node==='tree')
    const levels=species.map(m=>woodLevel(m.id))
    assert.ok(levels.length>=2&&levels.every(n=>Number.isInteger(n)&&n>=1&&n<=99))
    assert.equal(new Set(levels).size,species.length)
    const g=new Game({...newGame(413),...index<4?{r:index}:{frontier:index-4,r:surveys[index-4].palette}})
    const tree=g.zone.objects.find(o=>o.kind==='tree'&&!o.gone&&!o.story)
    if(!tree)continue
    const id=harvestStack(g.s,tree),level=woodLevel(id)
    assert.ok(species.some(m=>m.id===id))
    const xp=skillThreshold(level),before=g.s.bag[id]||0
    if(level>1){
      g.s.skill.wood=xp-1
      g.gather(tree)
      assert.deepEqual([tree.cuts,g.cd,g.s.skill.wood,g.s.changes[tree.id]],[0,0,xp-1,undefined])
    }
    g.s.skill.wood=xp
    for(let n=0;n<tree.hardness;n++){g.cd=0;g.gather(tree)}
    assert.equal(tree.kind,'stump')
    assert.equal(g.s.bag[id],before+1)
    assert.ok(g.s.skill.wood>=xp+8+cuttingBonus(id))
    assert.equal(g.s.professions.construction,0)
  }
})

test('timber prices reflect species, destination, stock and finite merchant budgets',()=>{
  const g=new Game(newGame(413)),s=g.s
  Object.assign(s.bag,{gloamwood:20,riverbirch:1,ironbark:1})
  nearestSite(s).stock.wood=24
  const quote=id=>quoteSale(s,id).unit
  const local=quote('ironbark'),staple=price(s,'wood').buy
  assert.ok(quote('riverbirch')<local&&local<quote('gloamwood'))
  assert.ok(quoteSale(s,'gloamwood',20).error)
  nearestSite(s).stock.wood=80
  assert.ok(quote('ironbark')<local)
  g.jump(0,0,0,-42,'',3)
  nearestSite(s).stock.wood=24
  assert.ok(quote('ironbark')>local)
  assert.ok(price(s,'raw3tree').buy>staple)
})
