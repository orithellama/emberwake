import test from 'node:test'
import assert from 'node:assert/strict'
import {createFrontier} from '../frontier.js'

function vault(){
  const pilots=['One','Two','Solo'].map((name,i)=>({id:String(i+1).repeat(32),name}))
  const [a,b,c]=pilots
  a.party=b.party=new Set([a,b])
  let host,time=80000,saved
  const restart=()=>{host=createFrontier({seed:413,now:()=>time,records:new Map(pilots.map(p=>[p.id,p])),hidden:()=>false,
    onSave:s=>{saved=s},initialState:structuredClone(saved),roll:()=>0})}
  restart()
  const send=(p,input={})=>structuredClone(host.handle(p,input))
  const visit=(p,zone)=>send(p,{command:{sequence:send(p).me.sequence+1,kind:'travel',zone}})
  assert.match(visit(a,'eclipse').notice,/Expedition guardian/)
  for(const p of pilots){
    send(p)
    Object.assign(saved.people[p.id],{expeditions:1,deepest:1,level:12,power:5})
    saved.people[p.id].bag.tonic=50
    visit(p,'eclipse')
  }
  return {a,b,c,send,restart,visit,step:ms=>{time+=ms}}
}

test('Eclipse admits only the server party and never shares attacks or positions across runs',()=>{
  const {a,b,c,send,step}=vault()
  assert.deepEqual(send(a).players.map(p=>p.name),['One','Two'])
  assert.deepEqual(send(c).players.map(p=>p.name),['Solo'])
  const original=send(c).raid.foes[1].hp
  for(let i=0;i<18;i++){
    send(a,{attack:true,move:{x:210,y:78}})
    send(b);send(c)
    step(100)
  }
  assert.ok(send(b).raid.foes[1].hp<send(b).raid.foes[1].max)
  assert.equal(send(c).raid.foes[1].hp,original)
  a.party.delete(a)
  delete a.party
  step(100)
  assert.equal(send(a).zone,'village')
  assert.equal(send(b).zone,'eclipse')
})

test('all three Eclipse guardians grant the title and a personal weapon roll, once, across restarts',()=>{
  const {a,b,send,step,restart}=vault()
  const names=new Set(),blasts=new Set()
  for(let i=0;i<2000;i++){
    const s=send(a)
    if(s.zone==='village')break
    names.add(s.expedition.name)
    const boss=s.raid.foes[0]
    if(boss.warning)blasts.add(boss.warning.duration)
    const target=s.raid.foes.find(o=>o.id&&o.hp)||boss
    for(const p of [a,b]){
      const state=send(p)
      const input={attack:!s.raid.until,move:{x:target.x-50,y:target.y+(p===a?12:-12)}}
      if(state.me.hp<100)input.command={kind:'tonic',sequence:state.me.sequence+1}
      send(p,input)
    }
    step(100)
  }
  assert.deepEqual([...names],['Glass Gate','Mirror Lake','Black Sun'])
  assert.ok(blasts.has(820))
  restart()
  for(const p of [a,b]){
    const s=send(p)
    assert.equal(s.zone,'village')
    assert.equal(s.me.eclipseClears,1)
    assert.equal(s.me.eclipseBlade,true)
    assert.equal(s.me.attack,12+5*4+11+8)
    assert.equal(s.players.find(q=>q.id===p.id).sunbreaker,true)
  }
})
