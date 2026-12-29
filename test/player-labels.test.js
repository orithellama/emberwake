import test from 'node:test'
import assert from 'node:assert/strict'
import {paintPlayerLabels,playerAt} from '../public/player-labels.js'

function canvas(){
  return {
    canvas:{width:500,height:280},names:[],icons:[],colors:new Set(),
    save(){},restore(){},measureText(name){return {width:name.length*6}},
    fillRect(){this.colors.add(this.fillStyle)},
    fillText(name){this.names.push(name)},
    drawImage(icon){this.icons.push(icon)}
  }
}

test('full player names, badges and skulls stay above health bars and can be selected individually',()=>{
  const g=canvas(),skull={}
  const pilots=[
    {x:249,y:186,head:151,id:'a',name:'Moonlight Voyager 88',skull},
    {x:249,y:186,head:151,id:'b',name:'Rue',friend:true},
    {x:249,y:186,head:151} // Local courier
  ]
  const bank={left:218,right:280,top:109,bottom:125}
  const labels=paintPlayerLabels(g,pilots,23,[bank])
  assert.deepEqual(g.names,[pilots[0].name,pilots[1].name])
  assert.deepEqual(g.icons,[skull])
  assert.ok(g.colors.has('#77ffbd')&&g.colors.has('#80e6ff'))
  assert.equal(labels.length,2)
  assert.ok(labels[1].bottom<labels[0].top)
  for(const [i,b] of labels.entries()){
    assert.ok(b.bottom<pilots[i].head)
    assert.ok(b.bottom<bank.top||b.top>bank.bottom)
    assert.equal(playerAt(labels,b.left+3,b.top+3).id,pilots[i].id)
  }
  assert.equal(playerAt(labels,249,186),undefined)
})

test('a full private server at one spawn has separate labels even near a screen edge',()=>{
  for(const x of [3,497]){
    const pilots=Array.from({length:8},(_,id)=>({id,x,y:61,head:26,name:'Pilot '+id}))
    const labels=paintPlayerLabels(canvas(),pilots,23)
    assert.equal(labels.length,8)
    for(const [i,b] of labels.entries()){
      assert.ok(b.left>=0&&b.right<=500&&b.bottom<=280)
      assert.ok(b.top>pilots[i].y)
      assert.equal(playerAt(labels,b.left+3,b.top+3).id,i)
      if(i)assert.ok(b.top>labels[i-1].bottom)
    }
  }
})
