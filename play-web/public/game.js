import {insidePlanet,isGullwake} from './planet-bounds.js'
import {cuttingBonus,woodBlock,strikeNode} from './harvest-levels.js'
import {initNurseries,populateNursery,inspectBed,treeHabitat} from './nursery.js'
import {restoreEncounter} from './encounter.js'
import {guildGrounds,harvestSeam,harvestCow} from './guild-grounds.js'
import {initGuild} from './guild.js'
import {allowStrike,applyDamage,courtEvent,initDelves,enterDelve,finishDelve,runOf,throneKill,takeScroll} from './delves.js'
import {storePrompt} from './stores.js'
import {weather} from './climate.js'
import {climateSample,terrains} from './geography.js'
import {initJourney,chapter,chapterTarget,readChapter,stageChapter,chapterGoal,guardianFall,tickChapter,paintChapter,advanceSurveyPin,vaultHint,storyAftermath} from './campaign.js'
import {driveLock} from './kingdoms.js'
import {prepareHunt,retire,refreshHunt,trackHarvest} from './respawn.js'
import {shapeCavern,tickCavern,clearGallery,readEcho,depthAt} from './caverns.js'
import {tickVents} from './high-country.js'
import {fieldAction} from './field-jobs.js'
import {onFrontier,planetStory,returnToOrbit,resumeSurface} from './frontier.js'
import * as sea from './ocean.js'
import {populateEcology,tickEcology,richVein} from './frontier-ecology.js'
import {braceDamage} from './wildlife.js'
import {raidKill} from './villages.js'
import {raw,harvestStack,recordHarvest,initHarvests,costPlan} from './harvests.js'
import {dressCitizens,localVoice} from './cultures.js'
import {initCargo,cargo} from './cargo.js'
import {evade,markElites,eliteDamage} from './bloodsteel.js'
import {rollHeirloom} from './heirlooms.js'
import {attack,advanceShots,advanceBurns} from './combat.js'
import {rollWindow} from './counterplay.js'
import {initHotbar} from './hotbar.js'
import {plants,initPlants,harvestId,brews} from './botany.js'
import {initDisciplines,selected,wandPower,hasRangedWeapon} from './disciplines.js'
import {nextXP,skillLevel,xpCurve,xpCap,migrateProgression,manaGrowth,masterySteps} from './progression.js'
import {initWaypoints,publicStone,teleport,revivalSurface,revivalLanding} from './waypoints.js'
import {hitsBase,occupiedBase} from './obstacles.js'
import * as mates from './companions.js'
import {populateCamp,useCamp,tickCamp,quickFire,CLEARED} from './build.js'
import {spaceColonies,outerSystem} from './space.js'
import {initScarcity,findRare,rares} from './scarcity.js'
import * as adv from './adventure.js'
import {initBook,rank,train,label} from './professions.js'
import {workTick,advanceWorld,initRealms,domainInfo,tickWorld,refreshSite,eventKill,siteAction} from './realms.js'
import {updateNight} from './night.js'
import {gravityAt,walkingSpeed,dodgeTime,operate} from './orbit.js'
import {fieldMaterials,fieldYield,fieldRecipes,planetRecipes,province,attuned} from './regions.js'
import {initMoney,earnMoney,spend,funds,currencyLabel} from './currency.js'
import {initCrown} from './crown.js'
import {initUpgrades} from './upgrades.js'
import {shipNames} from './flight.js'
import {ready,reachable,besideShip,placeShip} from './airfield.js'
import {migrateEstates,populateEstate,refreshEstate,manageEmployee} from './homestead.js'
import {titles,props,landmarks,wards,roomKind} from './districts.js'
import {bankRefuge,enterWatch,marked,tickWatch} from './city-watch.js'
import {service} from './services.js'
import {steer,graze,advanceBolts,crawlerAttack,moves} from './enemies.js'
import {worlds, relics, intro} from './lore.js'
import {W,H,hash,layout,areaName,generate,zoneKey,distance,monsters,isThreat,resources,solid,fixedBox} from './world.js'
import {footprint} from './art/footprints.js'
import {walkable,surfaceAt} from './art/terrain.js'
import {contract} from './contracts.js'
import {combatPerks,normalizeHero} from './hero.js'
import {populateRaiders,plunderRaider} from './raiders.js'
import {placeSlayerMaster} from './slayer.js'
import {populateEncounterSite,useSiteObject,siteKill} from './encounter-sites.js'
import {initKeepsakes,siteMarkers,caseAction,takePassage,losePurse,recoverPurse} from './keepsakes.js'
import {trainTravel,travelPace,wardFactor,spiritStrike} from './specialist-skills.js'
import {advancePursuit,releasePursuers} from './pursuit.js'
import {tickTownDefense,guardDefeat,patrolFrame} from './town-defense.js'
import {nightDemonLoot,initGear,stats,dropGear,gearCount,crawlerLoot,gearInfo,materials,maxMana,capMana,drawStyle,drawnStyle,wieldingWand,weaponStyles,weaponStyle,equippedWeapon,weaponSkills,matchedSet} from './gear.js'
import {initPack,settlePack,packFull,fitsPack,populateLoot,placeLoot,takeLoot} from './pack.js'
import {talk,roam,restoreResidents} from './town.js'
import {trophies,threatened} from './bosses.js'
import {tickGuardian,releaseGuard} from './guardian-ai.js'
import {initFishing,fish,cook,fishPrompt,fishingTick,nearestLine,fishGuide,dishes} from './fishing.js'
import {discover} from './wilds.js'
import {landscape,riverDepth,terrainBlock,waterKind} from './art/continents.js'
import {populateExpedition,useLandmark,expeditionKill,tickTrail} from './expeditions.js'
import {puddleAt} from './art/environment.js'

const hostileTypes=new Set(monsters)
export const skills={combat:'Combat',wood:'Woodcutting',ore:'Mining',fire:'Firemaking',craft:'Crafting',gather:'Herbalism'}
export const items={wood:'Heartwood',ore:'Star ore',crystal:'Aether',shroom:'Glowshroom',flower:'Sunleaf',potion:'Tonic',manaPotion:'Mana potion',coin:'Crowns',
  ...Object.fromEntries(Object.entries(plants).map(([id,plant])=>[id,plant.name]))}
export const weapons=['Courier blade','Ember sabre','Astral edge','Dawnbringer']
export function manaPotionGain(s,max=maxMana(s)){
  return Math.max(0,Math.min(max-Math.floor(s.adventure.mana),Math.ceil(max*.4)))
}
export const bladeRanks=[
  {cost:{ore:6,crystal:2,wood:4},craft:2},
  {cost:{ore:14,crystal:5,wood:8},craft:3},
  {cost:{ore:28,crystal:10,wood:16},craft:5}
]
export function recipeFor(s,rec){
  if(rec.id==='blade')return {...rec,...bladeRanks[s.gear.blade]}
  if(rec.id==='potion'){
    const quantity=1+masterySteps(s.skill.craft)
    if(quantity>1)return {...rec,quantity,title:'Brew '+quantity+' tonics'}
  }
  return rec
}
export const recipes=[
  {id:'potion',title:'Brew a tonic',desc:'Recover 36 HP. Quick slot 4 by default.',cost:{shroom:2,flower:1},icon:'potion',output:'potion'},
  {id:'manaPotion',title:'Brew a mana potion',desc:'Restore 40% of your maximum mana. Drink from the backpack or assign to a quick slot.',cost:{crystal:1,flower:2},icon:'manaPotion',output:'manaPotion'},
  {id:'fire',title:'Light a campfire',desc:'Rest and set a new checkpoint.',cost:{wood:2},icon:'fire'},
  {id:'bow',title:'Comet bow',desc:'Fire stars from a distance. Endless arrows.',cost:{wood:4,ore:2,crystal:1},icon:'bow'},
  {id:'blade',title:'Temper blade',desc:'Increase melee damage. Three upgrades.',...bladeRanks[0],icon:'sword'},
  {id:'shield',title:'Starplate',desc:'Reduce incoming damage by 30%.',cost:{ore:14,crystal:5},craft:3,icon:'shield'},
  {id:'warp',title:'Warp drive',desc:'Repair Moth with the Seed Sigil.',cost:{wood:3,ore:2,crystal:1},icon:'warp'},
  {id:'boots',title:'Wind boots',desc:'Move 24% faster.',cost:{wood:9,crystal:4,flower:6},craft:3,icon:'boots'},
  ...brews,...fieldRecipes,...planetRecipes,
]
export function newGame(seed,continent=true){
  return {version:1,xpCurve,seed,continent,journey:{step:0},r:0,i:0,j:0,inside:'',x:0,y:-42,dir:0,hp:50,xp:0,level:1,minutes:480,
    bag:{coin:24,ore:0,crystal:2,shroom:3,potion:2,wood:0,flower:0},
    skill:Object.fromEntries(Object.keys(skills).map(k=>[k,0])),gear:{blade:0},slot:0,
    progress:worlds.map(()=>({})),relics:[],seen:{},changes:{},camps:{},respawn:null,
    ended:false,muted:false,steps:0,kills:0}
}
// A save without a chapter record predates the campaign. Keep the pilot,
// belongings and world edits, but return to the wreck with fresh story gates.
function startAtWreck(s){
  if(onFrontier(s))returnToOrbit(s)
  Object.assign(s,{journey:{step:0},ended:false,r:0,i:0,j:0,inside:'',x:0,y:-42,pin:null,respawn:null})
  for(const key of ['parking','berth','threshold','inOrbit','enteringOrbit','overflight'])delete s[key]
  delete s.gear.warp
  for(const [r,p] of s.progress.entries()){
    if(p.boss)restoreGuardian(s,r)
    delete p.cave
    delete p.dungeon
  }
}

// Before the single campaign, a pilot could clear a vault before its chapter.
function restoreGuardian(s,r){
  delete s.progress[r].boss
  const [i,j]=layout(s.seed,r,s.continent).dungeon
  const boss=generate(s.seed,r,i,j,'dungeon',s.continent).objects.find(o=>o.boss)
  if(boss)delete s.changes[boss.id]
  if(s.court?.runs)delete s.court.runs['r'+r+':'+i+':'+j+':vault']
  return zoneKey(r,i,j,'dungeon')
}

// Remap the story sites before moving a pilot out of an old island save.
// The landing and interiors keep their IDs. The outer wilderness is new.
export function expandWorld(old){
  if(old.continent)return old
  const s=JSON.parse(JSON.stringify(old))
  s.continent=true;s.chops={};s.changes={};s.camps={};s.seen={};s.respawn=null
  for(let r=0;r<worlds.length;r++){
    const prior=layout(s.seed,r),now=layout(s.seed,r,true)
    for(const k of ['harbor','village','city','cave','dungeon']){
      const prev=prior[k]||[0,0],next=now[k]||[0,0]
      const before=zoneKey(r,...prev),after=zoneKey(r,...next)
      for(const field of ['changes','camps','seen']){
        for(const [key,value] of Object.entries(old[field])){
          if(!key.startsWith(before))continue
          if(field==='changes'&&k!=='harbor'&&key[before.length]==='#')continue
          s[field][after+key.slice(before.length)]=value
        }
      }
    }
    if(s.progress[r].letter){
      const letter=generate(s.seed,r,...now.village,'',true).objects.find(o=>o.kind==='letter')
      s.changes[letter.id]=1
    }
  }
  Object.assign(s,{i:0,j:0,x:0,y:-42,inside:''})
  return s
}
export const maxHP=s=>45+s.level*5+3*Math.min(5+masterySteps(s.professions?.tailoring),s.workshop?.lining||0)+15*(s.upgrades?.medbay||0)
export {nextXP,skillLevel}
const fieldSkills={wood:'woodcutting',ore:'mining',gather:'herbalism'}

export const sameZone=(z,s)=>z.key===zoneKey(s.r,s.i,s.j,s.inside)

// An old save, checkpoint or waystone can intersect water or a rock wall.
// Search outward within the same cell, keeping the player's world and
// progress intact. Prefer a bank with room to move around the landing.
function recoverGround(s,z){
  let shallows
  const tryPoint=(x,y)=>{
    if(x<=-W/2+3||y<=-H/2+3||x>=W/2-3||y>=H/2-3)return
    if(terrainBlock(z,x,y)||occupiedBase(z,x,y,5))return
    if(riverDepth(z,x,y)===1){shallows??={x,y};return}
    s.x=x;s.y=y
    return true
  }
  const x=Math.floor(s.x),y=Math.floor(s.y)
  for(let r=4;r<=W;r+=4){
    for(let d=-r;d<r;d+=4){
      if(tryPoint(x+d,y-r)||tryPoint(x+r,y+d)||tryPoint(x-d,y+r)||tryPoint(x-r,y-d))return
    }
    if(shallows&&r>=48)break
  }
  if(shallows)Object.assign(s,shallows)
}

export class Game{
  static resume(state,emit){
    const {encounter,...save}=state
    const game=new Game(save,emit,encounter?.player?.time)
    restoreEncounter(game,encounter)
    return game
  }
  constructor(state,emit=()=>{},time=0){
    if(state.journey===undefined)startAtWreck(state)
    delete state.saga
    if(onFrontier(state)){
      state.fieldRecord??={}
      if(Number.isInteger(state.campaign?.seed)){
        const body=outerSystem(state.campaign.seed).find(o=>o.kind==='planet'&&o.index===state.frontier)
        if(body)state.planetName=body.name
      }
    }
    initJourney(state)
    initKeepsakes(state)
    state.huntTime=Number.isFinite(state.huntTime)&&state.huntTime>0?state.huntTime:0
    initCargo(state)
    initHarvests(state)
    initNurseries(state)
    // Keep this stack optional in the original save schema.
    const manaPotions=state.bag.manaPotion
    state.bag.manaPotion=Number.isSafeInteger(manaPotions)&&manaPotions>0?Math.min(manaPotions,1e9):0
    for(const k of Object.keys(fieldMaterials))if(!Number.isSafeInteger(state.bag[k])||state.bag[k]<0)state.bag[k]=0
    initCrown(state);initMoney(state);initUpgrades(state)
    initDelves(state)
    initPlants(state)
    initFishing(state)
    initScarcity(state);initBook(state);initGuild(state);initRealms(state)
    state.continent=state.continent===true
    state.waystones??={}
    if(state.continent&&!insidePlanet(state.seed,state.r,state.frontier,state.i*W+state.x,state.j*H+state.y)){
      Object.assign(state,{i:0,j:0,x:0,y:-42,inside:''})
      delete state.threshold
    }
    if(state.continent)migrateEstates(state)
    initWaypoints(state)
    if(state.revival&&!revivalSurface(state,state.revival))delete state.revival
    state.chops??={}
    if(!['sword','gun','staff'].includes(state.style))state.style='sword'
    state.mastery=Object.fromEntries(['sword','staff','gun'].map(id=>[id,Math.min(xpCap,Math.max(0,Number(state.mastery?.[id])||0))]))
    migrateProgression(state)
    initGear(state)
    state.hero=normalizeHero(state)
    adv.initAdventure(state)
    initDisciplines(state)
    initHotbar(state)
    this.specialCD=0;this.blinkCD=0
    initPack(state,gearCount);mates.initCompanions(state)
    this.s=state;this.zones=new Map();this.fx=[];this.time=time
    this.emit=(type,value)=>{
      // Resolve multi-part rewards only after all drop rolls are complete.
      const moved=(type==='save'||value?.treasure)&&settlePack(this.s,this)
      if(moved&&value?.treasure)value.treasure.stored=moved
      const result=emit(type,value)
      if(moved&&!value?.treasure)emit('toast','Pack full · Extra loot on the ground')
      return result
    }
    const ownedShips=Array.isArray(state.fleet)?state.fleet.filter(i=>Number.isInteger(i)&&i>=0&&i<shipNames.length):[]
    state.fleet=[...new Set([0,...ownedShips])]
    if(!state.fleet.includes(state.shipIndex))state.shipIndex=0
    if(!ready(state)){
      delete state.inOrbit
      delete state.enteringOrbit
      if(state.inside==='cabin')Object.assign(state,{inside:'',i:0,j:0,x:0,y:-42})
      if(state.respawn?.inside==='cabin')state.respawn=null
    }
    this.cd=0;this.hurt=0;this.dash=0;this.dashCD=0;this.walking=false;this.face=[0,1]
    this.stride=9;this.foot=0;this.wet=0
    // An old town can have been replaced or its streets redrawn. Rebind
    // the return door before opening an interior from a saved session.
    const shop=roomKind(state.inside),door=state.threshold
    if(state.continent&&shop&&door&&!door.underkeep){
      const doors=this.at(state.i,state.j).objects.filter(o=>o.doorway&&o.kind===shop&&!o.gone)
      const nearest=doors.sort((a,b)=>distance(a,door)-distance(b,door))[0]
      if(nearest)state.threshold={r:state.r,i:state.i,j:state.j,x:nearest.x,y:nearest.y+21}
      else{
        Object.assign(state,{inside:'',x:0,y:0})
        delete state.threshold
      }
    }
    this.loadArea(false)
    if(state.hp<=0)this.fallen=.5
  }
  rank(id){return rank(this.s,id)}
  train(id,n){
    const s=this.s,before=rank(s,id),earned=train(s,id,n)
    if(!earned)return
    const level=rank(s,id)
    if(id==='magic'&&level>before)s.adventure.mana+=(level-before)*manaGrowth.magic
    // Keep frequent combat hits quiet between milestones. Float gathering
    // progress above the loot label so rare drops keep their own message.
    if(level>before||['woodcutting','mining','herbalism','fishing','fire','construction'].includes(id)){
      const text=level>before?label(id)+' Lv. '+level:'+'+earned+' '+label(id)+' XP'
      // One kill can raise both weapon mastery and hunting. Give each
      // its own line, keeping at most two notices after a burst of gains.
      const active=this.fx.filter(f=>f.training)
      if(active.length>=2)this.fx.splice(this.fx.indexOf(active[0]),1)
      if(active.length)active.at(-1).y=Math.min(active.at(-1).y,s.y-63)
      this.fx.push({x:s.x,y:s.y-48,text,color:level>before?'#ffed94':'#8ce4ce',training:true,life:1,ttl:1})
    }
  }
  advanceWorld(){advanceWorld(this)}
  domain(){return {...domainInfo(this.s),colonies:spaceColonies(this.s)}}
  canRest(zone=this.zone,position=this.s){
    if(this.fallen||this.victory||this.fx.some(o=>o.bolt&&o.life>0))return false
    return !zone.objects.some(o=>isThreat(o)&&(
      o.state==='windup'||o.state==='rush'||distance(o,position)<(o.boss?290:zone.type==='harbor'?56:98)))
  }
  get gravity(){return gravityAt(this.s)}
  get w(){return onFrontier(this.s)?planetStory(this.s):worlds[this.s.r]}
  get p(){return onFrontier(this.s)?this.s.fieldRecord:this.s.progress[this.s.r]}
  get blessing(){return this.s.blessing?.until>this.s.minutes?this.s.blessing:null}
  get max(){return maxHP(this.s)}
  get maxMana(){return maxMana(this.s)}
  get damageTakenFactor(){
    const s=this.s
    return (s.gear.shield?.7:1)*Math.max(.15,1-stats(s).defense-combatPerks(s).resist/100-(this.blessing?.defense||0))
  }
  refreshEstate(){refreshEstate(this)}
  get zone(){return this.current}
  get patrol(){return patrolFrame(this)}
  get player(){return this.s}
  get ground(){
    const z=this.zone
    return surfaceAt(this.s.x,this.s.y,z.seed,z.r,z.inside,z.type==='harbor',z)
  }
  get goals(){return layout(this.s.seed,this.s.r,this.s.continent)}
  at(i,j,inside=''){
    const s=this.s,key=zoneKey(s.r,i,j,inside)
    if(!this.zones.has(key)){
      const z=generate(s.seed,s.r,i,j,inside,s.continent,landscape,s.chops,s.frontier)
      if(z.type==='sea'||z.type==='gullwake'){
        this.zones.set(key,z)
        return z
      }
      if(onFrontier(s)){
        z.frontier=s.frontier
        z.placeName=!inside&&({harbor:this.w.name,village:this.w.village,city:this.w.town})[z.type]
        for(const o of z.objects){
          if(o.role)o.prompt=({king:'Speak to the steward',guard:'Speak to the patrol',archive:'Survey archive'})[o.role]||'Survey station'
          if(o.station==='moon')o.prompt='Planet survey'
          if(o.kind==='letter')o.prompt='Read survey log'
        }
      }
      placeSlayerMaster(s,z)
      dressCitizens(z)
      if(s.continent&&(inside==='cave'||inside==='dungeon'||z.depth))shapeCavern(z)
      const orchardSeen=new Set()
      for(const o of z.objects){
        if(!inside&&s.continent&&!onFrontier(s)&&(resources.includes(o.kind)||o.kind==='peak')){
          o.habitat=terrains[climateSample(s.seed,s.r,i+o.x/W,j+o.y/H)&15]
        }
        if(!inside&&(o.kind==='tree'||o.kind==='log'))o.habitat=treeHabitat(z,o.x,o.y,o.habitat||z.biome)
        // Favor Heartwood around the starting meadows. Change the variant
        // before rendering so the canopy always agrees with the reward.
        if(!inside&&s.r===0&&!onFrontier(s)&&o.kind==='tree'&&o.habitat==='meadow'){
          if(orchardSeen.has(o.v&3)&&hash(z.seed,o.x,o.y,341)%2===0)o.v=0
          orchardSeen.add(o.v&3)
        }
        if(o.kind==='rock'||o.kind==='ore')richVein(s,z,o)
        if(!inside&&!o.native&&resources.includes(o.kind))o.specialty=fieldYield(z,o)?.id
        if(o.kind==='tree'||o.kind==='ore'&&!o.native){
          o.hardness=o.kind==='ore'?3:4+((o.x^o.y^o.v^z.seed)&1)
          o.cuts=Math.max(0,Math.min(o.hardness-1,Number(s.chops[o.id])||0))
        }
        if(o.kind==='letter'&&this.p.letter)o.gone=true
        if(!s.changes[o.id])continue
        // Older terrain used these object indices for resources or foes.
        // Harvest and kill flags can never remove public fixtures.
        if(o.waystone||o.slayerMaster||o.doorway||o.role||o.merchant||o.smith||o.station||
            ['market','palace','bank','cave','dungeon'].includes(o.kind)){
          delete s.changes[o.id]
          delete s.chops[o.id]
          continue
        }
        if(!o.story&&resources.includes(o.kind)&&s.changes[o.id]!==CLEARED){
          // Older seeds can have a harvested node omitted by today's density cap.
          if(o.gone){delete s.changes[o.id];continue}
          trackHarvest(s,z,o)
        }
        if(o.kind==='chest')o.v=1
        else if(o.kind==='tree'&&s.changes[o.id]!==CLEARED)o.kind='stump'
        else o.gone=true
      }
      if(s.camps[key])z.objects.push({...s.camps[key],kind:'fire',placed:true,id:key+'@camp'})
      populateEstate(s,z)
      refreshSite(this,z)
      populateCamp(s,z)
      populateLoot(this,z)
      if(s.parking)placeShip(s,z)
      populateEncounterSite(this,z)
      populateEcology(this,z)
      guildGrounds(s,z)
      populateExpedition(this,z)
      populateNursery(s,z)
      populateRaiders(this,z)
      markElites(s,z)
      prepareHunt(this,z)
      restoreResidents(s,z)
      this.zones.set(key,z)
    }
    const cell=this.zones.get(key)
    // The renderer, path planner and collision checks can all see a tile
    // before we enter it. They must use the same public spawns as gameplay.
    if(cell!==this.current)this.living?.preview?.(this,cell)
    return cell
  }
  loadArea(announce=true){
    const s=this.s
    this.blockedUntil=0
    releasePursuers(this)
    this.current=this.at(s.i,s.j,s.inside)
    siteMarkers(this)
    if(this.current.shop)dressCitizens(this.current,s.threshold)
    if(!mates.flying(this)&&!sea.afloat(this)&&(terrainBlock(this.current,s.x,s.y)||
      !announce&&s.continent&&!s.inside&&occupiedBase(this.current,s.x,s.y)))recoverGround(s,this.current)
    if(this.current.cavern&&(depthAt(this.current.cavern,s.x,s.y)<3||occupiedBase(this.current,s.x,s.y))){
      s.x=0;s.y=85
    }
    const fresh=!s.seen[this.zone.key]
    s.seen[this.zone.key]=true
    if(s.continent&&!s.inside&&!s.i&&!s.j)s.waystones[this.zone.key]={i:0,j:0,r:s.r,x:0,y:-42,name:this.w.name}
    advanceSurveyPin(this)
    if(s.inside==='dungeon'&&this.isPinnedHere()&&!s.pin.quest)s.pin=null
    if(!s.inside&&this.isPinnedHere()){
      const keep=s.pin.dispatch?this.zone.objects.some(o=>o.story):s.pin.quest==='local'||
        this.zone.objects.some(o=>!o.gone&&(s.pin.quest==='grave'&&o.grave||s.pin.quest==='case'&&o.clue))||
        !s.pin.quest&&s.pin.fish===undefined&&(this.lairChief||this.zone.type==='dungeon')
      if(!keep)s.pin=null
    }
    this.fx=[];this.hurt=1.2;this.flashUntil=0;this.swing=null;this.motion=null;this.dash=0;this.wet=0
    this.counterUntil=0
    delete this.counterReadyAt
    // A return through the same door must not strip a live throne's guards.
    if(this.zone.objects.some(o=>o.retinue)&&!this.zone.objects.some(o=>o.throne!=null&&!o.gone)){
      this.zone.objects=this.zone.objects.filter(o=>!o.retinue)
    }
    for(const enemy of this.zone.objects)if(enemy.boss||enemy.champion){
      enemy.nextWave=enemy.warning=enemy.pool=enemy.charge=null
      enemy.lift=0
    }
    for(const [k,z] of this.zones)if(z.r!==s.r||Math.abs(s.i-z.i)>2||Math.abs(s.j-z.j)>2)this.zones.delete(k)
    refreshHunt(this)
    stageChapter(this)
    enterDelve(this)
    this.living?.enter(this)
    if(s.skullUntil||this.cityWatch)enterWatch(this)
    fieldAction(this,'arrive',this.zone)
    if(announce){
      if(fresh){this.xp(10);fieldAction(this,'explore',this.zone)}
      if(!s.continent||s.inside||this.zone.type!==this.zone.biome||this.lastBiome!==this.zone.biome||this.lairChief)this.emit('arrive',areaName(this.zone))
      if(s.inside==='dungeon'&&!this.p.dungeon)this.emit('toast',this.w.boss+' · '+vaultHint(this))
      this.emit('save')
    }
  }
  revive(){
    const {s}=this,p=s.revival
    if(p&&revivalSurface(s,p)){
      if(resumeSurface(s,p.surface)){
        this.zones.clear()
        s.waystones??={};s.chops??={}
        initRealms(s)
        if(s.continent)migrateEstates(s)
        initWaypoints(s)
      }
      // A landing is recomputed on every death. A tree, building or foe
      // may since have occupied the original ground.
      const safe=revivalLanding(this,p)
      if(safe)return this.jump(p.i,p.j,safe.x,safe.y,'',p.r)
      this.emit('toast','No safe ground there · Returning to port')
      return this.jump(0,0,0,-42,'',p.r)
    }
    delete s.revival
    const camp=s.respawn?.r===s.r?s.respawn:{i:0,j:0,x:0,y:-42,inside:''}
    this.jump(camp.i,camp.j,camp.x,camp.y,camp.inside)
  }
  jump(i,j,x=0,y=0,inside='',r=this.s.r){
        if(this.s.continent&&!insidePlanet(this.s.seed,r,this.s.frontier,i*W+x,j*H+y))return false
    this.lastBiome=this.zone.biome
    Object.assign(this.s,{r,i,j,x,y,inside})
    this.loadArea()
  }
  isPinnedHere(){
    const {pin,r,i,j}=this.s
    return pin?.r===r&&pin.i===i&&pin.j===j
  }
  get lairChief(){
    return this.zone.placeName&&this.zone.objects.find(o=>o.native?.lair&&!o.gone)
  }
  travel(point){return teleport(this,point)}
  restage(){stageChapter(this)}
  openStoryVault(r){
    const p=this.s.progress[r]
    if(p.boss)this.zones.delete(restoreGuardian(this.s,r))
    p.dungeon=true
  }
  paintMission(g,x,y){paintChapter(this,g,x,y)}
  goal(){return chapterGoal(this)}
  target(){
    const s=this.s,[,pos,kind]=this.goal()
    if(this.zone.cabin||this.zone.moon)return null
    if(this.zone.shop)return this.zone.objects.find(o=>o.exit)
    if(this.isPinnedHere()&&(s.pin.quest==='grave'||s.pin.quest==='case')){
      const found=this.zone.objects.find(o=>!o.gone&&(s.pin.quest==='grave'?o.grave:o.clue))
      if(found)return {...found,pin:true}
    }
    const stage=chapterTarget(this)
    if(stage)return stage
    if(this.zone.depth)return this.zone.objects.find(o=>o.deeper||o.vault&&!o.v)
    if(s.pin?.r===s.r&&!s.inside&&!this.isPinnedHere())return {x:(s.pin.i-s.i)*W,y:(s.pin.j-s.j)*H,pin:true}
    if(!s.inside&&s.pin?.dispatch&&this.isPinnedHere()){
      const marker=this.zone.objects.find(o=>o.story&&!o.gone)
      if(marker)return {...marker,pin:true}
    }
    if(!s.inside&&this.zone.type==='dungeon'&&this.isPinnedHere()){
      const door=this.zone.objects.find(o=>o.kind==='dungeon'&&!o.gone)
      if(door)return {...door,pin:true}
    }
    const chief=this.lairChief||this.zone.objects.find(o=>o.worldBoss&&!o.gone)
    if(chief)return this.isPinnedHere()?{...chief,pin:true}:chief
    if(!pos)return null
    if(s.inside)return this.zone.objects.find(o=>!o.gone&&(s.inside===kind?o.kind==='shrine':kind==='guardian'&&s.inside==='dungeon'?o.boss:o.exit))
    const [i,j]=pos
    if(s.i===i&&s.j===j)return this.zone.objects.find(o=>o.kind===(kind==='guardian'?'dungeon':kind)&&!o.gone&&(kind!=='ship'||!o.encounter))
    if(s.continent)return {x:(i-s.i)*W,y:(j-s.j)*H}
    return s.i===i?{x:0,y:Math.sign(j-s.j)*H/2}:{x:Math.sign(i-s.i)*W/2,y:0}
  }
  xp(n,skill){
    const s=this.s
    if(skill)this.train(fieldSkills[skill]||skill,n)
    s.xp+=n
    while(s.xp>=nextXP(s)){
      s.xp-=nextXP(s);s.level++;s.hp=this.max
      s.adventure.mana+=manaGrowth.courier
      this.emit('toast','Level '+s.level+'  ·  Health restored  ·  +'+manaGrowth.courier+' max mana');this.sound('level')
    }
  }
  sound(name){this.emit('sound',name)}
  clearDropSpot(x,y){
    const z=this.zone
    if(Math.abs(x)>W/2-6||Math.abs(y)>H/2-6||!walkable(x,y,z.seed,this.s.inside,z)||occupiedBase(z,x,y,5))return false
    return !z.objects.some(o=>{
      if(o.gone||o.y<y)return false
      const box=footprint(o)||fixedBox(o)
      return box&&Math.abs(o.x-x)<box[0]+7&&o.y-y<box[1]
    })
  }
  itemName(id){
    const [kind,n]=id.split(':')
    if(kind==='gear')return gearInfo(Number(n)).name
    if(kind==='metal')return materials[n].name
    if(kind==='fish')return fishGuide[n][0]
    if(kind==='meal')return dishes[n][0]
    return raw[id]?.name||fieldMaterials[id]?.name||cargo[id]?.name||items[id]||rares[id]?.name||label(id)
  }
  gain(id,n){
    const s=this.s
    if(n>0&&id!=='coin'&&!s.bag[id]&&!fitsPack(s,{[id]:n})){
      placeLoot(this,id,n)
      this.emit('toast','Pack full · '+this.itemName(id)+' on the ground')
      return
    }
    s.bag[id]+=n
  }
  heal(n){
    this.s.hp=Math.min(this.max,this.s.hp+n)
    this.pop(this.s,'+'+n,'#91ffbf');this.sound('heal')
  }
  pop(o,text,color='#ffed94',damage=false){
    const fx={x:o.x,y:o.y-22,text,color,life:.8,ttl:.8}
    if(damage){
      fx.damage=true
      fx.victim=o.id
      fx.large=!!(o.profile||o.boss||o.native?.lair)
      fx.side=o===this.s||o.x<this.s.x?-1:1
    }
    this.fx.push(fx)
  }
  mark(o){this.s.changes[o.id]=1}
  strike(x,y){
    this.fx.push({x,y,life:.19,ttl:.19,fromX:this.s.x,fromY:this.s.y})
  }
  get nearby(){
    const s=this.s
    const nearby=this.zone.objects.filter(o=>!o.gone&&!hostileTypes.has(o.kind)&&(!props.includes(o.kind)||o.caravan)&&!['stump','rock','peak'].includes(o.kind)&&
      (!o.doorway||s.y>=o.y-10)&&distance(s,o)<(o.doorway?45:(solid[o.kind]||6)+29)&&
      (!this.zone.cavern||clearGallery(this.zone.cavern,s.x,s.y,o.x,o.y)))
      .sort((a,b)=>(distance(s,a)-(solid[a.kind]||6)*.6)-(distance(s,b)-(solid[b.kind]||6)*.6))[0]
    // Holding the action key by a rod must not start chopping a nearby tree.
    // A direct tap on the tree still passes it to use() as the preferred object.
    if(resources.includes(nearby?.kind)&&nearestLine(this))return
    return nearby
  }
  get action(){
    const o=this.nearby
    if(!o&&!nearestLine(this)&&mates.companionPrompt(this))return mates.companionPrompt(this)
    if(!o&&sea.afloat(this))return [0,14].includes(this.s.frontier)?'Skiff · Dive or fish':'Coastal skiff · Fish'
    if(!o||this.ground==='water'&&resources.includes(o.kind)){
      const cast=fishPrompt(this)
      if(cast)return cast
    }
    if(!o)return ''
    if(o.saga||o.cacheId)return o.prompt
    if(o.kind==='shrine'&&!onFrontier(this.s)&&['cave','dungeon'].includes(this.s.inside))return 'Story journal'
    if(o.kind==='pickup')return 'Pick up '+o.name+(o.count>1?' × '+o.count:'')
    if(o.merchant||o.kind==='market')return storePrompt(this,o)
    if(o.prompt)return o.prompt
    if(resources.includes(o.kind)){
      const blocked=o.kind==='tree'&&woodBlock(this.s,harvestStack(this.s,o))
      if(blocked)return this.itemName(harvestStack(this.s,o))+' · '+blocked
      const verb={tree:'Chop',ore:'Mine',log:'Take'}[o.kind]||'Pick'
      const yieldText=o.hardness?' ×1 · '+o.cuts+'/'+o.hardness+' hits':o.kind==='log'?' ×1':''
      return verb+' '+this.itemName(harvestStack(this.s,o))+yieldText
    }
    if(o.doorway)return 'Enter '+titles[o.kind]
    if(o.exhibit)return 'Look closer'
    if(landmarks.includes(o.kind))return titles[o.kind]
    if(o.service)return 'Talk'
    if(o.encounter)return 'Investigate'
    if(o.waystone)return this.s.waystones[this.zone.key]?'Waystone map':'Light waystone'
    if(o.kind==='ship')return ready(this.s)?shipNames[this.s.shipIndex]+' · Board or take off':'Repair ship'
    if(o.exit)return this.zone.depth>1?'Climb up':'Leave'
    if(o.deeper)return 'Descend'
    if(o.expedition)return 'Enter the depths'
    return ({rock:'',chest:o.v?'Inspect':'Open chest',sign:'Read sign',angel:'Talk',villager:o.merchant?'Trade':'Talk',market:'Trade',house:'Visit',tower:'Visit',dungeon:'Enter vault',cave:'Enter cave',letter:'Read letter',shrine:'Examine seal',fire:'Rest'})[o.kind]||'Inspect'
  }
  gesture(tool,target,ttl,special=false){
    const s=this.s,x=(target?.x??s.x)-s.x,y=(target?.y??s.y)-s.y
    const d=Math.hypot(x,y)
    // Gesture timing and projectile flight are independent.
    const prev=this.swing
    const combo=!special&&prev?.tool===tool&&!prev.special&&this.time-prev.start<prev.ttl+.42?(prev.combo+1)%3:0
    const dir=!d?s.dir:Math.abs(y)>Math.abs(x)*1.6?y>0?0:2:x<0?3:1
    this.swing={tool,start:this.time,ttl,dir,combo,special,hitTime:Math.min(.06,ttl*.22),
      dx:d?x/d:this.face[0],dy:d?y/d:this.face[1]}
  }
  harvestBonus(skill){
    const s=this.s
    const training=Math.min(3,Math.floor((skillLevel(s.skill[skill])-1)/5))
    const tool=Math.min(3,stats(s)[skill]||0)
    const kit=skill==='wood'?s.gear.kit_forest:s.gear.kit_badlands
    return training+tool+(kit?1:0)
  }
  gather(o,pet=false){
    const type=o.kind, s=this.s
    if(o.gone||!resources.includes(type)||this.zone.cavern&&!clearGallery(this.zone.cavern,s.x,s.y,o.x,o.y))return
    if(o.story)return
    const base=harvestId(type,s.r),id=harvestStack(s,o)
    const blocked=type==='tree'&&woodBlock(s,id)
    if(blocked)return this.emit('toast',this.itemName(id)+' · '+blocked)
    if(!fitsPack(s,{[id]:1}))return this.emit('toast',packFull)
    if(type==='tree'||type==='ore'){
      if(!strikeNode(this,o))return
      this.gesture(type==='tree'?'axe':'pick',o,.36)
      const side=s.x<o.x?1:-1
      o.shake=this.time+.23
      // Keep the original species through the last swing. The world object
      // becomes a stump immediately and the player may cross a tile seam.
      if(type==='tree')o.chopSide=side
      const tree=type==='tree'?{kind:type,v:o.v,habitat:o.habitat||this.zone.biome,r:s.r,frontier:s.frontier}:null
      const ore=tree?null:{r:s.r,frontier:s.frontier,color:o.native?.color||this.zone.cavern?.style.glass}
      this.fx.push({x:o.x,y:o.y-9,chips:true,tree,ore,side,breaking:o.cuts>=o.hardness,life:.36,ttl:.36})
      s.chops[o.id]=o.cuts
      if(o.cuts<o.hardness){
        this.sound(type==='tree'?'chop':'mine');this.emit('save');return
      }
      delete s.chops[o.id]
      if(o.guildOre)return harvestSeam(this,o,this.harvestBonus('ore'))
      if(tree)this.fx.push({x:o.x,y:o.y,fall:true,tree,v:o.v,side,life:.96,ttl:.96})
      if(type==='tree')this.sound('timber')
    }
    if(!['tree','ore'].includes(type)){
      if(!pet)this.gesture('gather',o,.23)
      this.fx.push({x:o.x,y:o.y-5,nova:12,color:'#adffc8',life:.32,ttl:.32})
    }
    const skill=base==='wood'?'wood':base==='ore'?'ore':'gather'
    const mineral=type==='ore'||type==='tree'
    const amount=mineral||type==='log'?1:1+Math.min(3,Math.floor((skillLevel(s.skill[skill])-1)/5))
    if(mineral)s.drops.harvest++
    this.gain(id,amount)
    recordHarvest(s,id)
    if(type==='shroom'&&s.gear.kit_wetlands&&s.hp<this.max)this.heal(Math.min(2,this.max-s.hp))
    retire(this,o)
    if(type==='tree')o.kind='stump'
    else o.gone=true
    this.pop(o,'+'+amount+' '+this.itemName(id)+' '+(mineral&&s.drops.harvest%4===0?earnMoney(this,type):''));this.xp(8+(mineral?this.harvestBonus(skill):0),skill)
    if(type==='tree'&&cuttingBonus(id))this.train('woodcutting',cuttingBonus(id))
    if(this.starfall&&mineral)this.xp(4,skill)
    fieldAction(this,'harvest',{type,id})
    this.sound(skill==='wood'?'chop':skill==='ore'?'mine':'loot')
    if(!pet)this.strike(o.x,o.y)
    this.emit('save')
  }
  dialog(title,body,buttons,{speaker,shop,scene}={}){this.emit('dialog',{title,body,buttons,speaker,shop,scene})}
  use(preferred){
    const s=this.s,p=this.p,w=this.w,o=preferred||this.nearby
    if(preferred&&this.zone.cavern&&!clearGallery(this.zone.cavern,s.x,s.y,o.x,o.y))return
    if(preferred&&(o.gone||!this.zone.objects.includes(o)||distance(s,o)>(o.doorway?45:(solid[o.kind]||6)+29)||o.doorway&&s.y<o.y-10))return
    if(!o&&!nearestLine(this)&&mates.companionPrompt(this))return mates.meetCompanion(this)
    if(!o&&sea.afloat(this))return sea.skiffMenu(this,()=>fish(this))
    if(!preferred&&(!o||this.ground==='water'&&resources.includes(o.kind))&&fishPrompt(this))return fish(this)
    if(o?.bed)return inspectBed(this,o)
    if(o?.camp&&o.kind!=='fire')return useCamp(this,o)
    if(o?.caravan){this.trader=o;return this.emit('panel','trade')}
    if(!o){this.emit('toast','Move closer to an object');return}
    const k=o.kind
    if(o.grave)return recoverPurse(this)
    if(o.clue)return caseAction(this,o)
    if(o.tunnel)return takePassage(this,o)
    if(o.siteObject)return useSiteObject(this,o)
    if(o.trail)return useLandmark(this,o)
    if(o.echo)return readEcho(this,o)
    if(o.saga||o.cacheId)return readChapter(this,o)
    if(!onFrontier(s)&&k==='shrine'&&['cave','dungeon'].includes(s.inside))return this.emit('panel','journal')
    if(k==='pickup')return o.item==='escapeScroll'?takeScroll(this,o):takeLoot(this,o)
    if(o.story||o.relief)return siteAction(this,o)
    if(onFrontier(s)&&o.role){
      if(o.role==='archive')return this.emit('panel','survey')
      const guard=o.role==='guard'
      return localVoice(this,o,guard?w.tip:p.boss?w.victory:w.angel)
    }
    if(o.role||o.station)return operate(this,o)
    if(o.doorway){
      s.threshold={x:o.x,y:o.y+21,r:s.r,i:s.i,j:s.j}
      this.sound('door')
      this.jump(s.i,s.j,0,50,'room-'+k)
      return
    }
    if(this.zone.shop&&o.exit){this.leaveRoom();return}
    if(o.exhibit){
      const book={
        bakery:['The recipe for moon buns has one instruction circled three times. Wait for the second rise.','A tiny loaf sits on a blue saucer. Its label reads “For the postwoman.”'],
        forge:['Someone has been hammering a star into a compass needle. The tip follows you around the room.','A row of blunt practice swords. One has a yellow thread knotted around its grip.'],
        library:['Behind an atlas of lost towns you find a pencilled note. “We remember Lowbell.”','Each book on the shelf bears a different return address and the same brass seal.'],
        chapel:['Every flame bends a little towards the bells.','Thirty-one tiny houses rest on the altar. There is a light in each window.'],
        inn:['A guest book. Two signatures jump out. Nell, and below it, a cat’s paw print.','A hearthstone gives two soft knocks as the fire warms it.'],
        guild:['A posting asks for pilots to chart the valleys beyond the last village.','Three blunt blades hang beside the first courier’s scarf.'],
        house:['Someone has been mending a long yellow scarf.','An old kettle whistles a little flat. You stop to listen.'],
        tower:['In the margin of the chart a second route has been drawn in gold.','The little clockwork planets go round and round, driven by a single bell.']
      }
      if(onFrontier(s)){book.library[0]=w.subtitle;book.inn[0]=w.tip}
      this.dialog(titles[o.exhibit],book[o.exhibit][o.v],undefined,{scene:{kind:o.exhibit,label:'Inside '+this.w.name,phase:'Exhibit'}});return
    }
    if(o.slayerMaster){this.skillGuide='slayer';this.skillActivity={};return this.emit('panel','skills')}
    if(o.service||landmarks.includes(k)){service(this,o.service||k);return}
    if(o.encounter){
      discover(this,o.memorial?this.zone.objects.find(v=>v.encounter&&!v.memorial):o)
      return
    }
    if(o.waystone){
      if(!s.waystones[this.zone.key]){
        s.waystones[this.zone.key]=publicStone(s,s)||{i:s.i,j:s.j,r:s.r,x:o.x,y:o.y+14,name:areaName(this.zone)}
        this.xp(28);this.sound('warp')
        this.emit('toast','Waystone lit  ·  Travel here from the map')
        this.fx.push({x:o.x,y:o.y-9,nova:55,color:'#bfefff',life:.65,ttl:.65})
        this.emit('save')
      }else this.emit('panel','map')
      return
    }
    if(o.deeper||o.vault){
      const foes=this.zone.objects.filter(e=>!e.gone&&hostileTypes.has(e.kind))
      if(foes.length)return this.emit('toast',foes.length+' enemies guard the seal')
    }
    if(o.expedition){
      this.dialog('The buried roads','Five floors lie below. Defeat every monster on a floor to open the next one. A sentinel watches over a cache at the bottom.',[
        ['Descend',()=>this.jump(s.i,s.j,0,85,'deep1')],['Stay here',()=>{}]
      ],{scene:{kind:'dungeon',label:'Expedition',phase:'Five floors'}})
    }else if(o.deeper)this.jump(s.i,s.j,0,85,'deep'+(this.zone.depth+1))
    else if(resources.includes(k))this.gather(o)
    else if(k==='chest'){
      if(o.v)return this.emit('toast','This chest is empty')
      const scanner=s.upgrades.scanner,local=earnMoney(this,o.vault?'vault':'chest')
      fieldAction(this,'chest',o)
      o.v=1;this.mark(o);this.gain('coin',7+3*scanner);this.gain('potion',1);this.gain('crystal',1+scanner)
      this.sound('level');this.xp(12)
      let msg=(7+3*scanner)+' crowns  ·  1 tonic  ·  '+(1+scanner)+' aether\n'+local+'\n'+dropGear(s,'chest')
      const treasure={scanner,local,gear:[s.armory.owned[0].id],vault:o.vault}
      if(o.vault){
        this.gain('coin',60);treasure.rare=findRare(this,'vault');this.xp(135,'combat')
        msg+='\nVault cleared  ·  60 bonus crowns\n'+dropGear(s,'guardian')
        treasure.gear.push(s.armory.owned[0].id)
        this.p.vaults=(this.p.vaults||0)+1
      }
      if(!onFrontier(s)&&o.relic!=null&&!s.relics.includes(o.relic)){
        s.relics.push(o.relic)
        treasure.relic=relics[o.relic]
        msg+='\n\n'+relics[o.relic].name+'\n'+relics[o.relic].description
      }
      this.emit('dialog',{title:'Treasure found',body:msg,treasure})
    }else if(k==='fire'){
      if(!s.revival)this.s.respawn={i:s.i,j:s.j,r:s.r,x:o.x,y:o.y+6,inside:s.inside}
      s.hp=this.max;s.minutes+=120-15*masterySteps(s.skill.fire);this.hurt=3;adv.rest(this)
      this.emit('toast',s.revival?'Rested · Respawn unchanged':'Rested  ·  Camp checkpoint saved');this.sound('heal')
      if(s.fishing.held.some(n=>n>0))this.dialog('By the fire',s.revival?'Rested. Respawn at '+s.revival.name:'You feel rested. Your checkpoint is set.',[['Cook a meal',()=>cook(this)],['Continue',()=>{}]],{scene:{kind:'camp',label:'Campfire',phase:'Rested'}})
    }else if(k==='letter'){
      this.mark(o);o.gone=true;p.letter=true;this.xp(15);this.sound('level')
      advanceSurveyPin(this)
      stageChapter(this)
      const task=chapter(this)?.entry.task
      this.dialog(w.letter.title,w.letter.body+'\n\n— '+w.letter.from+(task?'\n\nStory · '+task:''))
    }else if(k==='ship')return this.emit('panel','departure')
    else if(k==='sign')this.emit('panel','map')
    else if(o.merchant||k==='market'){this.trader=o;this.emit('panel','trade')}
    else if(k==='angel')localVoice(this,o,w.angel)
    else if(o.smith)this.emit('panel','craft')
    else if(o.employee!==undefined)manageEmployee(this,o.employee)
    else if(o.resident)talk(this,o)
    else if(k==='villager'&&this.zone.type==='village'&&!onFrontier(s))contract(this)
    else if(k==='tower')this.dialog(w.town+' archive',onFrontier(s)?w.subtitle:intro,undefined,{scene:{kind:'library',label:'Town archive'}})
    else if(k==='house'||k==='villager')localVoice(this,o,w.villager)
    else if(o.exit&&this.zone.depth>1)this.jump(s.i,s.j,0,-43,'deep'+(this.zone.depth-1))
    else if(o.exit)this.jump(s.i,s.j,0,-12)
    else if(k==='cave'||k==='dungeon')this.jump(s.i,s.j,0,85,k)
    else if(k==='shrine'){
      if(!p.letter)this.dialog('A letter-shaped lock','Find the survey log in '+w.village+' to awaken the seal.')
      else if(p[s.inside])this.dialog('An open seal',p.boss?'The guardian is free.':p.dungeon?'The guardian stirs in the vault.':'The second seal waits in the dungeon.')
      else if(s.inside==='dungeon'&&!p.cave)this.dialog('A silent seal','Find the shrine in the cave first.')
      else this.puzzle()
    }
    this.emit('save')
  }
  board(){
    const s=this.s
    if(!ready(s))return this.emit('panel','departure')
    if(s.inside)return this.emit('toast','Board from outside')
    if(!besideShip(this)){
      if(!s.upgrades.core)return this.emit('toast','Board beside your ship')
      if(this.zone.objects.some(o=>isThreat(o)&&distance(s,o)<90))
        return this.emit('toast','Leave combat before boarding')
    }
    s.berth={i:s.i,j:s.j,r:s.r,x:s.x,y:s.y,inside:''}
    this.sound('door')
    this.jump(s.i,s.j,0,25,'cabin')
  }
  leaveRoom(){
    const s=this.s,p=s.threshold
    this.sound('door')
    if(this.zone.moon)return this.jump(s.i,s.j,189,63)
    if(this.zone.cabin){
      const b=s.berth
      return b?.r===s.r&&b.i===s.i&&b.j===s.j?this.jump(b.i,b.j,b.x,b.y):this.jump(0,0,0,-42)
    }
    if(this.zone.shop&&p&&s.i===p.i&&s.j===p.j&&s.r===p.r)this.jump(s.i,s.j,p.x,p.y)
    else this.jump(s.i,s.j,0,-12)
  }
  puzzle(hint=false){
    const type=this.s.inside, q=this.w[type]
    this.dialog(type==='cave'?'The first seal':'The second seal',q.prompt+(hint?'\n\n'+q.hint:''),q.options.map((name,i)=>[name,()=>{
      if(i!==q.answer){this.sound('hurt');this.puzzle(true);return}
      this.p[type]=true;this.xp(25);this.sound('level')
      advanceSurveyPin(this)
      const boss=this.zone.objects.find(o=>o.boss)?.profile||trophies[this.s.r]
      this.dialog('Seal released',type==='cave'?'The light travels to the dungeon. Leave through the southern arch.':'The guardian is awake. Defeat it to recover the '+this.w.sigil+'.\n\n'+boss.attack+'  ·  '+boss.cue)
      this.emit('save')
    }]),{scene:{kind:type,label:this.w.name,phase:hint?'Try again':'Seal puzzle'}})
  }

  recordCatch(id,size){fieldAction(this,'catch',{id,size})}
  craft(id,choice){
    const s=this.s, recipe=recipes.find(a=>a.id===id)
    if(!recipe)return
    const camp=id==='fire'?{litAt:s.minutes}:null
    const issue=this.blocked(recipe,camp,choice)
    if(issue)return this.emit('toast',issue)
    if(recipe.fee&&!spend(s,{[recipe.mint]:recipe.fee}))return
    const plan=recipeFor(s,recipe)
    for(const [k,n] of Object.entries(costPlan(s,plan.cost,choice)))this.gain(k,-n)
    if(id==='fire'){
      s.camps[this.zone.key]=camp
      this.zone.objects=this.zone.objects.filter(o=>!o.placed)
      this.zone.objects.push({...camp,kind:'fire',placed:true,id:this.zone.key+'@camp'})
      if(!s.revival)s.respawn={i:s.i,j:s.j,r:s.r,x:camp.x,y:camp.y+(s.inside||!s.continent?3:6),inside:s.inside}
      s.hp=this.max
      updateNight(this,0)
    }else if(recipe.output)this.gain(recipe.output,plan.quantity||1)
    else s.gear[id]=(s.gear[id]||0)+1
    const brewing=recipe.output==='potion'||recipe.output==='manaPotion'
    if(id!=='fire')this.train(brewing?'alchemy':id==='warp'?'engineering':id==='bow'?'fletching':'smithing',15)
    this.xp(15,id==='fire'?'fire':'craft');this.sound('mine')
    this.emit('toast',id==='fire'?'Camp lit  ·  Checkpoint saved':id==='blade'?weapons[s.gear.blade]+' equipped':plan.title+'  ·  Complete')
    this.emit('save')
  }
  blocked(recipe,camp,choice){
    const s=this.s
    const {id,output,planet,mint,fee,craft,cost:bill,quantity=1}=recipeFor(s,recipe)
    if(id==='fire'&&(this.zone.shop||this.zone.cabin))return 'Make camp outdoors'
    if(id==='fire'&&terrainBlock(this.zone,s.x,s.y-3)==='cliff')return 'Find level ground for a fire'
    if(id==='fire'&&this.zone.continent&&!s.inside&&
       (['water','wood'].includes(this.ground)||['water','wood'].includes(landscape(this.zone,s.x,s.y-3))))return 'Find dry land for a fire'
    if(id==='warp'&&driveLock(s))return driveLock(s)
    if(id==='warp'&&!s.progress[0].boss)return 'Requires the Seed Sigil'
    if(id==='blade'&&s.gear.blade>=3)return 'Fully upgraded'
    if(s.gear[id]&&id!=='blade')return 'Equipped'
    if(planet!=null&&province(s)!==planet)return 'Visit '+cargo[Object.keys(bill)[0]].origin
    if(fee&&funds(s,mint)<fee)return 'Need '+fee+' '+currencyLabel(mint)
    if(craft&&skillLevel(s.skill.craft)<craft)return 'Requires Crafting Lv. '+craft
    const cost=costPlan(s,bill,choice)
    if(Object.entries(cost).some(([k,n])=>n>(s.bag[k]||0)))return 'Missing materials'
    if(output&&!fitsPack(s,{[output]:quantity},cost))return packFull
    if(id==='fire'){
      const point=quickFire(this)
      if(!point)return 'Find clear ground beside the path'
      if(camp)Object.assign(camp,point)
    }
    return ''
  }
  drinkMana(){
    const s=this.s,max=maxMana(s),gain=manaPotionGain(s,max)
    if(s.hp<=0)return false
    if(gain<=0){this.emit('toast','Mana is full');return false}
    if(!s.bag.manaPotion){this.emit('toast','No mana potions · Brew in Craft → Camp');return false}
    this.gain('manaPotion',-1)
    s.adventure.mana=Math.min(max,s.adventure.mana+gain)
    this.pop(s,'+'+gain+' MP','#92dcff')
    this.sound('heal')
    this.emit('save')
    return true
  }
  hot(slot,activate=false,mushroom){
    const s=this.s
    if(slot<=2){s.slot=slot;capMana(s);if(activate)this.attack();return}
    if(slot===5){this.craft('fire');return}
    if(slot===6){
      if(!hasRangedWeapon(s))return this.emit('panel','craft')
      drawStyle(s,'bow');return
    }
    const id=slot===3?'potion':raw[mushroom]?.base==='shroom'?mushroom:Object.keys(costPlan(s,{shroom:1}))[0]
    if(s.hp>=this.max&&(slot===3||!s.adventure.hunger))return this.emit('toast','Health is full')
    if(!s.bag[id])return this.emit('toast','No '+this.itemName(id)+' left')
    if(slot===4)adv.nourish(this,20)
    if(id==='potion')this.train('medicine',8)
    this.gain(id,-1);this.heal(Math.min(this.max-s.hp,id==='potion'?36:14));this.emit('save')
  }
  attack(preferred){attack(this,preferred)}
  special(){attack(this,null,true)}
  cast(spell=true){attack(this,null,false,spell)}
  damageFor(tool,art,gathering=false){
    const strength=tool==='staff'&&wieldingWand(this.s)?wandPower:1
    return Math.max(1,Math.round(this.damage(tool,tool==='bow',gathering)*art.power*strength))
  }
  damage(style,bow=false,gathering=this.s.slot===1||this.s.slot===2){
    // A shortcut can cast another style without drawing its weapon. In
    // that case retain worn armor and tools, but no weapon's affixes.
    const s=this.s,tool=bow?'bow':style
    const active=!gathering&&drawnStyle(s)===tool
    const b=stats(s,active?tool:''),level=rank(s,weaponSkills[tool])
    // Lifetime courier XP never substitutes for weapon practice. Even a
    // fully upgraded workshop has a limited effect on a beginner's attacks.
    const runes=Math.min(s.workshop.rune,4+masterySteps(s.professions.enchanting))
    const general=(this.blessing?.attack||0)+runes+2*masterySteps(s.skill.combat)+(attuned(s)?5:0)
    const kit={bow:'rainforest',gun:'obsidian',staff:'elfwood',sword:'highlands'}[tool]
    const boost=(active?combatPerks(s).power:0)+Math.min(general+(!gathering&&s.gear['kit_'+kit]?(tool==='staff'?5:4):0),3+Math.floor(level/3))
    const power=tool==='bow'?11+b.bow:tool==='gun'?6+Math.ceil(b.gun*.65):
      tool==='staff'?15+b.magic:11+Math.min(s.gear.blade*7,7+level*2)+b.attack
    const practice=(level-1)*(tool==='staff'?2:tool==='gun'?.9:1.6)
    const set=active&&matchedSet(s,tool)
    return Math.round((power+practice+boost)*(gathering?.55:set?1.1:1))
  }
  changeStyle(){
    const s=this.s,next=weaponStyles[(weaponStyles.indexOf(weaponStyle(s))+1)%weaponStyles.length]
    return this.selectStyle(next==='bow'&&!hasRangedWeapon(s)?'sword':next)
  }
  selectStyle(tool){
    const s=this.s
    if(!weaponStyles.includes(tool)||tool==='bow'&&!hasRangedWeapon(s))return false
    drawStyle(s,tool)
    const art=selected(s),hand=equippedWeapon(s)
    this.emit('toast',(hand?hand.name+' · ':'')+art.name+' · '+art.cost+(tool==='staff'?' mana':' stamina'))
    this.sound('ui');this.emit('save')
    return true
  }
  startMotion(id,ttl){
    this.motion={id,ttl,start:this.time,x:this.s.x,y:this.s.y,dx:this.face[0],dy:this.face[1]}
  }
  mobility(){
    if(this.blinkCD>0||this.dash||this.fallen||this.victory)return
    const id=this.s.fighting.skill
    if(id==='teleport')return this.blink()
    const leap=id==='jump'
    if(!adv.spend(this,'dodge',false,{cost:leap?24:20}))return
    this.dash=(leap?.34:.24)/Math.sqrt(this.gravity)
    this.startMotion(id,this.dash)
    this.hurt=Math.max(this.hurt,this.dash,leap?.34:.55)
    this.blinkCD=leap?4:2.5
    this.dashCD=Math.max(this.dashCD,1.1)
    this.sound(leap?'bow':'swipe')
  }
  landJump(){
    const {s}=this
    this.fx.push({x:s.x,y:s.y-2,nova:44,color:'#aef5ff',life:.32,ttl:.32})
    for(const foe of this.zone.objects){
      if(!foe.gone&&!foe.boss&&hostileTypes.has(foe.kind)&&distance(foe,s)<44)
        foe.stunned=Math.max(.7,foe.stunned||0)
    }
    this.sound('mine')
  }
  blink(){
    if(this.blinkCD>0)return
    const s=this.s,[dx,dy]=this.face,z=this.zone
    for(let i=72+s.upgrades.engine*12;i>12;i-=3){
      const x=s.x+dx*i,y=s.y+dy*i
      if(!walkable(x,y,z.seed,z.inside,z)||occupiedBase(z,x,y))continue
      for(const point of [s,{x,y}])this.fx.push({x:point.x,y:point.y-8,nova:24,color:'#c287ff',life:.38,ttl:.38})
      this.startMotion('teleport',.32)
      s.x=x;s.y=y;this.hurt=.5;this.blinkCD=s.progress[2].boss?2:4;this.sound('warp');return
    }
    this.emit('toast','No safe landing ahead')
  }
  hit(enemy,damage,style,element,burn=false,special=false){
    if(enemy.gone)return
    adv.engage(this)
    if(!allowStrike(this,enemy,style,element,special))return
    const s=this.s
    if(enemy.boss&&!this.p.dungeon)return this.emit('toast',vaultHint(this))
    if(special)courtEvent(this,'special')
    if(style==='bow'||style==='gun')courtEvent(this,style)
    if(s.progress[1].boss){
      damage+=3
      this.fx.push({x:enemy.x,y:enemy.y-8,nova:13,color:'#ff8245',ttl:.3,life:.3})
    }
    const tools=s.workshop
    if(tools.focus){damage+=4;tools.focus--}
    if((style==='gun'||style==='bow')&&tools.quiver){
      if(!s.arrows)s.arrows=10
      damage+=5
      if(--s.arrows<=0)tools.quiver--
    }
    damage+=spiritStrike(this,enemy)
    damage=braceDamage(enemy,adv.outgoing(this,enemy,damage,style,element),style)
    const before=enemy.hp
    damage=applyDamage(this,enemy,damage);enemy.hit=.16;enemy.alert=this.time+3.4
    // Reward fighting dangerous targets without counting overkill or passive burns.
    const leech=drawnStyle(s)===style?combatPerks(s).leech:0
    if(leech&&damage>0)s.hp=Math.min(this.max,s.hp+Math.floor(Math.min(before,damage)*leech/100))
    const challenge=enemy.boss||enemy.profile||enemy.native?.lair||enemy.native?.veteran
    const accounted=Math.max(0,Math.min(before,damage))
    const extra=enemy.elite?Math.floor(accounted/4):challenge?Math.floor(accounted/5):enemy.native&&enemy.max>=100?Math.floor(accounted/12):0
    this.train(weaponSkills[style],2+extra)
    this.pop(enemy,'−'+damage,'#fffada',true)
    if(enemy.hp>0){
      if(burn)enemy.burn={remaining:4,next:enemy.burn?.next??1,power:burn==='infernal'?Math.min(50,(enemy.burn?.power||0)+10):5}
    }else this.defeat(enemy)
    return Math.min(damage,before)
  }
  defeat(enemy,assisting=false){
    if(enemy.gone)return
    if(enemy.guarded>=enemy.max/2)return guardDefeat(this,enemy)
    if(enemy.kind==='cow')return harvestCow(this,enemy)
    siteKill(this,enemy)
    if(enemy.wildDanger||enemy.ambush!=null)expeditionKill(this,enemy)
    if(enemy.retinue){
      enemy.gone=true
      this.fx.push({x:enemy.x,y:enemy.y,nova:22,color:enemy.native.color,life:.42,ttl:.42})
      return
    }
    if(enemy.profile)releaseGuard(this,enemy)
    const s=this.s
    if(enemy.raid)raidKill(this,enemy)
    else if(enemy.incident)eventKill(this,enemy)
    const lair=enemy.native?.lair
    const major=lair||enemy.profile
    const training=enemy.elite?Math.max(3,Math.min(15,Math.ceil(enemy.max/120))):enemy.native?.veteran?Math.max(2,Math.min(10,Math.floor(enemy.max/200))):enemy.raider?.rank||1
    this.train('hunting',major?180:enemy.crawler?25:10*training)
    fieldAction(this,'defeat',enemy)
    if(!enemy.raid&&!enemy.incident&&!enemy.nightborn&&!assisting)retire(this,enemy)
    if(this.starfall&&!enemy.boss&&!major)this.xp(10,'combat')
    enemy.gone=true;s.kills++
    if(!assisting&&(major||enemy.boss))mates.rareCompanion(this)
    if(s.inside==='cave'||runOf(s))courtEvent(this,'hunt')
    const ttl=enemy.kind==='guardian'?.82:.55
    this.fx.push({profile:enemy.profile,native:enemy.native,defeat:enemy.crawler?'crawler':enemy.kind,x:enemy.x,y:enemy.y,v:enemy.v,dir:enemy.facing||0,life:ttl,ttl})
    this.sound('defeat')
    if(enemy.warning)enemy.warning.life=0
    if(s.progress[0].boss&&s.hp<this.max)this.heal(Math.min(4,this.max-s.hp))
    this.xp(major?Math.round(enemy.max/10):enemy.boss?100:enemy.crawler?65:18*training,'combat')
    this.gain('coin',major?Math.floor(enemy.max/25):enemy.boss?35:2);this.sound('loot')
    const gain=enemy.boss||major?earnMoney(this,'guardian'):s.kills%4===0?earnMoney(this,'monster'):''
    if(gain)this.pop({...enemy,y:enemy.y-14},gain,'#aaf4dc')
    const groundLoot=(item,count)=>placeLoot(this,item,count,enemy)
    if(enemy.native?.shore)groundLoot(enemy.native.drop,1)
    plunderRaider(this,enemy,groundLoot)
    const rare=findRare(this,enemy.boss||enemy.profile?'guardian':enemy.nightborn?'night':'',groundLoot)
    if(rare)this.pop({...enemy,y:enemy.y-28},rare,'#fff291')
    const drop=dropGear(s,enemy.boss||major?'guardian':'monster',groundLoot)
    const heirloom=rollHeirloom(enemy)
    if(heirloom){
      groundLoot('gear:'+heirloom.id,1)
      this.pop({...enemy,y:enemy.y-42},heirloom.name,heirloom.color)
      this.emit('toast',heirloom.rarity+' drop · '+heirloom.name)
      this.sound('level')
    }
    const legendary=enemy.crawler&&crawlerLoot(s,Math.random,groundLoot)
    if(enemy.throne!=null){
      throneKill(this,enemy)
    }else if(lair){
      if(this.isPinnedHere()&&!s.pin.dispatch)s.pin=null
      groundLoot('crystal',5)
      this.sound('level')
      this.victory={time:.84,title:enemy.native.name+' defeated',body:(enemy.worldBoss?'World boss defeated':'Lair cleared')+' · '+Math.floor(enemy.max/25)+' crowns · 5 aether · '+Math.round(enemy.max/10)+' Combat XP\n\n'+gain+' · '+drop}
      this.emit('freeze')
    }else if(enemy.boss&&!this.p.boss){
      this.p.boss=true;groundLoot('crystal',3);s.hp=this.max
      advanceSurveyPin(this)
      this.sound('level')
      const trophy=trophies[s.r]
      this.victory={time:.84,title:this.w.sigil,body:(guardianFall(this)||this.w.victory)+'\n\n'+(onFrontier(s)?'3 aether on the ground':trophy.name+' acquired  ·  '+trophy.power)+'\n\n'+drop}
      this.emit('freeze')
    }else if(enemy.guardPost&&enemy.profile){
      this.victory={time:.82,title:enemy.profile.name+' defeated',body:'Loot on the ground · '+drop+'\n\n'+storyAftermath(this.zone.depth)}
      this.emit('freeze')
    }else if(enemy.boss||enemy.champion){
      this.victory={time:.82,title:enemy.profile.name+' defeated',body:'Loot on the ground · '+drop+'\n\nClear every enemy to earn a Scroll of Escape.'}
      this.emit('freeze')
    }else if(enemy.profile){
      this.emit('toast',enemy.profile.name+'  ·  +'+Math.floor(enemy.max/25)+' crowns  ·  +'+Math.round(enemy.max/10)+' XP')
    }else if(s.kills%7===0){groundLoot('potion',1);this.emit('toast','2 crowns · Tonic on the ground')}
    else if(drop)this.emit('toast','Dropped · '+drop)
    if(finishDelve(this)&&this.victory){
      this.victory.body=this.victory.body.replace('Clear every enemy to earn a Scroll of Escape.','')+'\n\n100% cleared · Scroll of Escape dropped. Pick it up, then open Dungeons.'
    }
    if(enemy.nightborn)nightDemonLoot(this,enemy,groundLoot)
    this.emit('save')
    if(legendary){
      this.sound('level')
      this.fx.push({x:enemy.x,y:enemy.y-8,nova:64,color:'#ff8838',life:.8,ttl:.8})
      this.dialog('Legendary · '+legendary.name,'The crawler falls apart. A coal keeps burning inside its weapon.\n\n'+
        'Hits burn for 5 damage each second for 4 seconds. Equip at level 8.\n\nPick it up beside the crawler.')
    }
  }
  dodge(){
    if(this.dashCD>0||this.fallen||this.victory)return
    if(!adv.spend(this,'dodge'))return
    // Snapshot the danger at takeoff. Getting clear of the shape before it
    // lands still earns the counter. Rolling beside it earns nothing.
    for(const enemy of this.zone.objects){
      const wave=enemy.warning
      if(enemy.gone||!enemy.profile||!wave||wave.life<=0||wave.life>rollWindow)continue
      if(threatened(wave.zones,this.s))wave.rollAt=this.counterReadyAt=this.time
    }
    this.dash=dodgeTime(this.gravity);this.dashCD=1.1;this.hurt=Math.max(.35,this.dash,this.hurt);this.sound('bow')
    this.startMotion('roll',this.dash)
  }
  showBarrier(kind){
    this.barrier=kind
    this.blockedUntil=this.time+1.4
  }
  move(x,y,sweep=false){
    const s=this.s,z=this.zone
    if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>W||Math.abs(y)>H)return
    if(z.continent&&!z.inside&&!insidePlanet(s.seed,s.r,s.frontier,s.i*W+x,s.j*H+y)){
      const tutorial=isGullwake(s.seed,s.r,s.frontier,s.i+Math.floor(x/W+.5),s.j+Math.floor(y/H+.5))
      return this.showBarrier(tutorial?'gullwake':'edge')
    }
    const flying=mates.flying(this)
    if(z.continent&&!z.inside&&!flying){
      // Check even the narrow ends of a ledge when dodging at low FPS.
      // Sample the owning zone so a paved road stays open across seams.
      const n=Math.max(1,Math.ceil(Math.max(Math.abs(x-s.x),Math.abs(y-s.y))))
      for(let k=1;k<=n;k++){
        const u=k===n?x:s.x+(x-s.x)*k/n,v=k===n?y:s.y+(y-s.y)*k/n
        const i=Math.floor((u+W/2)/W),j=Math.floor((v+H/2)/H)
        const cell=i||j?this.at(s.i+i,s.j+j):z
        const block=terrainBlock(cell,u-W*i,v-H*j)
        if(block&&!sea.canSail(this,block,cell))return this.showBarrier(block)
      }
    }
    if(!z.inside&&(x>=W/2||x< -W/2||y>=H/2||y< -H/2)){
      const dx=x>=W/2?1:x< -W/2?-1:0,dy=y>=H/2?1:y< -H/2?-1:0
      if(!s.continent){this.jump(s.i+dx,s.j+dy,x-W*dx,y-H*dy);return}
      const next=this.at(s.i+dx,s.j+dy),fx=this.fx,hurt=this.hurt,wet=this.wet
      if(!flying&&sweep&&hitsBase(z,s.x,s.y,x,y,true))return
      if(!flying&&hitsBase(next,s.x-W*dx,s.y-H*dy,x-W*dx,y-H*dy,sweep))return
      // Continuous travel should not reset a chase or grant invulnerability.
      this.living?.flush?.(this)
      // Night hunters belong to this encounter. Public enemies instead
      // keep their permanent spawn and are projected into the new frame.
      const safe=next.estateName||wards.includes(next.type)||next.type==='harbor'
      for(const e of z.objects.filter(o=>o.nightborn&&!o.gone&&distance(o,s)<240)){
        z.objects.splice(z.objects.indexOf(e),1)
        e.x-=W*dx;e.y-=H*dy
        e.homeX-=W*dx;e.homeY-=H*dy
        e.pursuit=true
        next.objects.push(e)
      }
      this.jump(s.i+dx,s.j+dy,x-W*dx,y-H*dy)
      advancePursuit(this,true)
      this.wet=wet;this.hurt=hurt
      this.fx=fx.filter(o=>!o.zones&&!o.guardShot&&(!safe||!o.bolt))
      for(const o of this.fx){
        o.x-=dx*W;o.y-=dy*H
        if(o.fromX!=null){o.fromX-=dx*W;o.fromY-=dy*H}
        if(o.shot){o.ox-=dx*W;o.oy-=dy*H}
      }
      return
    }
    if(sweep&&z.cavern&&!clearGallery(z.cavern,s.x,s.y,x,y))return
    if((!z.continent||z.inside)&&!walkable(Math.floor(x),Math.floor(y),z.seed,z.inside,z))return
    if(!flying&&hitsBase(z,s.x,s.y,x,y,sweep))return
    s.x=x;s.y=y
  }
  tick(dt,x=0,y=0,attack=false){
    const s=this.s,z=this.zone
    this.time+=dt;s.minutes+=dt*2
    const run=runOf(s)
    if(run&&!run.done&&!this.fallen&&!this.victory)run.ms+=Math.round(dt*1000)
    refreshHunt(this,dt)
    const landing=this.dash>0&&this.dash<=dt&&this.motion?.id==='jump'
    for(const k of ['cd','hurt','dash','dashCD','blinkCD','specialCD'])this[k]=Math.max(0,this[k]-dt)
    if(landing&&!this.fallen)this.landJump()
    if(!this.fallen&&!this.victory)advanceBurns(this,dt)
    if(!this.fallen&&!this.victory)advanceShots(this,dt)
    this.fx=this.fx.filter(o=>(o.life-=dt)>0)
    if(this.victory){
      this.victory.time-=dt
      if(this.victory.time<=0){
        const {title,body}=this.victory
        this.victory=null;this.dialog(title,body)
      }
      return
    }
    if(this.fallen){
      this.fallen-=dt
      if(this.fallen<=0){
        this.fallen=0
        s.hp=this.max;adv.rest(this)
        this.revive()
        this.hurt=4
        if(s.skullUntil)enterWatch(this,true)
        const purse=s.keepsakes.purse
        this.dialog(s.revival?'Back at '+s.revival.name:'Back by the fire',purse?'Equipment protected. Recover '+purse.coin+' crowns at your grave outside '+purse.place+'. Open J → Quests → Lost purse for directions or pay a recovery fee at a bank.':'Moth’s bell calls you back to safety. Your belongings are intact. Try a stronger weapon, or dodge with Shift.')
        this.emit('save')
      }
      return
    }
    tickWorld(this)
    workTick(s,dt)
    tickTrail(this)
    fishingTick(this,dt)
    mates.tickCompanions(this,dt)
    if(adv.tickAdventure(this,dt))return
    const length=Math.hypot(x,y)
    this.walking=length>0||this.dash>0
    if(length>0){
      this.face=[x/length,y/length]
      s.dir=Math.abs(x)>Math.abs(y)?(x>0?1:3):(y>0?0:2)
    }
    if(this.walking){
      const beforeX=s.x,beforeY=s.y
      const step=dt*travelPace(this,sea.afloat(this))*mates.rideSpeed(this)*adv.pace(this)*(this.blessing?.speed||1)*(this.dash>0?225:walkingSpeed(this.gravity)*(s.gear.boots?95/77:1)*(sea.afloat(this)?1.88:this.ground==='water'?.72:1))
      this.move(s.x+this.face[0]*step,s.y,true)
      this.move(s.x,s.y+this.face[1]*step,true)
      if(z!==this.zone)return
      const traveled=Math.hypot(s.x-beforeX,s.y-beforeY)
      this.walking=traveled>0
      if(this.walking){
        this.lastStep=this.time
        this.running=traveled>dt*88
      }
      this.stride+=traveled;s.steps+=traveled
      const mounted=s.companions.riding&&!s.inside
      if(!mounted&&traveled&&!this.dash)trainTravel(this,traveled,sea.afloat(this))
      const stride=mounted?24:16
      if(mates.flying(this)){
        // No hoofprints or splashes when the drake crosses a roof or river.
        this.stride=0
        this.wet=0
      }else if(this.stride>=stride){
        this.stride-=stride
        this.foot=1-this.foot
        const surface=this.ground,side=this.foot?2:-2
        const x=s.x+this.face[1]*side,y=s.y-this.face[0]*side-1
        // Keep the material for movement and gathering. Rain only changes
        // the sound and footprint where a boot touches a painted puddle.
        const water=surface==='water'?waterKind(z,s.x,s.y)||'lake':
          surface!=='wood'&&puddleAt(z,x,y,this)?'puddle':''
        if(surface==='water')this.wet=5
        else if(water==='puddle')this.wet=Math.max(3,this.wet-1)
        else this.wet=Math.max(0,this.wet-1)
        this.emit('step',{surface,water,mounted,wet:this.wet,quiet:s.adventure.stealth,foot:this.foot,speed:Math.min(1.6,traveled/(dt*77))})
        const mud=surface==='dirt'&&!water&&(this.wet>0||weather(s)==='rain')
        const ttl=water==='puddle'?.3:surface==='water'?.55:surface==='snow'?8:mud||this.wet||['sand','ash'].includes(surface)?4:.55
        this.fx.push({x,y,surface,water,mud,wet:this.wet,life:ttl,ttl,
          dx:this.face[0],dy:this.face[1],foot:this.foot,mounted})
      }
    }
    advancePursuit(this)
    tickChapter(this,dt)
    updateNight(this,dt)
    tickCamp(this)
    if(attack)this.attack()
    if(this.victory)return
    if(z.cavern&&tickCavern(this)||tickVents(this))return
    tickEcology(this,dt)
    if((s.skullUntil||this.cityWatch)&&tickWatch(this))return
    tickTownDefense(this,dt)
    if(advanceBolts(this,dt)&&this.takeHit(this.lastBolt.damage??8,'bolt'))return
    for(const e of z.objects){
      if(e.gone)continue
      if(e.resident){
        if(!e.guest)roam(this,e,dt)
        else e.facing=s.x<e.x?3:1
        continue
      }
      if(!hostileTypes.has(e.kind))continue
      if(e.stunned>0){e.stunned-=dt;if(!e.boss&&!e.champion){e.hit=e.lift=0;e.state=e.pose="";continue}}
      if(e.boss&&!this.p.dungeon)continue
      e.hit=Math.max(0,(e.hit||0)-dt)
      if(e.observing)continue
      if(e.kind==='cow'){graze(this,e,dt);continue}
      const dist=distance(s,e)
      const guard=e.boss||e.champion
      if(!guard){
        const hit=steer(this,e,dt,dist)
        // Evading a pursuing foe still counts as fighting. A nearby duel
        // between factions does not put a bystander into combat.
        if(!e.rival&&(e.alert>this.time||e.state==='windup'||e.state==='rush'))adv.engage(this)
        const move=e.native||(e.crawler?crawlerAttack:moves[e.kind])
        // Only slimes hurt on contact. All other attacks can be crossed
        // safely during their warning and countered during recovery.
        const damage=hit?move.damage:dist<12?move.contact:0
        if(damage&&(!z.cavern||clearGallery(z.cavern,e.x,e.y,s.x,s.y))&&this.takeHit(damage,e))return
        continue
      }
      if(e.warning||e.charge||dist<=290)adv.engage(this)
      if(tickGuardian(this,e,dt))return
    }
    adv.recoverHealth(this,dt)
  }
  takeHit(base,source){
    if(source?.kind!=='pilot'&&marked(this.s)&&bankRefuge(this.s,this.zone))return false
    // A parry or an invulnerability window still interrupts recovery.
    if(base>0)adv.engage(this)
    if(this.hurt||base>0&&evade(this,source))return false
    const attacker=source==='bolt'?this.lastBolt?.caster:source
    base=adv.incoming(this,eliteDamage(attacker,base),source)
    if(!base)return false
    if(this.s.workshop.ward){base=Math.ceil(base*.5);this.s.workshop.ward--}
    const s=this.s,z=this.zone
    this.hurt=1.05;this.flashUntil=this.time+.45
    const danger=source?.kind==='pilot'?0:s.r*2+Math.floor(z.depth/2)
    const loss=Math.max(1,Math.ceil((base+danger)*this.damageTakenFactor*wardFactor(this,attacker))-(attuned(s)?2:0))
    if(attacker?.elite?.name==='Bloodfang'&&!attacker.gone){
      attacker.hp=Math.min(attacker.max,attacker.hp+Math.ceil(Math.min(s.hp,loss)/4))
    }
    s.hp=Math.max(0,s.hp-loss)
    const bolt=source==='bolt'?this.lastBolt:null
    if(bolt||source?.kind){
      const u=bolt?bolt.dx:s.x-source.x,v=bolt?bolt.dy:s.y-source.y
      const d=Math.hypot(u,v)
      const dx=d?u/d:-this.face[0],dy=d?v/d:-this.face[1]
      this.fx.push({incoming:true,x:s.x-dx*6,y:s.y-11-dy*5,dx,dy,life:.24,ttl:.24,
        color:bolt?.color||source.native?.color||source.profile?.color||'#ff685a'})
    }
    this.pop(s,'−'+loss,'#ffb2b5',true);this.sound('hurt')
    if(!s.hp&&s.progress[3].boss&&s.chimedDay!==Math.floor(s.minutes/1440)){
      s.chimedDay=Math.floor(s.minutes/1440);s.hp=Math.ceil(this.max/2);this.hurt=3
      this.emit('toast','Lowbell Chime  ·  A second chance')
      this.sound('level');this.emit('save')
    }
    if(!s.hp){
      losePurse(this)
      this.fallen=.76;this.walking=false;this.emit('freeze')
      this.fx.push({defeat:'hero',x:s.x,y:s.y,v:s.gear.blade,dir:s.dir,life:.76,ttl:.76})
      this.sound('defeat');return true
    }
    return false
  }
  warp(r){
    const s=this.s
    if(onFrontier(s)||!s.inOrbit||!reachable(s,r)||r===s.r)return false
    delete s.parking
    delete s.berth
    s.enteringOrbit=true
    this.sound('warp');this.jump(0,0,0,-42,'',r);s.hp=this.max
    this.emit('warp');this.emit('save')
    return true
  }

}
