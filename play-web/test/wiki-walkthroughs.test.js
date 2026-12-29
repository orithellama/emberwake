import test from 'node:test'
import assert from 'node:assert/strict'
import {catalogue,byId} from '../public/catalogue.js'
import {walkthroughFor} from '../public/wiki-walkthroughs.js'
import {Game,newGame} from '../public/game.js'
import {chapter,stageChapter} from '../public/campaign.js'
import {campaign,placeName,rewardText} from '../public/kingdoms.js'
import {planetSeed} from '../public/frontier.js'
import {surveys} from '../public/starfields.js'
import {areaName,layout,region} from '../public/world.js'
import {branches,duty,cacheSite} from '../public/orders.js'
import {guildQuests} from '../public/guild-data.js'
import {guildSites} from '../public/guild.js'
import {discover} from '../public/wilds.js'
import {incident} from '../public/realms.js'
import {intrigue} from '../public/crown.js'
import {service} from '../public/services.js'

const guide=id=>walkthroughFor(byId.get(id))
function state(w){
  if(w<4)return {seed:413,r:w}
  const frontier=w-4
  return {seed:planetSeed(413,frontier),r:surveys[frontier].palette,frontier}
}
const coords=([i,j])=>'('+i+', '+(-j)+')'
const mapPoint=text=>{
  const [,x,y]=text.match(/\((-?\d+), (-?\d+)\)/)
  return [Number(x),-Number(y)]
}

test('every quest gets directions without changing the existing checklist',()=>{
  const quests=catalogue.filter(page=>page.category==='Quests')
  for(const p of quests){
    const original=JSON.stringify(p),guide=walkthroughFor(p)
    assert.ok(guide?.location&&guide.world&&guide.reward,p.id)
    assert.ok(guide.steps.length>=2&&guide.steps.every(step=>typeof step==='string'&&step.length>10),p.id)
    assert.doesNotMatch(JSON.stringify(guide),/undefined|\bNaN\b|\[object Object\]/,p.id)
    assert.equal(JSON.stringify(p),original)
  }
  assert.equal(guide('guide-start'),null)
})

test('all story destinations match the in-game chapter, including surveyed planets and map north',()=>{
  for(const [step,e] of campaign.entries()){
    const s={...state(e.world),journey:{step}}
    const expected=chapter({s,goals:layout(s.seed,s.r,true)}).pos
    const route=guide('kingdoms-chapter-'+(step+1))
    assert.equal(route.world,placeName(e.world))
    assert.ok(route.location.includes(coords(expected)),e.name)
    if(e.place!=='harbor'){
      const label=areaName(region(s.seed,s.r,...expected,s.frontier))
      assert.ok(route.location.startsWith(label),e.name)
    }
    if(e.depth)assert.ok(route.location.includes('B'+e.depth))
    assert.ok(route.reward.includes(rewardText(e)),e.name)
    if(e.sequence){
      const activations=route.steps.filter(t=>t.startsWith('Activate '))
      assert.deepEqual(activations.map(step=>step.match(/“(.+?)”/)[1]),e.sequence)
    }
    if(e.boss)assert.match(route.steps.join(' '),/Search the fallen/)
    if(e.guardian)assert.match(route.steps.join(' '),/killing blow/)
  }
  assert.equal(guide('kingdoms-chapter-2').location,'Sporewick (0, 5)')
  assert.equal(guide('kingdoms-chapter-21').location,'Warden’s Gate (1, -8) · The Sealed Vault')
})

test('commission routes report each job in its own district and direct players to both buried caches',()=>{
  for(const [i,[world]] of branches.entries()){
    const s=state(world),steps=guide('order-case-'+i).steps
    const reports=steps.filter(step=>step.includes('Choose Report'))
    assert.equal(reports.length,5)
    for(const [stage,text] of reports.entries()){
      const d=duty({orders:{steps:{[i]:stage}}},i)
      assert.ok(text.includes(d.action+' × '+d.count))
      assert.ok(text.endsWith(coords(layout(s.seed,s.r,true)[d.place]||[0,0])+'.'))
    }
    for(const k of [0,1]){
      const cache=steps.findIndex(text=>text.startsWith('Choose Track '+(k+1)))
      assert.equal(cache,k?7:3)
      assert.ok(steps[cache].includes(coords(cacheSite(s,2*i+k))))
    }
  }
})

test('switch directions and stealth routes match the actual positions after terrain placement',()=>{
  const game=new Game(newGame(413))
  for(const [step,e] of campaign.entries()){
    if(!e.sequence&&!e.stealth)continue
    const route=guide('kingdoms-chapter-'+(step+1))
    const [i,j]=mapPoint(route.location)
    const inside=e.depth?'deep'+e.depth:''
    Object.assign(game.s,{frontier:undefined,fieldRecord:{},...state(e.world),i,j,inside})
    game.s.journey.step=step
    game.zones.clear()
    game.current=game.at(i,j,inside)
    stageChapter(game)
    const markers=game.zone.objects.filter(o=>o.saga)
    if(e.sequence){
      assert.equal(markers.length,3)
      for(const o of markers){
        const side=o.y>0?'southwest':o.x>40?'east':'north'
        assert.ok(route.steps.some(text=>text.includes('“'+o.prompt+'” on the '+side+' side')),e.name)
      }
    }else{
      assert.ok(markers.some(o=>o.fuse&&o.x<0&&o.y>0),e.name)
      assert.ok(markers.some(o=>!o.fuse&&o.x>0&&o.y<0),e.name)
      assert.match(route.steps.join(' '),/southwest.*northeast/)
    }
  }
})

test('guild hand-ins use the correct planet and region, including all remote branches',()=>{
  for(const q of guildQuests){
    const s=state(q.turnIn.world)
    const p=guildSites[q.turnIn.site]||layout(s.seed,s.r,true)[q.turnIn.site]
    const guideForQuest=guide('guild-quest-'+q.id)
    assert.equal(guideForQuest.world,placeName(q.turnIn.world))
    assert.ok(guideForQuest.location.endsWith(coords(p)),q.id)
    assert.ok(guideForQuest.steps.at(-1).includes(guideForQuest.location))
  }
})

test('the eight published fieldbook answers solve the actual seed 413 encounters',()=>{
  const game=new Game(newGame(413))
  let options
  game.dialog=(_title,_text,buttons)=>{options=buttons}
  for(const step of guide('quest-fieldbook').steps.slice(1,-1)){
    const z=game.at(...mapPoint(step))
    const target=z.objects.find(o=>o.encounter&&!o.memorial)
    assert.ok(target,step)
    discover(game,target)
    options.find(([name])=>name==='Take a look')[1]()
    const answer=options.find(([label])=>step.endsWith('Choose '+label+'.'))
    assert.ok(answer,step)
    answer[1]()
    assert.equal(game.s.discoveries[target.id]?.kind,z.type,step)
  }
  assert.equal(Object.keys(game.s.discoveries).length,8)
})

test('Bloomreach event locations follow the rotation and the titan uses the live marker',()=>{
  const {s}=new Game(newGame(413))
  for(let i=0;i<7;i++){
    s.minutes=720*i
    const event=incident(s),route=guide('incident-'+i)
    assert.equal(event.kind,i)
    if(i===6)assert.match(route.location,/Realm overview/)
    else assert.ok(route.location.includes(coords([event.i,event.j])))
  }
})

test('the published Vesper sequence unlocks the recording on World 1',()=>{
  const game=new Game(newGame(413))
  const keys=guide('quest-black-post').steps.join(' ').match(/Tower|Gull|Bell/g)
  let buttons
  game.dialog=(_title,_text,choices)=>{buttons=choices}
  Object.assign(game.s.crown,{stage:5,witness:'protected'})
  intrigue(game,'relay')
  for(const key of keys)buttons.find(([label])=>key===label)[1]()
  assert.equal(game.s.crown.stage,6)
})

test('the two Hearth Ward front doors and three Rosegate shops are on the stated sides',()=>{
  const game=new Game(newGame(413))
  const route=guide('quest-neighbors'),[i,j]=mapPoint(route.location)
  Object.assign(game.s,{i,j})
  const houses=game.at(i,j).objects.filter(o=>o.kind==='house')
  assert.equal(houses.length,2)
  game.dialog=(_title,_text,buttons)=>{
    const request=buttons[0][0].slice('Give '.length)
    const side=game.s.threshold.x>0?'eastern':'western'
    assert.ok(route.steps.join(' ').includes(request+' to the '+side+' house'))
  }
  for(const door of houses){
    game.s.threshold={x:door.x,y:door.y+21}
    service(game,'house')
  }
  for(const [id,kind] of [['patrol','guild'],['kitchen','bakery'],['reading','library']]){
    const {location,steps}=guide('quest-'+id)
    const door=game.at(...mapPoint(location)).objects.find(o=>o.kind===kind)
    const side=(door.y<0?'north':'south')+(door.x<0?'west':'east')
    assert.ok(steps[0].includes(side),kind)
  }
})
