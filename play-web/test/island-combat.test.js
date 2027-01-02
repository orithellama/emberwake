import test from 'node:test'
import assert from 'node:assert/strict'
import {combatField,fight} from '../public/island-combat.js'
import {disciplines} from '../public/disciplines.js'

const student=(x=254,y=200,weapon='sword')=>({x,y,dir:0,weapon,hp:50,mp:40,sneak:false,bag:{}})
const step=(s,id,input={})=>fight(s,id,input,.05)
const attack={attack:true}
function play(s,id,input,frames=160){
  for(let i=0;i<frames;i++){
    const event=step(s,id,input)
    if(event.done||i===frames-1)return event
  }
}

test('each pasture fight needs a sword in reach and leaves a separate pickup at the kill',()=>{
  const s=student()
  assert.equal(play(s,'hunt',attack,20).done,false)
  for(const [x,y] of [[510,294],[559,278]]){
    s.combat=null
    const cow=combatField(s,'hunt').focus
    assert.deepEqual([cow.kind,cow.x,cow.y],['cow',x,y])
    assert.equal(s.combat,null)
    s.x=x-24;s.y=y
    s.weapon='bow'
    assert.match(step(s,'hunt',attack).hint,/sword/)
    s.weapon='sword'
    assert.equal(step(s,'hunt',attack).action,'sword')
    assert.equal(step(s,'hunt',attack).action,undefined,'respect recovery between hits')
    const before={...s.bag},result=play(s,'hunt',attack)
    assert.equal(result.done,true)
    assert.deepEqual(result.drop,{x,y})
    assert.deepEqual(s.bag,before)
    s.bag.cowhide=1
  }
})

test('the bow volley lands three separate shots, including across JSON saves and weapon switches',()=>{
  const s=student(317,206,'gun')
  assert.equal(play(s,'volley',attack,30).done,false)
  for(let n=3;n>0;n--){
    s.weapon='bow'
    let release
    for(let i=0;i<15&&!release;i++)release=step(s,'volley',attack).action
    assert.equal(release,'bow')
    const {objects,shots}=combatField(s,'volley')
    assert.equal(objects.length,n)
    assert.equal(shots.length,1)
    assert.equal(shots[0].kind,'bow')
    assert.ok(shots[0].dx<0)
    s.weapon='gun'
    const saved=JSON.parse(JSON.stringify(s))
    assert.deepEqual(play(s,'volley',{},6),play(saved,'volley',{},6))
    assert.deepEqual(s,saved)
    assert.equal(combatField(s,'volley').objects.length,n-1)
  }
  assert.equal(step(s,'volley').done,true)
  assert.equal(step(s,'pistol',attack).action,'gun')
  assert.equal(combatField(s,'pistol').shots[0].kind,'gun')
  assert.equal(play(s,'pistol',{}).done,true)
})

test('Air dart spends its actual MP cost on release and running dry never traps a student',()=>{
  const s=student(),cost=disciplines.staff.find(a=>a.id==='air').cost
  assert.equal(step(s,'air',attack).action,undefined)
  s.weapon='staff';s.x=550
  assert.equal(step(s,'air',attack).action,undefined)
  assert.equal(s.mp,40)
  s.x=254
  assert.equal(step(s,'air',attack).action,'staff')
  assert.equal(s.mp,40-cost)
  assert.equal(play(s,'air',{}).done,true)
  const empty=student(254,200,'staff')
  empty.mp=0
  assert.equal(step(empty,'air',attack).action,undefined)
  assert.equal(play(empty,'air',attack).done,true)
  assert.equal(empty.mp,0)
})

test('guard and dodge each need their own response during a live warning, resolved on impact',()=>{
  for(const id of ['dodge','guard']){
    const s=student(),wrong=id==='dodge'?'guard':'dodge'
    const missed=play(s,id,{[wrong]:true,attack:true},18)
    assert.equal(missed.done,false)
    assert.ok(s.hp<50)
    const hp=s.hp
    assert.equal(step(s,id,{[id]:true}).action,undefined,'too early during recovery')
    for(let i=0;i<20&&!combatField(s,id).alert;i++)step(s,id)
    const start=combatField(s,id)
    assert.equal(start.alert,id)
    const response=step(s,id,{[id]:true})
    assert.equal(response.done,false)
    assert.equal(response.action,id==='dodge'?'boots':'shield')
    assert.ok(combatField(s,id).windup<start.windup)
    assert.equal(play(s,id,{},20).done,true)
    assert.equal(s.hp,hp)
    if(id==='dodge')assert.ok(Math.hypot(s.x-254,s.y-200)>42)
    else assert.equal(s.dir,2)
  }
})

test('leaving the attack radius avoids injury, while a late roll can evade even at a boundary',()=>{
  const s=student()
  step(s,'guard',{guard:true})
  s.x+=50
  assert.equal(play(s,'guard',{},17).done,false,'a block needs contact')
  s.x=254
  step(s,'dodge')
  s.y=66
  assert.equal(play(s,'dodge',{},18).done,false)
  assert.equal(s.hp,50)
  for(let i=0;i<50;i++){
    const field=combatField(s,'dodge')
    if(field.alert&&field.windup<.3)break
    step(s,'dodge')
  }
  assert.equal(step(s,'dodge',{dodge:true,v:-1}).action,'boots')
  assert.equal(play(s,'dodge',{},6).done,true)
  assert.equal(s.y,66)
  assert.equal(s.hp,50)
})

test('sneaking enables one ambush, and patrol attacks and defenses use practice gear and buffs',()=>{
  const s=student(106,200)
  assert.equal(play(s,'ambush',attack,12).done,false)
  s.sneak=true;s.weapon='gun'
  assert.equal(step(s,'ambush',attack).done,false)
  s.weapon='sword'
  assert.deepEqual(step(s,'ambush',attack).drop,{x:120,y:210})
  assert.equal(s.sneak,false)
  const equipped=structuredClone(s)
  Object.assign(equipped,{vest:true,buckler:true,blessed:true,bag:{shade:1}})
  for(const player of [s,equipped]){
    const {x,y}=combatField(player,'counter').focus
    play(player,'counter',{},20)
    const foe=combatField(player,'counter').focus
    assert.ok(foe.x!==x||foe.y!==y)
    player.weapon='bow'
    step(player,'counter',attack)
    play(player,'counter',{},3)
  }
  assert.equal(equipped.hp-s.hp,3)
  assert.equal(combatField(s,'counter').focus.hp-combatField(equipped,'counter').focus.hp,5)
  assert.ok(play(equipped,'counter',attack).drop)
  assert.deepEqual(equipped.bag,{shade:1})
})

test('the guardian stays shielded until both bats fall and all four weapons can finish the fight',()=>{
  for(const weapon of ['sword','bow','gun','staff']){
    const s=student(254,84,weapon)
    s.mp=0
    play(s,'sentries',{},400)
    assert.equal(s.hp,1,'practice damage cannot kill')
    let result,exposed=false
    for(let i=0;i<200;i++){
      const {objects,focus}=combatField(s,'sentries')
      const boss=objects.find(o=>o.kind==='guardian')
      if(objects.length>1){
        assert.equal(focus.kind,'bat')
        assert.equal(boss.hp,boss.max)
      }else{
        exposed=true
        assert.equal(focus.kind,'guardian')
      }
      result=step(s,'sentries',attack)
      if(result.done)break
    }
    assert.equal(exposed,true,weapon)
    assert.equal(result.done,true,weapon)
    assert.deepEqual(result.drop,{x:255,y:104})
    assert.deepEqual(s.bag,{})
  }
})
