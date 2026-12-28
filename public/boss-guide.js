import {campaign,placeName} from './kingdoms.js'
import {storyBosses,surveyBosses,hiddenBosses} from './boss-roster.js'
import {surveys} from './starfields.js'

const chiefs=Object.values(storyBosses)
const weakness={spark:'Fire',fire:'Frost',frost:'Spark'}
const home=world=>world<4?'planet-'+world:'space-survey-'+(world-4)

function entry(boss,art,index,suffix,source,world,description,related){
  const cycle=boss.moves.map((_,i)=>boss.moves[(i+(boss.offset||0))%3])
  return {id:art+'-'+suffix,name:boss.name,category:'Creatures',art:['entity',art,index,0],source,
    description:description+' '+boss.cue,
    stats:{HP:boss.hp,'Base hit':boss.damage,Weakness:weakness[boss.element],
      Rotation:cycle.join(' → '),Phases:'Extra zones below 68% HP. Faster attacks below 33%.',
      Warning:'1.15 s → 1.05 s → 0.92 s',
      Loot:'An Eclipse pearl, three units of forging material and one Rare or better gear drop.',
      Reward:Math.round(boss.hp/10)+' Combat XP, 180 Hunting XP and '+Math.floor(boss.hp/25)+' crowns'},
    related:[home(world),'adventure-guardian','adventure-guard','rare-pearl',...related]}
}

const hunts=campaign.filter(e=>e.boss).map(e=>{
  const boss=storyBosses[e.boss]
  const source=placeName(e.world)+' · '+e.name+' · '+e.task
  return entry(boss,'chief',chiefs.indexOf(boss),boss.id,source,e.world,
    'This opponent appears during Act '+(e.act+1)+'. After the fight, return to the story marker to continue.',[])
})
const vaults=surveys.flatMap((world,i)=>[
  entry(surveyBosses[i],'survey-guardian',i,i,world.type+' · Sealed vault',i+4,
    'Find the survey log and solve both seals. Victory earns the local seal and three aether.',['hidden-guardian-'+i]),
  entry(hiddenBosses[i],'hidden-guardian',i,i,world.type+' · Expedition floor B5',i+4,
    'Take the expedition stairs from a cave or vault. Clear five floors to find the hidden champion and open its cache.',['survey-guardian-'+i])
])

export const bossGuide=[...hunts,...vaults]
