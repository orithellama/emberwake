import {test} from 'node:test'
import assert from 'node:assert/strict'
import {adventureBoards,publicProgress} from '../online/rankings.js'
import {memoryStore} from '../online/memory.js'
import {community} from '../online/social.js'
import {scoreSkills,scoreMetric} from '../public/score-skills.js'
import {skillThreshold,xpCap,xpCurve} from '../public/progression.js'
import {trades} from '../public/professions.js'
import {campaign} from '../public/kingdoms.js'
import {guildQuests} from '../public/guild-data.js'

test('all game skills have public boards with the correct XP books and level caps',()=>{
  assert.deepEqual([...scoreSkills].sort(),[...trades.map(t=>t.id),'combat','craft','fire'].sort())
  for(const id of scoreSkills)assert.equal(scoreMetric('skill-'+id),true)
  for(const id of ['__proto__','skill-__proto__','skill-','skill-magic.xp','campaign'])assert.equal(scoreMetric(id),false)
  const pilot=publicProgress({xpCurve,
    skill:{wood:skillThreshold(2),combat:skillThreshold(3),craft:-4,ore:Infinity},
    fishing:{xp:skillThreshold(4)},professions:{alchemy:skillThreshold(5)},mastery:{staff:xpCap+12}
  })
  const level=id=>pilot.skills.find(t=>t.id===id).level
  assert.deepEqual(['woodcutting','combat','craft','mining','fishing','alchemy','magic'].map(level),[2,3,1,1,4,5,99])
  assert.equal(pilot.total,scoreSkills.length+1+2+3+4+98)
})

test('only saved completions and canonical chapter names enter the public summary',()=>{
  const s={
    journey:{step:3,chapter:'private',orders:{steps:[1,3]}},
    progress:[{job:{done:true}},{job:{done:false}}],
    guild:{[guildQuests[0].id]:{done:true},private:{done:true}},
    crown:{stage:8},kills:38,
    ledger:{stories:{steam:{done:true},private:{done:true}},completed:12,bossKills:3},
    hero:{name:'private'},bag:{coin:3031},professions:{private:213}
  }
  const p=publicProgress(s)
  assert.equal(p.quests,7)
  assert.equal(p.story.chapter,campaign[3].name)
  assert.equal(p.commissions,4)
  assert.equal(p.kills,38)
  assert.equal(p.bosses,3)
  assert.equal(p.hunts,12)
  assert.doesNotMatch(JSON.stringify(p),/private|coin|bag|hero/)
  assert.equal(publicProgress({journey:{step:campaign.length}}).story,null)
})

test('world hopping never duplicates campaign ranks and unranked saves stay private',async()=>{
  const store=memoryStore([1,2])
  const a=await store.join(1,'host','a','accountA','Alice')
  const b=await store.join(1,'host','b','accountB','Bob')
  await store.join(1,'host','c','accountC','Carla')
  await store.saveCampaign('a',{xpCurve,skill:{ore:100},ledger:{bossKills:2}})
  await store.saveCampaign('b',{xpCurve,skill:{ore:200},ledger:{bossKills:2}})
  await store.checkpoint(1,'host',{},[{id:a.id},{id:b.id}])
  await store.checkpoint(2,'host',{},[{id:a.id}])
  assert.equal(await store.rankedPilot('Carla'),null)
  assert.equal((await store.rankedPilot('alice')).name,'Alice')
  const mining=await store.highscores('skill-mining')
  assert.deepEqual(mining.map(r=>[r.name,r['skill-mining'],r.rank]),[['Bob',200,1],['Alice',100,2]])
  assert.deepEqual((await store.highscores('bosses')).map(r=>r.rank),[1,1])
  assert.equal((await store.highscores('skill-mining',null,1,1))[0].rank,2)
  assert.equal((await store.highscores('skill-mining',2))[0].name,'Alice')
})

test('private threads require mutual friendship at send and delivery',async()=>{
  const a={id:'a',name:'Alice'},b={id:'b',name:'Bob'},c={id:'c',name:'Carla'}
  const store={links:async()=>[],relate:async()=>{}}
  const people=await community(store,1,new Map())
  for(const p of [a,b,c])people.enter(p)
  const frontier={active:()=>false}
  const act=(p,op,q)=>people.rpc(null,p,{target:q.id,op,text:'A whisper'},frontier)
  const messages=p=>people.sync(p,frontier).events.filter(e=>e.kind==='dm')
  await act(a,'request',b)
  await assert.rejects(act(a,'chat',b),{status:403})
  await act(b,'accept',a)
  await act(a,'chat',b)
  assert.equal(messages(b)[0].text,'A whisper')
  assert.deepEqual(messages(c),[])
  await act(b,'chat',a)
  await act(a,'remove',b)
  assert.deepEqual(messages(a),[])
  await assert.rejects(act(b,'chat',a),{status:403})
})

test('large boards preserve tied ranks across pages and only expose named totals',()=>{
  const rows=Array.from({length:10000},(_,i)=>({
    id:'private-'+i,stamp:i,name:'P'+i,worlds:[1,i%2?2:3],
    progress:{total:27+i%100,quests:1,bosses:0,kills:2,secret:true}
  }))
  const page=adventureBoards(rows)
  const global=page('total',null,25,99)
  assert.deepEqual(global.map(p=>p.rank),[1,...Array(24).fill(101)])
  assert.deepEqual(Object.keys(global[0]).sort(),['bosses','kills','name','quests','rank','total'])
  assert.equal(page('total',2,1,100)[0].rank,101)
  assert.equal(page('total',3,1,0)[0].total,125)
  assert.equal(page('total',4,25,0).length,0)
  global[0].name='mutated'
  assert.notEqual(page('total',null,1,99)[0].name,'mutated')
})
