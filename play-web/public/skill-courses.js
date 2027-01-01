// Append new disciplines after the original cape indices. Their materials
// use existing stacks, so older inventories and bank slots stay valid.
export const courses=[
  ['Agility','Advanced','boots','Travel on foot. Use Vault to clear a gap on a trail. Agile couriers run faster and open shortcuts.',
    'Pack trail food',{flower:1,shroom:1},{rations:2},
    'The ridge runner','Travel 2,400 px on foot',2400,'Runner’s boots','Move 8% faster on foot.'],
  ['Thieving','Advanced','coin','Approach a resident outdoors, then pick pockets. At higher levels crack market tills and bank locks.',
    'Fence trinkets',{ore:1},{coin:4},
    'The quiet quarter','Lift 3 purses or crack locks',3,'Silk gloves','Earn 5 more crowns from each theft.'],
  ['Slayer','Combat','skull','Take a contract, hunt the specified enemies and collect your pay. At Slayer 12, lure the Pale Collector into the wild.',
    'Prepare a lure',{wood:1,shroom:1},{bait:2},
    'The last watch','Finish 2 contracts',2,'Warden’s seal','Earn double contract pay.'],
  ['Prayer','Combat','sun','Offer flowers at a shrine or chapel to protect yourself from incoming blows. Stronger rites last longer.',
    'Bless a ward',{flower:2},{ward:1},
    'Keeper of the bells','Make 3 offerings',3,'Dawn beads','Each blessing protects against 3 more hits.'],
  ['Fletching','Artisan','quiver','Cut arrow shafts from timber. String a bow or build a crossbow. Quivers automatically strengthen ranged hits.',
    'Trim a bowstring',{wood:1},{quiver:1},
    'Feathers in flight','Fletch 5 batches',5,'Feather knife','Make one extra quiver per batch.'],
  ['Marksmanship','Combat','gun','Land shots with a gun. Each rank improves gun damage. Rifles and scatterguns require their own training.',
    'Pack cartridges',{ore:1},{quiver:1},
    'True aim','Earn 96 Marksmanship XP',96,'Sight lens','Supply 2 quivers per batch of cartridges.'],
  ['Sailing','Advanced','compass','Sail ocean planets by skiff. Send a fishing boat from any landing or discover islands on longer expeditions.',
    'Chart a sea lane',{wood:1,ore:1},{chart:1},
    'The missing coast','Complete 3 voyages',3,'Tide compass','Voyages take half the time.'],
  ['Necromancy','Combat','moon','Gather soul fragments from monsters. Bind a shade to strike beside you or a specter to slow foes.',
    'Distil essence',{crystal:1},{essence:1},
    'The restless choir','Land 12 shade strikes',12,'Bone lantern','Each shade strike deals 4 more damage.'],
  ['Medicine','Artisan','heart','Treat wounds, drink a tonic when injured or help a friend with Heal pair. Better dressings restore more health.',
    'Bundle medicine',{flower:1,shroom:1},{potion:1},
    'The field clinic','Treat 4 wounds',4,'Healer’s bag','Bandages restore 12 more HP.']
].map(([name,group,art,desc,action,cost,gain,quest,goal,need,tool,effect])=>
  ({id:name.toLowerCase(),name,group,art,desc,action,cost,gain,quest,goal,need,tool,effect}))
export const courseById=Object.fromEntries(courses.map(t=>[t.id,t]))
export const islands=[
  {name:'Glassfin Cay',level:5,seconds:60,cost:{wood:3,bait:1},gain:{crystal:2},xp:110},
  {name:'Lantern Atoll',level:15,seconds:90,cost:{wood:4,bait:2,ore:2},gain:{focus:6,crystal:3},xp:320},
  {name:'The Drowned Orchard',level:35,seconds:120,cost:{wood:6,bait:3,ore:4},gain:{ward:4,crystal:5},xp:800},
  {name:'Blackglass Archipelago',level:65,seconds:150,cost:{wood:8,bait:4,ore:6},gain:{chart:2,crystal:8},xp:1600}
]
export const bows=[
  {level:2,name:'String a Comet bow',cost:{wood:4,ore:2,crystal:1},xp:60},
  {level:5,name:'Build a hand crossbow',cost:{wood:4,ore:3,coin:8},xp:75,tier:0},
  {level:12,name:'Build a crossbow',cost:{wood:6,ore:6,coin:35},xp:180,tier:1},
  {level:30,name:'Build a cranequin',cost:{wood:8,ore:10,crystal:3,coin:98},xp:360,tier:2}
]
const distance=n=>Number.isFinite(n)&&n>=0&&n<200?n:0
const clean=(n,max=1e9)=>Number.isSafeInteger(n)&&n>0?Math.min(n,max):0
export function initCourses(s){
  const old=s.lessons||{},contract=old.contract
  const now=Number.isFinite(s.workMinutes)?s.workMinutes:s.minutes||0
  const deadline=(n,max)=>Number.isFinite(n)&&n>0?Math.min(n,now+max):0
  const progress={},claimed={}
  for(const {id,need} of courses){
    progress[id]=clean(old.progress?.[id],need)
    if(old.claimed?.[id]===true)claimed[id]=true
  }
  s.lessons={progress,claimed,equipped:typeof old.equipped==='string'&&Object.hasOwn(claimed,old.equipped)?old.equipped:'',
    steps:distance(old.steps),wake:distance(old.wake),souls:clean(old.souls,99),
    ward:clean(old.ward,20),shade:clean(old.shade,25),curse:old.curse===true,antidote:clean(old.antidote,6),
    voyage:deadline(old.voyage,300),island:clean(old.island,islands.length),discoveries:clean(old.discoveries,2**islands.length-1),
    catch:clean(old.catch,1000),theft:deadline(old.theft,30),aid:deadline(old.aid,60),
    contract:typeof contract?.kind==='string'&&Object.hasOwn(hunts,contract.kind)?
      {kind:contract.kind,count:clean(contract.count,hunts[contract.kind].need)}:null}
}
export function objective(s,id,n=1){
  const d=s.lessons
  if(d)d.progress[id]=Math.min(courseById[id].need,d.progress[id]+n)
}
export function wearing(s,id){
  return s.lessons?.equipped===id&&s.lessons.claimed[id]===true
}
export const hunts={
  patrol:{name:'Road patrol',level:1,need:3,pay:24,xp:18,detail:'Defeat 3 monsters.',matches:()=>true},
  night:{name:'Night watch',level:3,need:3,pay:65,xp:42,detail:'Defeat 3 night demons beyond the firelight.',matches:e=>e.nightborn||e.crawler},
  elite:{name:'Beyond the border',level:7,need:5,pay:150,xp:96,detail:'Defeat 5 elites, veterans or guardians.',matches:e=>e.elite||e.native?.veteran||e.native?.lair||e.boss||e.champion},
  quarry:{name:'The Pale Collector',level:12,need:1,pay:260,xp:360,detail:'Use bait in the wild to lure and defeat the Pale Collector, an elite wraith.',matches:e=>e.quarry===true}
}
export function specialistKill(game,e){
  const d=game.s.lessons
  if(!d||e.gone||e.kind==='cow'||e.kind==='pilot'||e.incident||e.raid)return
  d.souls=Math.min(99,d.souls+1)
  const c=d.contract,hunt=c&&hunts[c.kind]
  if(!hunt||c.count>=hunt.need||!hunt.matches(e))return
  c.count++
  game.train('slayer',hunt.xp+game.rank('slayer')*2)
  if(c.count===hunt.need)game.emit('toast','Contract complete · Skills → Slayer → Activities')
}
