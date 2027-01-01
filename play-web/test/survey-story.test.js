import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {questEntries,storyEntries} from '../public/quest-log.js'
import {planetSeed} from '../public/frontier.js'
import {surveys} from '../public/starfields.js'
import {campaignTitle,firstVisit} from '../public/kingdoms.js'

function visit(i,emit){
  const s=newGame(planetSeed(413,i))
  return new Game(Object.assign(s,{frontier:i,r:surveys[i].palette,journey:{step:firstVisit(i+4)}}),emit)
}

test('survey journals and settlements use local names and progress on every planet',()=>{
  for(let i=0;i<surveys.length;i++){
    const g=visit(i),{s,w}=g
    s.space={planets:surveys.map(()=>({survey:0}))}
    s.progress[s.r].boss=true
    assert.deepEqual(s.realms[s.r].sites.slice(0,2).map(o=>o.name),[w.town,w.village])
    const [main,...entries]=questEntries(g)
    assert.equal(main.id,'main')
    assert.equal(main.title,campaignTitle)
    assert.deepEqual(entries.map(o=>o.id),['local','scan','dispatch',...['bandits','pirates','graveyard','island'].map(kind=>'raid-'+(i+4)+'-'+kind)])
    assert.deepEqual(entries[0].target,g.goals.village)
    assert.equal(entries[0].done,false)
    g.p.letter=true
    assert.equal(storyEntries(g,true)[0].detail,w.letter.body)
    assert.doesNotMatch(JSON.stringify([entries,storyEntries(g),storyEntries(g,true)]),/Nell|Black Post|Lowbell|King Orren/)
  }
})

test('local city staff leave the royal campaign alone and direct pilots to survey',()=>{
  const panels=[],g=visit(0,(type,value)=>{if(type==='panel')panels.push(value)})
  g.jump(...g.goals.city)
  const crown=structuredClone(g.s.crown)
  for(const kind of ['king','guard','relay','shuttle']){
    const o=g.zone.objects.find(o=>o.kind===kind)
    assert.doesNotMatch(o.prompt,/Vesper|King Orren/)
    Object.assign(g.s,{x:o.x,y:o.y+10})
    g.use(o)
  }
  assert.deepEqual(g.s.crown,crown)
  assert.deepEqual(panels,['survey','survey'])
})
