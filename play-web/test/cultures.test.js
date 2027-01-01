import assert from 'node:assert/strict'
import test from 'node:test'
import {Game,newGame} from '../public/game.js'
import {skillThreshold} from '../public/progression.js'
import {woodLevel} from '../public/harvest-levels.js'
import {planetSeed} from '../public/frontier.js'
import {surveys} from '../public/starfields.js'
import {culture,dressCitizens} from '../public/cultures.js'
import {talk,roam} from '../public/town.js'
import {localCargo} from '../public/cargo.js'
import {rawId,harvestStack} from '../public/harvests.js'
import {dispatches} from '../public/dispatches.js'
import {fieldJobs,finishFieldJob} from '../public/field-jobs.js'

function world(i){
  if(i<4)return new Game({...newGame(413),r:i})
  return new Game({...newGame(planetSeed(413,i-4)),r:surveys[i-4].palette,frontier:i-4})
}
const reload=g=>new Game(structuredClone(g.s))
const residents=z=>z.objects.filter(o=>o.resident)
const cast=z=>residents(z).map(o=>o.citizen)
function dialogue(g){
  let line
  g.dialog=(title,text,options,{speaker})=>{line={title,text,options,speaker}}
  return (option)=>{
    if(option){
      const choice=line.options.find(([label])=>label===option)
      assert.ok(choice,option+' in '+line.title)
      choice[1]()
    }
    return line
  }
}

test('local residents and their portraits stay attached to a place and its faith through a reload',()=>{
  const kingdoms=new Set(),faiths=new Set(),eras=new Set()
  for(let i=0;i<20;i++){
    const g=world(i),c=culture(g.s)
    assert.equal(c.id,i)
    assert.equal(c.kingdom,g.s.realms[g.s.r].name)
    assert.equal(c.rival,g.s.realms[g.s.r].rival)
    kingdoms.add(c.kingdom);faiths.add(c.faith);eras.add(c.era)
    g.jump(...g.goals.city)
    const city=cast(g.zone),choose=dialogue(g)
    assert.equal(new Set(city.map(o=>o.name)).size,city.length)
    assert.deepEqual(city,cast(reload(g).zone))
    const person=residents(g.zone)[0]
    talk(g,person)
    assert.equal(choose().speaker.citizen,person.citizen)
    assert.equal(choose('Faith & crown').title,c.faith)
    assert.equal(choose('Our history').text,c.history)
    assert.match(choose('The Bell Network').text,/Nell/)
    const room=g.at(...g.goals.city,'room-house')
    dressCitizens(room,{x:10,y:0})
    const first=cast(room)
    dressCitizens(room,{x:50,y:0})
    assert.notDeepEqual(cast(room),first)
    dressCitizens(room,{x:10,y:0})
    assert.deepEqual(cast(room),first)
  }
  for(const set of [kingdoms,faiths,eras])assert.equal(set.size,20)
})

test('an offering costs local cargo once per day, with a shared cooldown across residents',()=>{
  let g=world(1)
  const good=localCargo(g.s),button='Offer 1 '+good.name
  g.s.bag[good.id]=2
  const choose=dialogue(g)
  talk(g,residents(g.zone)[0])
  const pay=choose('Faith & crown').options.find(([label])=>label===button)[1]
  pay();pay()
  assert.equal(g.s.bag[good.id],1)
  assert.equal(g.s.realms[1].rep,2)
  g=reload(g)
  const next=dialogue(g)
  talk(g,residents(g.zone)[1])
  assert.ok(!next('Faith & crown').options.some(([label])=>label===button))
  g.s.minutes+=1440
  talk(g,residents(g.zone)[1])
  next('Faith & crown');next(button)
  assert.equal(g.s.bag[good.id],0)
  assert.equal(g.s.realms[1].rep,4)
})

test('residents seek shelter when a raid starts and resume work after it ends',()=>{
  const g=world(0)
  g.jump(...g.goals.village)
  g.s.minutes=12*60
  const e=residents(g.zone)[0]
  roam(g,e,.02)
  const prior=e.activity
  g.zone.alarm='plunder'
  roam(g,e,.02)
  assert.equal(e.activity,'Sheltering')
  const choose=dialogue(g)
  talk(g,e)
  assert.match(choose().text,/peace/)
  g.zone.alarm=null
  roam(g,e,.02)
  assert.equal(e.activity,prior)
})

test('40 additional jobs use local harvests, revisitable letters and mutually exclusive outcomes',()=>{
  const titles=new Set()
  for(const [i,d] of dispatches.entries()){
    let g=world(i)
    const item=rawId(g.s,d.node)
    if(d.node==='tree')g.s.skill.wood=skillThreshold(woodLevel(item))
    const [,,project,message]=fieldJobs(g)
    titles.add(project.title);titles.add(message.title)
    const needed=2+i%2
    let gathered=0
    for(let x=0;x<6&&gathered<needed;x++){
      g.jump(x,0)
      for(const o of g.zone.objects){
        if(o.gone||o.story||o.specialty||o.guildOre||o.kind!==d.node||harvestStack(g.s,o)!==item)continue
        for(let n=0;n<(o.hardness||1);n++){g.cd=0;g.gather(o)}
        if(++gathered===needed)break
      }
    }
    assert.ok(g.s.bag[item]>=needed,item)
    const archive=i%2?'dungeon':'cave'
    const enter=()=>g.jump(...g.goals[archive],0,85,archive)
    enter()
    assert.ok(!fieldJobs(g)[3].steps[1][1])
    g.jump(...g.goals.village)
    const initial=g.s.bag[item]
    assert.ok(finishFieldJob(g,project.id),project.title)
    assert.equal(g.s.bag[item],initial-needed)
    assert.ok(!finishFieldJob(g,project.id))
    const choose=dialogue(g)
    talk(g,residents(g.zone)[0])
    assert.ok(choose('Sealed letter').text.includes(d.clue))
    g=reload(g)
    enter()
    assert.ok(fieldJobs(g)[3].steps[1][1])
    assert.ok(!finishFieldJob(g,message.id))
    for(const path of ['court','people']){
      const branch=reload(g)
      const place=path==='court'?'city':'village'
      branch.jump(...branch.goals[place])
      const a=branch.s.realms[branch.s.r],before=branch.s.bag.coin
      assert.ok(finishFieldJob(branch,message.id))
      assert.equal(a.news[0].line,d[path])
      assert.equal(branch.s.bag.coin,before+(path==='court'?36:20))
      assert.equal(a.rep,path==='court'?0:3)
      branch.jump(...branch.goals[path==='court'?'village':'city'])
      assert.ok(!finishFieldJob(reload(branch),message.id))
    }
  }
  assert.equal(titles.size,40)
})

test('the travelling court is still reachable through the three local delegations',()=>{
  const officials=new Set()
  for(let i=1;i<4;i++){
    const g=world(i)
    g.jump(...g.goals.city)
    const choose=dialogue(g)
    for(const [role,guest] of [['king','King Orren'],['guard','Captain Ives']]){
      const host=g.zone.objects.find(o=>o.kind===role)
      Object.assign(g.s,{x:host.x,y:host.y+10})
      g.use(host)
      assert.equal(choose().speaker.name,host.citizen.name)
      officials.add(host.citizen.name)
      assert.equal(choose('Meet '+guest).speaker.name,guest)
      choose(role==='king'?'Take the seal':'Take the key')
    }
    assert.equal(g.s.crown.stage,2)
  }
  assert.equal(officials.size,6)
})
