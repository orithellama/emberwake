import {skillLevel} from './progression.js'

// IDs, unlike display names, are part of saved assignments and receipts.
export const masterPosts={
  harbor:{title:'Landing watch',location:'Landing',level:1,rank:0,art:'boots',
    brief:'Clear the roads and the burial ground. Start here for short assignments.'},
  village:{title:'Border patrol',location:'Village',level:5,rank:1,art:'shield',
    brief:'Follow the coast or break up packs of undead wolves. Expect longer patrols.'},
  city:{title:'Crown hunters',location:'Capital',level:12,rank:2,art:'crown',
    brief:'Bring down winged undead, cull entire armies and collect the largest bounties.'}
}
export const slayerRanks=[
  {name:'Scout',marks:0,bonus:0},
  {name:'Tracker',marks:4,bonus:4},
  {name:'Warden',marks:15,bonus:10},
  {name:'Marshal',marks:40,bonus:20},
  {name:'High Slayer',marks:100,bonus:40}
]
export const familyNames={
  bandit:'Bandits',pirate:'Pirates',skeleton:'Skeletons',zombie:'Zombies',
  wolfZombie:'Wolf zombies',dragonZombie:'Dragon zombies'
}
const zombies=['zombie','wolfZombie','dragonZombie']
const dead=['skeleton',...zombies]
const crews=['pirate','bandit']
export const hunts={
  patrol:{name:'Road patrol',level:1,need:3,pay:24,xp:18,marks:1,detail:'Defeat 3 monsters.',matches:()=>true},
  night:{name:'Night watch',level:3,need:3,pay:65,xp:42,marks:2,detail:'Defeat 3 night demons beyond the firelight.',matches:e=>e.nightborn||e.crawler},
  elite:{name:'Beyond the border',level:7,need:5,pay:150,xp:96,marks:3,detail:'Defeat 5 elites, veterans or guardians.',matches:e=>e.elite||e.native?.veteran||e.native?.lair||e.boss||e.champion},
  quarry:{name:'The Pale Collector',level:12,need:1,pay:260,xp:360,marks:4,detail:'Use bait in the wild to lure and defeat the Pale Collector, an elite wraith.',matches:e=>e.quarry===true}
}
function contract(id,master,level,rank,name,need,group,families,pay,xp,marks){
  const detail='Defeat '+need+' '+group+'.'
  hunts[id]={name,master,level,rank,need,detail,families,pay,xp,marks,
    matches:e=>families.includes(e.raider?.family)}
}
contract('bones','harbor',1,0,'Restless bones',6,'skeletons',['skeleton'],55,23,2)
contract('toll','harbor',1,0,'The stolen toll',8,'bandits',['bandit'],68,22,2)
contract('risen','harbor',2,0,'A restless night',12,'zombies of any kind',zombies,130,28,3)
contract('barrow','harbor',4,0,'Barrow patrol',25,'undead',dead,260,35,5)
contract('cutlass','village',5,1,'Break the blockade',20,'pirates',['pirate'],260,46,5)
contract('outlaws','village',7,1,'No safe haven',50,'bandits or pirates',crews,570,44,8)
contract('howl','village',9,1,'The hollow howl',15,'wolf zombies',['wolfZombie'],525,81,8)
contract('legion','village',11,1,'March of bones',75,'skeletons',['skeleton'],950,54,12)
contract('bell','village',15,2,'A hundred bells',100,'undead',dead,1460,65,15)
contract('wings','city',12,2,'Wings over water',10,'dragon zombies',['dragonZombie'],1120,210,12)
contract('pursuit','city',16,2,'Fangs and wings',50,'wolf or dragon zombies',['wolfZombie','dragonZombie'],1890,128,18)
contract('armada','city',18,2,'Hunt the black fleet',150,'pirates',['pirate'],2300,85,22)
contract('horde','city',20,2,'The endless horde',500,'zombies of any kind',zombies,8200,95,60)
contract('freebooters','city',32,3,'The coast is ours',400,'bandits or pirates',crews,7200,110,45)
contract('skyfall','city',45,3,'Skyfall',100,'dragon zombies',['dragonZombie'],15000,375,70)
contract('lastRites','city',60,4,'A thousand last rites',1000,'undead',dead,26000,150,110)

// First completions confer permanent effects. Repeat hand-ins still pay
// ordinary bounties and marks, but cannot stack another copy of a trophy.
export const slayerTrophies={
  horde:{name:'Hollow lantern',art:'moon',effect:'All three zombie families yield one extra soul fragment.'},
  freebooters:{name:'Captain’s writ',art:'coin',effect:'Bandits and pirates drop 5 extra crowns.'},
  skyfall:{name:'Cloud talon',art:'sword',effect:'Each assigned dragon zombie earns 100 extra Slayer XP.'},
  lastRites:{name:'Bell of mercy',art:'crown',effect:'Earn 30% more crowns on every contract.'}
}
export const slayerShop=[
  {id:'baitBox',name:'Lure box',marks:2,gain:{bait:6,rations:5}},
  {id:'fieldKit',name:'Patrol supplies',marks:4,gain:{potion:3,ward:3}},
  {id:'volley',name:'Ranger’s cache',marks:6,gain:{quiver:8,focus:10}},
  {id:'essenceBox',name:'Spirit casket',marks:12,gain:{essence:6,crystal:6}},
  {id:'armory',name:'Crown armory',marks:25,gain:{ward:28,focus:28,quiver:28}}
]
const valid=n=>Number.isSafeInteger(n)&&n>0
export function slayerRecord(s){
  const record=s.lessons.slayer
  let total=0,earned=0
  for(const [key,n] of Object.entries(record.completed)){
    earned+=hunts[key].marks*n
    total+=n
  }
  const index=slayerRanks.findLastIndex(r=>r.marks<=earned)
  return {total,earned,balance:earned-record.spent,index,rank:slayerRanks[index],next:slayerRanks[index+1],streak:record.streak}
}
export function initSlayer(s,old){
  const d=s.lessons,raw=old.slayer,completed={}
  for(const key of Object.keys(hunts)){
    const n=raw?.completed?.[key]
    if(valid(n)&&n<=1e6)completed[key]=n
  }
  const record=d.slayer={completed,streak:0,spent:0}
  const {total,earned,index}=slayerRecord(s)
  if(valid(raw?.streak))record.streak=Math.min(total,raw.streak)
  if(valid(raw?.spent))record.spent=Math.min(earned,raw.spent)
  d.contract=null
  const c=old.contract
  if(typeof c?.kind!=='string'||!Object.hasOwn(hunts,c.kind))return
  const h=hunts[c.kind]
  if(!Number.isSafeInteger(c.count)||c.count<0||c.count>h.need)return
  if(!h.master){
    d.contract={kind:c.kind,count:c.count}
    return
  }
  if(index<h.rank||skillLevel(s.professions?.slayer||0)<h.level||
    !Number.isInteger(c.world)||c.world<0||c.world>=20)return
  // Each family has an independent tally. Never accept an inflated total,
  // a serialized prize or a saved predicate from a previous contract.
  const tally={}
  let count=0
  for(const family of h.families){
    const n=c.tally?.[family]??0
    if(!Number.isSafeInteger(n)||n<0||n>h.need)return
    if(n)tally[family]=n
    count+=n
  }
  if(count===c.count)d.contract={kind:c.kind,count,world:c.world,tally}
}
export function slayerWorld(s){
  return Number.isInteger(s.frontier)?4+s.frontier:s.r
}
export function slayerTarget(s){
  const c=s.lessons?.contract
  if(!c)return null
  const task=hunts[c.kind]
  return {...task,id:c.kind,count:c.count,done:c.count===task.need,tally:c.tally}
}
export function slayerPay(s,h,seal){
  const streak=s.lessons.slayer.streak+1
  const bonus=streak%10===0?100:streak%5===0?50:0
  const bell=s.lessons.slayer.completed.lastRites?130:100
  return {coin:Math.floor(h.pay*(seal?2:1)*bell*(100+bonus)/10000),xp:h.level*30+(h.master?Math.floor(h.need*h.xp*.12):0),
    marks:h.marks,bonus}
}
export function completeSlayer(s,c){
  const record=s.lessons.slayer
  record.completed[c.kind]=(record.completed[c.kind]||0)+1
  record.streak++
  s.lessons.contract=null
  if(s.pin?.quest==='slayer')s.pin=null
}
export function slayerKill(game,e){
  const d=game.s.lessons,c=d.contract,h=c&&hunts[c.kind]
  const earned=d.slayer.completed,family=e.raider?.family
  if(earned.horde&&zombies.includes(family))d.souls=Math.min(99,d.souls+1)
  if(earned.freebooters&&crews.includes(family))game.gain('coin',5)
  if(!h||c.count>=h.need||!h.matches(e))return
  if(h.families){
    const key=e.raider.family
    c.tally[key]=(c.tally[key]||0)+1
  }
  c.count++
  const xp=h.xp+game.rank('slayer')*2+slayerRecord(game.s).rank.bonus+(earned.skyfall&&family==='dragonZombie'?100:0)
  game.train('slayer',xp)
  if(c.count===h.need){
    if(game.s.pin?.quest==='slayer')game.s.pin=null
    game.emit('toast','Contract complete · '+(h.master?'Return to '+masterPosts[h.master].title:'Skills → Slayer → Activities'))
  }else if(c.count===1||c.count%Math.max(1,Math.ceil(h.need/10))===0){
    game.emit('toast',h.name+' · '+c.count+' / '+h.need)
  }
}
