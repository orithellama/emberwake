import assert from 'node:assert/strict'
import test from 'node:test'
import {Game,newGame} from '../public/game.js'
import {atlasCommand,applyAtlasCommand,validAtlasCommand} from '../public/atlas-input.js'
import {lairs,champions,lairState} from '../public/lairs.js'
import {populateEcology} from '../public/frontier-ecology.js'
import {areaName,region} from '../public/world.js'
import {location} from '../public/waypoints.js'
import {terrainBlock} from '../public/art/continents.js'
import {occupiedBase} from '../public/obstacles.js'
import {questEntries,trackQuest} from '../public/quest-log.js'
import {vaultHint} from '../public/campaign.js'
import {surveys} from '../public/starfields.js'
import {storyEnemy,windUp,threatened} from '../public/bosses.js'
import {steer} from '../public/enemies.js'

test('atlas pins follow a live lair across the boundary, reload and victory',()=>{
  const g=new Game(newGame(413)),{s}=g
  assert.deepEqual(lairs(413,0).map(site=>site.id),['0:5:15:#lair','0:24:1:#lair','0:8:36:#lair','0:49:21:#lair'])
  for(const site of lairs(413,0)){
    const {i,j,r}=site,command=atlasCommand('pin',{i,j,r})
    assert.ok(validAtlasCommand(command))
    assert.ok(applyAtlasCommand(g,command))
    assert.ok(g.target().pin)
    assert.ok(!s.seen[site.key])
    g.jump(i,j,-240,150)
    const boss=g.lairChief
    assert.equal(boss.id,site.id)
    assert.equal(location(s,site).name,areaName(g.zone))
    assert.ok(!terrainBlock(g.zone,boss.x,boss.y)&&!occupiedBase(g.zone,boss.x,boss.y,3))
    boss.x+=8
    assert.equal(g.target().x,boss.x)
    assert.ok(g.target().pin)
    const restored=new Game(structuredClone(s))
    assert.equal(restored.target().id,boss.id)
    assert.ok(restored.isPinnedHere())
    g.defeat(boss)
    assert.equal(s.pin,null)
    assert.equal(lairState(s,site),'Defeated')
    assert.equal(applyAtlasCommand(g,command),false)
    assert.ok(!new Game(structuredClone(s)).lairChief)
  }
  assert.ok(validAtlasCommand(atlasCommand('unpin')))
  assert.ok(!validAtlasCommand(['atlas','pin',[], '']))
  assert.ok(!validAtlasCommand(['atlas','unpin',[0,1,2], '']))
  assert.ok(!validAtlasCommand(['atlas','pin',[0,1,2,3,4], '']))
})

test('a lair without a patrol slot has its own dry spawn and keeps its defeat flag',()=>{
  const site=lairs(413,0)[0]
  for(const cleared of [false,true]){
    const z={...region(413,0,site.i,site.j),objects:[]}
    populateEcology({s:{changes:cleared?{[site.id]:1}:{}}},z)
    assert.equal(z.objects.length,1)
    const [boss]=z.objects
    assert.equal(boss.native,site.boss)
    assert.equal(boss.gone,cleared)
    assert.ok(!terrainBlock(z,boss.x,boss.y))
  }
})

test('an atlas pin marks the vault entrance and explains the story lock',()=>{
  const g=new Game(newGame(413)),[i,j]=g.goals.dungeon
  assert.ok(applyAtlasCommand(g,atlasCommand('pin',{r:0,i,j})))
  g.jump(i,j)
  assert.ok(g.target().pin)
  assert.equal(g.target().kind,'dungeon')
  g.jump(i,j,0,85,'dungeon')
  assert.equal(g.s.pin,null)
  assert.match(vaultHint(g),/Story/)
  g.openStoryVault(0)
  assert.equal(g.target().profile.name,g.w.boss)
})

test('planet pins lead to the survey log, each entrance and seal, then the actual guardian',()=>{
  for(const [frontier,spec] of surveys.entries()){
    const g=new Game({...newGame(413),frontier,r:spec.palette}),{s}=g
    const local=()=>questEntries(g).find(q=>q.id==='local')
    const useTarget=()=>{
      const mark=g.target()
      assert.ok(mark.pin)
      Object.assign(s,{x:mark.x,y:mark.y})
      g.use(g.zone.objects.find(o=>o.id===mark.id))
    }
    trackQuest(g,local())
    assert.match(vaultHint(g),/log/)
    g.jump(...g.goals.village)
    useTarget()
    assert.ok(g.p.letter)
    for(const room of ['cave','dungeon']){
      assert.deepEqual([s.pin.i,s.pin.j],g.goals[room])
      g.jump(...g.goals[room])
      assert.equal(g.target().kind,room)
      useTarget()
      assert.equal(g.target().puzzle,room)
      let choices
      g.dialog=(_title,_body,buttons)=>{choices=buttons}
      useTarget()
      choices[g.w[room].answer][1]()
      if(room==='cave')assert.ok(g.target().exit)
    }
    const enemy=g.zone.objects.find(o=>o.boss)
    assert.equal(g.target().id,enemy.id)
    assert.equal(g.target().profile.name,g.w.boss)
    g.defeat(enemy)
    assert.ok(!s.pin&&local().done)
    assert.match(vaultHint(g),/Defeated/)
  }
})

test('late guardians lead runners with a fixed warning and no extra damage',()=>{
  const g=new Game(newGame(413)),boss=storyEnemy('stag','test',0,0,'road')
  Object.assign(g.s,{x:80,y:0})
  boss.stage=2
  boss.history=[{x:40,y:0}]
  windUp(g,boss)
  const {zones,damage}=boss.warning
  assert.ok(threatened(zones,{x:136,y:0}))
  assert.equal(damage,boss.profile.damage)
  g.s.y=80
  assert.ok(!threatened(zones,g.s))
})

test('wounded lairs rotate follow-up crosses and volleys with a fresh telegraph',()=>{
  const game=new Game(newGame(413))
  Object.assign(game.s,{x:40,y:0})
  for(const native of champions[0].slice(1)){
    const boss={kind:native.kind,native,hp:20,max:100,phase:0,x:0,y:0,alert:20}
    game.time=0
    steer(game,boss,.01)
    const first=boss.aim
    game.time=boss.until+.01
    steer(game,boss,.01)
    assert.ok(boss.aim.second)
    assert.ok(boss.until>game.time)
    if(native.radial)assert.notDeepEqual(boss.aim.rays,first.rays)
    else assert.notDeepEqual(boss.aim.flanks,first.flanks)
  }
})

test('the first lair adds a third telegraphed leap only when wounded',()=>{
  const g=new Game(newGame(413))
  g.zone.type='forest'
  g.zone.objects=[]
  const native=champions[0][0]
  Object.assign(g.s,{x:28,y:0})
  for(const hp of [native.hp,native.hp/2-1]){
    const boss={kind:native.kind,native,hp,max:native.hp,phase:0,x:0,y:0,alert:20}
    g.time=0
    steer(g,boss,.01)
    let count=0
    while(boss.state==='windup'&&count<5){
      count++
      g.time=boss.until+.01
      steer(g,boss,.01)
      assert.equal(boss.state,'rush')
      g.time=boss.until+.01
      steer(g,boss,.01)
    }
    assert.equal(count,hp===native.hp?2:3)
    assert.equal(boss.state,'wait')
  }
})
