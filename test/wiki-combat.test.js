import test from 'node:test'
import assert from 'node:assert/strict'
import {byId} from '../public/catalogue.js'
import {disciplines} from '../public/disciplines.js'
import {Game,newGame} from '../public/game.js'
import {attackInterval,gearCount,gearInfo,rightHand,weaponTool} from '../public/gear.js'
import {actions,defaults} from '../public/hotbar.js'
import {regalia,regaliaGear} from '../public/regalia.js'
import {eliteKinds} from '../public/bloodsteel.js'
import {realmBosses,storyBosses,sentinels,surveyBosses,hiddenBosses} from '../public/boss-roster.js'
import {weaknessOf} from '../public/adventure.js'

test('the Fighting book links every art once at its live unlock level and names the matching special',()=>{
  const rows=Object.values(byId.get('guide-techniques').refs).flat()
  const arts=Object.values(disciplines).flat()
  assert.equal(rows.length,arts.length)
  for(const art of arts){
    const id='art-'+art.id
    const [text]=rows.find(([,target])=>target===id)
    assert.ok(text.includes(art.name)&&text.includes(art.special)&&text.includes('Lv. '+art.level+' ·'))
    const page=byId.get(id)
    assert.ok(page.related.includes('guide-techniques'))
    assert.equal(page.stats.Reach,art.range+' px')
  }
})

test('weapon pages report the equipped slot and attack interval, and every outfit links its armor pieces',()=>{
  const labels={sword:'Melee',staff:'Magic',bow:'Ranged',gun:'Gun'}
  for(let id=0;id<gearCount;id++){
    const item=gearInfo(id)
    if(!rightHand.includes(item.slot))continue
    const page=byId.get('gear-'+id)
    assert.equal(page.stats['Weapon slot'],labels[weaponTool(item.slot)],page.name)
    assert.equal(parseInt(page.stats['Attack interval']),Math.round(100*attackInterval(item)),page.name)
  }
  const outfits=byId.get('guide-outfits')
  assert.equal(Object.values(outfits.refs).flat().length,regalia.length)
  for(const set of regalia){
    const ids=regaliaGear.filter(item=>item.uniform===set.index).map(item=>'gear-'+item.id)
    assert.ok(outfits.refs[set.label].some(([,id])=>id===ids[1]))
    for(const id of ids){
      const p=byId.get(id)
      assert.equal(p.stats['Helmet + torso + legs'],outfits.stats[set.label])
      assert.ok(ids.every(key=>key===id||p.related.includes(key)))
    }
  }
})

test('the hotbar guide follows the saved default layout and links both sources of instant mana',()=>{
  const page=byId.get('guide-hotbar')
  const names=[page.stats['Defaults 1–4'],page.stats['Defaults 5–8']].flatMap(line=>line.split(' · '))
  assert.deepEqual(names,defaults.map(id=>actions.get(id).name))
  for(const target of ['recipe-manaPotion','adventure-ionFizz'])assert.ok(page.related.includes(target))
})

test('the worked mastery example agrees with XP awarded for real hits',()=>{
  const xp=options=>{
    const g=new Game(newGame(413))
    const foe={kind:'slime',x:5,y:5,max:150,hp:150,native:{},...options}
    assert.equal(g.hit(foe,60,'sword'),60)
    return g.s.mastery.sword
  }
  const elite=xp({elite:eliteKinds[0]}),veteran=xp({native:{veteran:true}}),ordinary=xp({})
  const page=byId.get('guide-training')
  assert.deepEqual(page.stats.Example.match(/\d+/g).map(Number),[60,elite,veteran,ordinary])
  for(const trait of eliteKinds)assert.equal(byId.get('guide-elites').stats[trait.name],trait.trait)
})

test('all story and survey bosses point to their live elemental counter and reaction guide',()=>{
  for(const family of ['guardian','sentinel','survey-guardian','hidden-guardian','chief']){
    const bosses={guardian:realmBosses,sentinel:sentinels,'survey-guardian':surveyBosses,'hidden-guardian':hiddenBosses,chief:storyBosses}[family]
    for(const [index,boss] of Object.entries(bosses)){
      const p=byId.get(family+'-'+index)
      if(family==='chief'&&realmBosses.includes(boss))continue
      assert.equal(p.stats.Weakness.toLowerCase(),weaknessOf(null,boss))
      assert.ok(p.related.includes('guide-reactions'))
    }
  }
})
