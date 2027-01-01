import {campaign,placeName} from './kingdoms.js'
import {storyBosses,surveyBosses,hiddenBosses} from './boss-roster.js'
import {surveys} from './starfields.js'
import {weaknessOf} from './adventure.js'

const chiefs=Object.values(storyBosses)
const home=world=>world<4?'planet-'+world:'space-survey-'+(world-4)

export function guardianTactics(boss){
  const weak=weaknessOf(null,boss)
  return {
    Weakness:weak[0].toUpperCase()+weak.slice(1),
    'Weak by phase':[1,2,3].map(stage=>weaknessOf(null,{profile:boss,element:boss.element,stage})).join(' → '),
    'Perfect roll':'Dodge in the final 0.24 s of a marked attack to reset your special and empower its next cast for 3 s.',
    Armor:'Plating absorbs up to 68% of a normal hit. A parry counter or Steam break lowers that to 22% and strips extra plating.',
    Opening:'Parry for 1.4 seconds of exposure. Hits on an exposed boss deal 75% more damage.'}
}

function entry(boss,art,index,suffix,source,world,description,related){
  const cycle=boss.moves.map((_,i)=>boss.moves[(i+(boss.offset||0))%3])
  return {id:art+'-'+suffix,name:boss.name,category:'Creatures',art:['entity',art,index,0],source,
    description:description+' '+boss.cue,
    stats:{HP:boss.hp,'Base hit':boss.damage,...guardianTactics(boss),
      Rotation:cycle.join(' → '),Phases:'Below 68% HP, watch for a warning ahead of your path. Change direction as it forms. Faster attacks below 33%.',
      Warning:'1.15 s → 1.05 s → 0.92 s',
      Loot:'An Eclipse pearl, three units of forging material and one Rare or better gear drop.',
      Reward:Math.round(boss.hp/10)+' Combat XP, 180 Hunting XP and '+Math.floor(boss.hp/25)+' crowns'},
    related:[home(world),'adventure-guardian','adventure-guard','guide-reactions','guide-elites','rare-pearl',...related]}
}

const hunts=campaign.filter(e=>e.boss).map(e=>{
  const boss=storyBosses[e.boss]
  const source=placeName(e.world)+' · '+e.name+' · '+e.task
  return entry(boss,'chief',chiefs.indexOf(boss),boss.id,source,e.world,
    'This opponent appears during Act '+(e.act+1)+'. After the fight, return to the story marker to continue.',[])
})
const vaults=surveys.flatMap((world,i)=>[
  entry(surveyBosses[i],'survey-guardian',i,i,world.type+' · Sealed vault',i+4,
    'Find the survey log and solve both seals. The first victory earns the local seal. Pick up three aether from the ground.',['hidden-guardian-'+i,'guide-dungeons','treasure-scroll-escape']),
  entry(hiddenBosses[i],'hidden-guardian',i,i,world.type+' · Expedition floor B5',i+4,
    'Take the expedition stairs at a quarry or ruin. Clear five floors to find the hidden champion and open its cache.',['survey-guardian-'+i,'guide-dungeons','treasure-scroll-escape'])
])

export const bossGuide=[...hunts,...vaults]
