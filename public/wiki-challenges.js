import {trialGuides,trialRules,trialLayers,trialBosses,hitGoal,attackTime,bandWidth,recipeDelay,herbs} from './trials.js'
import {thrones,mythicGear} from './mythics.js'
import {gearInfo} from './gear.js'
import {storyBosses} from './boss-roster.js'
import {label,workshopItems} from './professions.js'

const trialId=id=>'trial-'+id
function trialPages(){
  const titles=['Start a run','Invite a party','Protect your wards','Claim XP','Build a streak','Set a highscore']
  const pages=[{
    id:'guide-trials',name:'Starfall Trials',category:'Minigames',art:['icon','star'],
    description:'Forge a blade, brew a remedy or counter eight bosses. Each trial starts fresh. Choose a solo challenge or race the clock with friends.',
    caption:'Minigames · Highscores',
    stats:{Players:'1 solo · 2–4 party',Layers:trialLayers,'Entry level':1,'Items required':'None','Lives':'3 shared wards per player'},
    refs:{Trials:trialGuides.map(t=>[t.name,trialId(t.id)])},
    sourceTitle:'Scoring example',
    source:'Three correct actions in a row earn 110 + 120 + 130 points. Finish layer one with five full seconds left to add 150 points. That gives 510 solo points before forge center bonuses.',
    steps:trialRules.map((guide,i)=>({text:titles[i],guide})),stepTitle:'How to play',
    related:['guide-coop','guide-dungeons','guide-thrones']
  }]
  const levels=Array.from({length:trialLayers},(_,i)=>i+1)
  const tables={
    forge:{columns:['Layer','Hits','Gold band'],rows:levels.map(i=>[i,hitGoal('forge',i),(100*bandWidth(i)).toFixed(1)+'%'])},
    brew:{columns:['Layer','Herbs','Study time'],rows:levels.map(i=>[i,hitGoal('brew',i),recipeDelay(i)/1000+' s'])},
    vault:{columns:['Boss','Counters','Window'],rows:levels.map(i=>[trialBosses[i-1][0],hitGoal('vault',i),attackTime(i)/1000+' s'])}
  }
  const training={forge:['skill-craft','profession-smithing'],brew:['profession-herbalism','profession-alchemy'],vault:['profession-defense','guide-combat']}
  for(const t of trialGuides){
    const binding=t.id==='brew'?{'Herb keys':herbs.map(([name],i)=>(i+1)+' '+name).join(' · ')}:{}
    pages.push({
      id:trialId(t.id),name:t.name,category:'Minigames',art:['icon',t.icon],
      caption:t.skill+' · '+trialLayers+' layers',description:t.description,
      stats:{Start:'Menus → Starfall Trials → '+t.name,Entry:'Level 1 · Free · Supplies included',Players:'Solo or party of 2–4',...binding,Rewards:t.rewards},
      refs:{Highscores:[['Scoring and party rules','guide-trials']]},
      sourceTitle:'Difficulty',source:t.layers,steps:t.steps.map(text=>({text})),stepTitle:'How to play',
      table:{title:'Layer guide',...tables[t.id]},related:['guide-trials',...training[t.id]]
    })
  }
  return pages
}

const itemRef=id=>Object.hasOwn(workshopItems,id)?'workshop-'+id:'item-'+id
const questId=n=>'throne-quest-'+n
const enemyId=n=>'throne-boss-'+n
const gearId=n=>'gear-'+n
const finalWeapon=mythicGear.at(-1)
const odds='1 in 150 per victory'
const redemption='Trade 200 shards from this boss for the weapon.'
const fullPack='A redeemed or letter reward goes to your bank if the pack is full.'
const seals='Hit the raised seal with a special (F) at two-thirds HP, one-third HP and 1 HP. Normal attacks cannot finish the fight.'

export function mythicPage(item,stats){
  const boss=thrones.find(b=>b.weapon===item.id)
  const related=boss?[questId(boss.id),enemyId(boss.id)]:['quest-thirteenth']
  return {
    id:gearId(item.id),name:item.name,category:'Gear',art:['gear',item.id],tint:item.color,
    caption:'Mythic · '+item.skill+' '+item.need,description:item.passive,
    stats:{...stats,Mastery:item.skill+' '+item.need,'Special · F':item.special,Effect:item.effect,Binding:'Y → Setup → Special → Follow weapon',Source:item.source,Chance:boss?odds:'Guaranteed once'},
    source:(boss?'Open J → Twelve Thrones and complete “'+boss.quest+'”. Pick up the weapon near the defeated boss if it drops. Each victory also awards a shard. '+redemption:
      'Win all twelve royal seals and claim Nell’s letter in J → Twelve Thrones.')+' '+fullPack,
    related:[...related,'guide-thrones','profession-'+item.skill.toLowerCase(),'guide-combat','guide-loot']
  }
}

function thronePages(lookup){
  const pages=[{
    id:'guide-thrones',name:'The Twelve Thrones',category:'Guides',art:['icon','crown'],caption:'Mythic quests',
    description:'Each throne changes the vault and has its own quest, fighting style and Mythic weapon. A special attack can break a royal seal, but each ruler leaves a different opening.',
    stats:{Start:'J → Twelve Thrones','First quest':'Courier level '+thrones[0].level,Bosses:thrones.length,'Weapon drop':odds,Shards:'1 per win · 200 for a weapon'},
    browse:{category:'Quests',series:'Thrones',label:'Browse the throne quests'},
    sourceTitle:'Starting a fight',source:'Finish a quest, then summon its ruler in a Warden’s Gate vault cleared to 100% on any planet. '+seals,
    steps:[
      {text:'Start a quest',guide:'In J → Twelve Thrones, start one of the quests available at your courier level. Complete the highlighted task, then submit it in the journal.'},
      {text:'Find a cleared vault',guide:'Open J → Dungeons. Clear the guardian and every ordinary enemy at Warden’s Gate before summoning a ruler.'},
      {text:'Win a royal seal',guide:'Each different ruler awards a seal. A weapon drop appears on the ground. Press E nearby or tap it. Shards go straight to the journal.'},
      {text:'Collect the set',guide:'Repeat a fight for its shards. Win all twelve seals and read Nell’s letter to unlock '+finalWeapon.name+'. '+fullPack}
    ],
    related:['quest-thirteenth','guide-dungeons','guide-combat','guide-gear']
  }]
  for(const b of thrones){
    const item=gearInfo(b.weapon)
    const moves=storyBosses[b.form].moves
    const itemRows=[], related=new Set(['guide-thrones','guide-combat','guide-dungeons','guide-loot'])
    for(const {kind,value} of b.steps){
      if(typeof value==='object')for(const [k,n] of Object.entries(value))itemRows.push([n+' × '+label(k),itemRef(k)])
      if(kind==='kit'){
        const kit=lookup.get('adventure-'+value)
        itemRows.push([kit.name+' · '+kit.stats.Ingredients,kit.id])
      }
      if(kind==='ocean')itemRows.push(['Diving suit or submarine','space-kit'])
      if(kind==='parry')related.add('adventure-guard')
    }
    const weapon=[item.name,gearId(b.weapon)]
    const tint=b.color
    const ability=item.skill+' '+item.need
    pages.push({
      id:questId(b.id),name:b.quest,category:'Quests',series:'Thrones',tint,
      art:['gear',b.weapon],caption:'Lv. '+b.level+' · '+item.name,description:b.story,
      stats:{Start:'J → Twelve Thrones',Required:'Courier level '+b.level,Arena:b.zone,'To equip':ability},
      refs:{Items:itemRows.length?itemRows:[['No hand-in items']],Boss:[[b.name+' · '+b.hp.toLocaleString('en-US')+' HP',enemyId(b.id)]],Drop:[weapon]},
      sourceTitle:'Start quest',source:'Choose Start quest in Twelve Thrones. Only the current objective advances. Use the journal to submit each task in order.',
      steps:[...b.steps,{text:'Summon the ruler',guide:'Enter a Warden’s Gate vault cleared to 100% on any planet. Summon the ruler from J → Twelve Thrones.'},
        {text:'Defeat '+b.name,guide:seals+' '+b.tactic},{text:'Search the ground',guide:item.name+' drops '+odds+'. Pick it up with E. A shard is automatic on every win. '+redemption}],
      related:[...related]
    },{
      id:enemyId(b.id),name:b.name,category:'Creatures',art:['entity','throne',b.id],caption:'Throne · '+b.zone,tint,
      description:b.tactic+' '+seals,
      stats:{Arena:b.zone,HP:b.hp,'Base hit':b.hit,Attacks:moves.join(' → '),Shards:'1 per victory',Experience:(100+25*b.id)+' '+item.skill+' XP'},
      refs:{Unlock:[[b.quest,questId(b.id)]],Drop:[weapon]},
      sourceTitle:'Mythic weapon',source:odds+'. '+redemption+' Requires '+ability+' and courier level '+item.level+' to equip.',
      related:[...related]
    })
  }
  pages.push({
    id:'quest-thirteenth',name:'The Thirteenth Throne',category:'Quests',series:'Thrones',art:['gear',finalWeapon.id],
    description:'One letter remains after the twelfth seal. Return to Nell’s correspondence for the last Mythic weapon.',
    stats:{Start:'J → Twelve Thrones',Requirement:'Defeat all twelve distinct rulers','To equip':'Courier '+finalWeapon.level+' · '+finalWeapon.skill+' '+finalWeapon.need},
    refs:{Reward:[[finalWeapon.name,gearId(finalWeapon.id)]]},
    source:'Claim Nell’s letter once you have the full set of seals. You can claim the reward even before training to wear it. '+fullPack,
    related:['guide-thrones',...thrones.map(b=>questId(b.id))]
  })
  return pages
}

const dungeons=[
  {
    id:'guide-loot',name:'Picking up enemy loot',category:'Guides',art:['icon','bag'],
    description:'Check the ground where an enemy fell. Gear, materials, tonics, aether and even random Mythic weapon drops land there.',
    stats:{Inspect:'Right-click or touch and hold',Collect:'Click, tap or press E nearby',Automatic:'Currency, quest progress and Throne shards'},
    sourceTitle:'If your pack is full',source:'Inspect the pile before leaving. Equip a spare item or make room for a new stack, then collect the drop. '+fullPack,
    steps:[
      {text:'Compare drops',guide:'Right-click or hold a drop, then choose Inspect. When several stacks lie together, use the arrows to browse them. Pick up collects only the selected stack.'},
      {text:'Manage your backpack',guide:'Press B and right-click a slot for its actions. Harvested materials go straight to the pack while there is room. Excess items fall near your feet.'}
    ],
    related:['guide-pack','guide-gear','guide-dungeons','treasure-scroll-escape','guide-thrones']
  },
  {
    id:'guide-dungeons',name:'Dungeon clears and rematches',category:'Guides',art:['entity','dungeon'],
    description:'A complete sweep of a sealed vault or a five-floor expedition earns a Scroll of Escape. Open Dungeons in J or use the dungeon button while underground.',
    stats:{Vault:'One floor · Guardian and all enemies','Buried roads':'B1–B5 · Every enemy and final champion',Reward:'Scroll of Escape'},
    sourceTitle:'Survival',source:'B3–B5 consume oxygen. A pressure suit helps. Prepare canisters and stop at the fires on B2 and B4.',
    steps:[
      {text:'Find an entrance',guide:'Visit Warden’s Gate for a vault. Look for an expedition entrance in quarries or ruins to explore the buried roads.'},
      {text:'Clear the route',guide:'Watch the enemy counter. Check side rooms and finish every patrol, then defeat the guardian or B5 champion.'},
      {text:'Find the parchment',guide:'At 100%, a Scroll of Escape drops near the boss on the last floor. Select Find scroll in Dungeons on that floor to walk over. Click the parchment or press E to take it.'},
      {text:'Loot before leaving',guide:'Open the cache and collect the ground drops. Choose Use Scroll of Escape in Dungeons to return to this entrance.'},
      {text:'Choose a rematch',guide:'A full run restores enemies and chests. Only full runs advance clear objectives and count towards your best clear time. A boss rematch brings back just the guardian. Both replace any unused scroll. Your first story rewards stay claimed.'}
    ],related:['treasure-scroll-escape','quest-expedition','place-dungeon','place-ruins','place-quarry','adventure-suit','guide-thrones']
  },{
    id:'treasure-scroll-escape',name:'Scroll of Escape',category:'Treasures',art:['entity','pack-item','escapeScroll'],
    description:'A return spell bound to the dungeon entrance. Use it after a full clear to leave without retracing your steps.',
    stats:{Storage:'J → Dungeons · No backpack slot',Drop:'One parchment on the last floor at 100%',Destination:'Entrance of the cleared dungeon'},
    sourceTitle:'How to obtain',source:'Defeat every foe including the boss in a vault, or on all five floors of a buried road. On the final floor choose J → Dungeons → Find scroll to walk to the parchment.',
    steps:[
      {text:'Inspect or take the scroll',guide:'Right-click or touch and hold to inspect. Click, tap or press E nearby to pick it up, even with a full backpack.'},
      {text:'Return to the entrance',guide:'Finish looting and select J → Dungeons → Use Scroll of Escape. A rematch or royal summon replaces any unused scroll.'}
    ],related:['guide-dungeons','guide-loot','quest-expedition','place-dungeon']
  }
]
export function challengePages(lookup){
  return [...trialPages(),...thronePages(lookup),...dungeons]
}
