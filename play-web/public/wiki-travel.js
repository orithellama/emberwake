import {localCargo} from './cargo.js'
import {surveyBosses,hiddenBosses} from './boss-roster.js'
import {biomes,kit,landingAid,readings} from './frontier.js'
import {cavePacks,frontierPacks,seams} from './frontier-ecology.js'
import {bestiary} from './wildlife.js'
import {raw,localIngredient} from './harvests.js'
import {acts,campaign,engineStep,firstVisit,placeName} from './kingdoms.js'
import {worlds} from './lore.js'
import {mints} from './regions.js'
import {price,spacePages} from './space.js'
import {hubs,surveys} from './starfields.js'

const surveyId=i=>'space-survey-'+i
const chapter=n=>'kingdoms-chapter-'+n
const worldsOf=theme=>biomes.flatMap((b,i)=>b.theme===theme?[i]:[])
const planetNames=indices=>indices.map(i=>surveys[i].type).join(' and ')
const oceans=worldsOf('Ocean'),gas=worldsOf('Gas')

function routes(){
  const refs={}
  for(const [step,{world,act}] of campaign.entries()){
    if(step!==firstVisit(world))continue
    const group='Act '+(act+1)+' · '+acts[act][0]
    const i=world-worlds.length
    const label=placeName(world)+(step?' · Finish chapter '+step:' · Start here')+
      (biomes[i]?.theme==='Gas'?' · Gas mask':'')
    refs[group]??=[]
    refs[group].push([label,i<0?'planet-'+world:surveyId(i)])
  }
  return {
    id:'guide-travel',name:'Planet routes and landing unlocks',category:'Guides',art:['icon','warp'],
    description:'Follow J → Story to open each route. Select a world below for its exact chapter, equipment and landing site. On the star chart, look for the survey type beneath a planet’s name. Most survey names change with the world seed.',
    source:'Finish chapter '+engineStep+' on Bloomreach, recover the Seed Sigil and craft the warp drive. Take off, ascend and press M for the chart. A star marks the next story destination. Select Locked to check landing requirements.',
    stats:{
      'Orbit only':'You can approach the planet. Select its chart entry to read the landing requirement.',
      'Story worlds':'Warp directly to another unlocked realm, or fly to its orbit and choose Descend. Each new realm also needs the previous guardian’s sigil.',
      'Survey worlds':'Choose Fly to orbit, then Land at the planet. Choose Land again over a safe clearing.',
      'Home':'Fly back to your current story world. Descend and land to continue on foot.',
      'Vesper':'Take the lunar shuttle in a story world’s capital after repairing the drive.'
    },
    refs,related:['quest-drive','ship-launch','space-cruise','space-engine','guide-survey','space-kit','planet-vesper']
  }
}

function surveyGuide(){
  return {
    id:'guide-survey',name:'Planet survey and outpost contracts',category:'Guides',art:['icon','compass'],
    description:'After landing, scan the original pad at 0, 0. Pin a reading to follow the mint arrow. Stay outdoors in the marked region, leave combat and reopen Planet survey to scan. At the cave, stay outside the entrance.',
    source:'J → Quest log → Planet survey. Parking elsewhere moves your ship marker. The survey pad stays at 0, 0.',
    stats:{
      'Landing pad':'2 Star ore · 20 Mining XP · Opens First contact',
      'Cave entrance':'8 crowns · 20 Archaeology XP',
      Capital:'1 star glass · 20 Astronomy XP',
      'After all three':'Return to the original pad for colony construction. If the sector has an outpost contract, register and file the report at that station.',
      'Copper Ring':'The three nearby worlds have colony sites and envoys. Outpost contracts start beyond this sector.',
      'Return visits':'Survey readings, local camps, waystones and colony progress stay on the planet. You keep your backpack, bank and skills.'
    },
    related:['guide-travel','space-first-contact','space-outposts','space-settle','space-fleet','guide-ocean']
  }
}

function oceanGuide(){
  const reefs=oceans.map(i=>[surveys[i].type+' · '+raw[localIngredient({frontier:i},'ore')].name,surveyId(i)])
  return {
    id:'guide-ocean',name:'Diving suit, submarine and sonar',category:'Guides',art:['entity','submerged',3,0],
    description:'On '+planetNames(oceans)+', walk south from the first pad into the sea to launch your skiff. Sail beyond the pale shallows. Press E in dark blue water and choose Submarine to bring both the drill and the built-in suit.',
    source:'In orbit → Ship → Kit. A standalone suit lets you swim into archives and wrecks. The submarine includes the suit and lets you drill abyssal seams.',
    stats:{
      'M · Chart':'Pause the dive and pick a site. Each district has its own city, seam, archive and vault.',
      'Q · Hatch':'Leave the sub in your suit. Swim back to the parked hull to board again.',
      'E · Oxygen garden':'Refill your current tank. Visit in the sub to refill both tanks. Air drains 32% faster on Night reef.',
      'Empty tank':'The skiff tows you back. District progress stays saved, but a turtle escort or lighthouse run must start again.',
      'Space · Sonar':'Stun nearby predators for 3 seconds. Move out of the warning ring while sonar recharges for 5 seconds.',
      'Restore a city':'Search the archive in your suit, then drill the seam in the same district. Bring the seal and crystal to the city.',
      'Hidden vault':'Search the wreck in your suit. Follow its chart, ping sonar within 116 px of the vault and open it before surfacing.'
    },
    refs:{'Seam ore':reefs},
    related:['space-kit','place-dive','place-submerged-vault','place-turtle','place-beacon']
  }
}

function surveyPage(page,i){
  const biome=biomes[i],world=worlds.length+i,step=firstVisit(world),gate=campaign[step-1]
  const aid=landingAid(i),cargo=localCargo({frontier:i})
  const sector=Math.max(0,i-2),hub=hubs[sector][0]
  const ocean=biome.theme==='Ocean',mask=biome.theme==='Gas'
  page.source='Finish chapter '+step+' · '+gate.name+' on '+placeName(gate.world)+'. '+
    (mask?'Fit a gas mask in Ship → Kit. ':'')+page.source
  const [pad,cave,city]=readings(i)
  const {Gravity,Hazard,Envoy,Request,Export}=page.stats
  page.stats={
    Sector:hub,Landing:mask?'Gas mask required':ocean?'Free skiff · Fit a suit or sub to dive':'Story clearance',
    Gravity,'Walking speed':page.stats['Walking speed'],Hazard,Capital:biome.town,Village:biome.village,
    'Scan at 0, 0':pad,'Cave entrance':cave,[biome.town]:city,
    'Survey report':sector?'File at '+hub+' for free station service':'No outpost contract',
    Envoy,Request,'Service pact':'+'+aid.fuel+'% fuel · +'+aid.engine+'% engine on the first landing each new day',
    'Colony output':'Collect at 0, 0 after founding a colony',Export
  }
  page.refs={
    'Unlocks after':[['Chapter '+step+' · '+gate.name,chapter(step)]],
    'Local harvests':Object.values(raw).filter(m=>m.index===world).map(m=>[m.name,'native-'+m.id]),
    'Wildlife':[...frontierPacks[i],...bestiary[world]].map(e=>[e.name,'creature-'+e.id]),
    'Underground':[[cavePacks[world].name,'creature-cavern-'+world],...(seams[i]?[[seams[i].name,'node-seam-'+i]]:[])],
    Bosses:[['Vault · '+surveyBosses[i].name,'survey-guardian-'+i],['B5 · '+hiddenBosses[i].name,'hidden-guardian-'+i]],
    Trade:[[mints[i],'currency-mint'+i],[cargo.name,'space-cargo-'+cargo.id]]
  }
  page.related=[chapter(step+1),'weather-'+world,'space-kit',...(ocean?['guide-ocean']:[]),'guide-survey','space-first-contact','guide-travel']
}

export function travelPages(){
  const pages=spacePages()
  const index=new Map(pages.map(p=>[p.id,p]))
  surveys.forEach((_,i)=>surveyPage(index.get(surveyId(i)),i))
  const equipment=index.get('space-kit')
  equipment.description='A gas mask seals automatically for landings on '+planetNames(gas)+'. The skiff is standard on '+planetNames(oceans)+'. Buy a submarine to get its built-in diving suit, or buy the suit separately for swimming trips.'
  equipment.stats=Object.fromEntries(kit.map(item=>[item.name,price(item.cost)||'Standard issue']))
  equipment.source='In orbit → Ship → Kit. Bring Star ore for these purchases. On a gas world’s chart entry, select Kit once the story route opens.'
  equipment.related=['guide-ocean','space-rock','space-glass',...gas.map(surveyId),...oceans.map(surveyId)]
  const colony=index.get('space-settle')
  colony.source='J → Quest log → Planet survey · Outdoors at the original pad, out of combat, after all three readings'
  colony.description='Build a colony, then a greenhouse and a spaceport. Each tier adds one unit to every delivery. A supply pact adds another unit. Collect exports here in person. A spaceport offers free fuel and repairs.'
  colony.stats={Worlds:surveys.length,'Found colony':'8 Star ore · 48 crowns · 2 aether · 1 star glass',
    'Build greenhouse':'12 Star ore · 72 crowns · 2 star glass',
    'Raise a spaceport':'18 Star ore · 120 crowns · 6 aether · 3 star glass · 1 Starheart',
    Production:'One delivery per 180 seconds of flight',Storage:'Two deliveries'}
  colony.related=['guide-survey','space-first-contact','space-rock','rare-starheart','space-fleet']
  index.get('space-first-contact').related=['guide-survey','space-settle','guide-travel']
  index.get('space-outposts').related=['guide-survey','space-engine','guide-travel']
  index.get('space-flight').related=['ship-launch','guide-travel','space-cruise','space-engine','space-port']
  index.get('space-cruise').related=['guide-travel','space-engine','space-outposts']
  const engine=index.get('space-engine')
  engine.source='In orbit → Ship → Refine aether, Field repair or Call a rescue tug. A tow gives you a berth at Copper Ring. Buy fuel and repairs separately.'
  engine.stats['Field repair']='2 Star ore for 30% engine condition and 4 hull'
  engine.stats.Tug='12 crowns. Pay what you have at 1 hull, below 1% fuel or below 1% engine condition.'
  engine.related=['space-port','space-outposts','space-crew','space-rock','space-settle']
  const glass=index.get('space-glass')
  glass.stats.Surface='1 for scanning the capital on each survey planet'
  glass.related=['guide-survey','space-rock','space-wreck','space-kit']
  const fleet=index.get('space-fleet')
  fleet.source='In orbit → Ship → Fleet. Commission an escort for 88 crowns, 9 Star ore, 3 aether and 1 star glass.'
  fleet.stats.Routes='Carry mail · 3 min for 11 crowns. Tow asteroids · 4½ min for 3 Star ore. Chart the void · 7½ min for 1 star glass.'
  fleet.related=['space-settle','space-yards','space-bounty','space-crew']
  return [routes(),surveyGuide(),oceanGuide(),...pages]
}
