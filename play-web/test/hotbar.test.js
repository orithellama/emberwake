import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {validate} from '../public/voyage.js'
import {actions,assignSlot,defaults,initHotbar,present,shortcutKey,useSlot} from '../public/hotbar.js'
import {bindMove,preparedSpell,selected} from '../public/disciplines.js'
import {drawnStyle,equip,nightWeapons} from '../public/gear.js'
import {skillThreshold} from '../public/progression.js'

function reload(s){
  const save=JSON.parse(JSON.stringify(s))
  validate(save)
  return new Game(save)
}

test('older couriers keep their shortcuts and prepared spell, with a separate layout per save',()=>{
  const old=new Game(newGame(10)).s
  assert.ok(bindMove(old,'spell','air'))
  delete old.hotbar
  delete old.bag.manaPotion
  const {s}=reload(old)
  assert.deepEqual(s.hotbar,['weapon','axe','pick','potion','shroom','fire','bow','spell'])
  assert.equal(present(s,'spell').icon,preparedSpell(s).icon)
  assert.equal(shortcutKey(s,'spell'),'8')
  assert.equal(s.bag.manaPotion,0)
  assert.ok(assignSlot(s,0,'spell'))
  assert.equal(shortcutKey(s,'weapon'),'8')
  assert.equal(shortcutKey(s,'spell'),'1')
  assert.ok(assignSlot(s,6,''))
  assert.ok(assignSlot(s,4,''))
  assert.deepEqual(reload(s).s.hotbar,s.hotbar)
  assert.deepEqual(reload(old).s.hotbar,defaults)
})

test('bad layouts reset and invalid assignments leave all eight shortcuts intact',()=>{
  const sparse=[...defaults]
  delete sparse[4]
  for(const hotbar of [null,{},'weapon',defaults.slice(1),[...defaults,'sword'],sparse,['axe',...defaults.slice(1)],
    ...[123,null,{},'constructor','__proto__','spell:missing'].map(id=>[id,...defaults.slice(1)])]){
    const s={hotbar}
    initHotbar(s)
    assert.deepEqual(s.hotbar,defaults)
  }
  const {s}=new Game(newGame(10))
  for(const i of [-1,8,1.5,'2',NaN])assert.equal(assignSlot(s,i,'drink'),false)
  for(const id of ['constructor','spell:missing',null,{}])assert.equal(assignSlot(s,0,id),false)
  assert.deepEqual(s.hotbar,defaults)
})

test('moving a mana potion swaps actions and uses the displayed stack without changing tools',()=>{
  const g=new Game(newGame(10)),{s}=g
  s.bag.manaPotion=2
  s.hp=10
  s.adventure.mana=0
  assert.ok(assignSlot(s,7,'manaPotion'))
  assert.ok(assignSlot(s,3,'manaPotion'))
  assert.equal(shortcutKey(s,'spell'),'')
  assert.equal(shortcutKey(s,'potion'),'8')
  assert.equal(shortcutKey(s,'manaPotion'),'4')
  const next=reload(s),a=next.s.adventure
  useSlot(next,2)
  useSlot(next,3,()=>assert.fail('Drinking should not interrupt travel'))
  assert.equal(a.mana,Math.ceil(next.maxMana*.4))
  assert.equal(present(next.s,'manaPotion').quantity(next.s),1)
  assert.equal(next.s.hp,10)
  useSlot(next,7)
  assert.equal(next.s.hp,46)
  assert.equal(next.s.bag.potion,1)
  assert.equal(next.s.slot,2)
  a.mana=next.maxMana
  useSlot(next,3)
  assert.equal(next.s.bag.manaPotion,1)
})

test('eight positions can select any weapon family and return to tools without changing equipment',()=>{
  const g=new Game(newGame(10)),{s}=g
  s.level=8
  for(const id of ['sword','staff','gun'])s.mastery[id]=skillThreshold(65)
  s.professions.marksmanship=skillThreshold(65)
  s.armory.owned=nightWeapons.map(({id})=>({id,count:1}))
  for(const w of nightWeapons)assert.ok(equip(g,w.id))
  const kit={...s.armory.equipped}
  for(const [index,weapon] of nightWeapons.entries()){
    assert.ok(assignSlot(s,index+4,weapon.slot))
    useSlot(g,index+4)
    assert.equal(drawnStyle(s),weapon.slot)
    const view=present(s,weapon.slot)
    assert.equal(view.hand.id,weapon.id)
    assert.ok(view.active(s))
  }
  assert.ok(assignSlot(s,7,'axe'))
  useSlot(g,7)
  assert.equal(s.slot,1)
  assert.equal(drawnStyle(s),'')
  useSlot(g,0)
  assert.equal(drawnStyle(s),'sword')
  assert.deepEqual(s.armory.equipped,kit)
})

test('supply shortcuts draw from live food, flask, aether and oxygen stores',()=>{
  const g=new Game(newGame(10)),{s}=g,a=s.adventure
  Object.assign(a,{hunger:100,thirst:100,oxygen:20,mana:0})
  s.fishing.meals[0]=1
  s.bag.raw1shroom=1
  s.bag.roseberry=1
  const ids=['drink','ionFizz','breathe','food:raw1shroom','meal:0','food:roseberry','eat']
  for(const [i,id] of ids.entries()){
    assert.ok(assignSlot(s,i,id))
    const count=actions.get(id).quantity
    const before=count(s)
    useSlot(g,i)
    assert.equal(count(s),before-1,id)
  }
  assert.equal(a.hunger,0)
  assert.equal(a.thirst,0)
  assert.equal(a.water,1)
  assert.equal(a.mana,35)
  assert.equal(a.oxygen,90)
  assert.equal(s.bag.shroom,3)
  assert.equal(s.bag.crystal,1)
  useSlot(g,1)
  assert.equal(s.bag.crystal,1,'No aether spent when thirst is already satisfied')
})

test('empty and unavailable actions lead to their menus, and gameplay shortcuts pause during building or defeat',()=>{
  const panels=[]
  const g=new Game(newGame(10),(type,id)=>{if(type==='panel')panels.push(id)})
  assert.ok(present(g.s,'bow').locked)
  assert.ok(present(g.s,'spell').locked)
  assert.ok(assignSlot(g.s,1,''))
  assert.ok(assignSlot(g.s,2,'menu:map'))
  for(const i of [6,7,1,2])useSlot(g,i)
  assert.deepEqual(panels,['craft','grimoire','hotbar','map'])
  assert.ok(assignSlot(g.s,0,'sneak'))
  for(const field of ['building','fallen','victory']){
    g[field]=true
    useSlot(g,0)
    assert.equal(g.s.adventure.stealth,false)
    g[field]=false
  }
  useSlot(g,0)
  assert.ok(present(g.s,'sneak').active(g.s))
})

test('guard and movement shortcuts share stamina and cooldowns with the regular controls',()=>{
  const g=new Game(newGame(10)),{s}=g
  assert.ok(assignSlot(s,2,'guard'))
  assert.ok(assignSlot(s,5,'movement'))
  assert.ok(bindMove(s,'skill','jump'))
  assert.equal(present(s,'movement').detail,'Jump')
  useSlot(g,2)
  assert.ok(actions.get('guard').cooldown(g)>0)
  useSlot(g,2)
  assert.equal(s.adventure.stamina,86)
  useSlot(g,5)
  assert.equal(g.motion.id,'jump')
  assert.equal(actions.get('movement').cooldown(g),g.blinkCD)
  g.mobility()
  assert.equal(s.adventure.stamina,62)
})

test('individual spells respect unlocks, keep the book intact and share recovery with the normal attack',()=>{
  const g=new Game(newGame(10)),{s}=g
  g.zone.objects=[{kind:'slime',id:'target',x:s.x,y:s.y+24,hp:999,max:999,stunned:30}]
  assert.ok(bindMove(s,'spell','air'))
  assert.equal(assignSlot(s,0,'spell:gust'),false)
  // A saved binding cannot bypass level checks at cast time.
  s.hotbar[0]='spell:gust'
  useSlot(g,0)
  assert.equal(g.cd,0)
  assert.equal(s.adventure.mana,100)
  g.train('magic',skillThreshold(3))
  assert.ok(assignSlot(s,0,'spell:gust'))
  assert.ok(assignSlot(s,1,'spell:staff'))
  assert.ok(g.selectStyle('gun'))
  const main=selected(s,'staff'),book=preparedSpell(s),mana=s.adventure.mana
  const pinned=actions.get('spell:gust').spell
  let stopped=false
  useSlot(g,0,()=>{stopped=true})
  assert.ok(stopped)
  assert.equal(g.swing.art,pinned)
  assert.ok(g.cd>0)
  useSlot(g,1)
  useSlot(g,7)
  g.attack()
  assert.equal(g.fx.filter(f=>f.shot).length,1)
  assert.equal(s.adventure.mana,mana-pinned.cost)
  assert.equal(s.adventure.stamina,100)
  g.tick(g.cd+.01)
  useSlot(g,7)
  assert.equal(g.swing.art,book)
  assert.equal(selected(s,'staff'),main)
  assert.equal(preparedSpell(s),book)
  assert.equal(drawnStyle(s),'gun')
  assert.deepEqual(reload(s).s.hotbar,s.hotbar)
})
