import {courseById,objective,wearing,hunts,islands,bows} from './skill-courses.js'
import {masterPosts,slayerRanks,slayerRecord,slayerPay,slayerShop,slayerWorld,completeSlayer} from './slayer-data.js'
import {nearbyMaster,slayerSites} from './slayer.js'
import {rank,afford,describe,transfer,points} from './professions.js'
import {costPlan,ingredientPlan} from './harvests.js'
import {fitsPack,packFull,adjustStack} from './pack.js'
import {distance} from './world.js'
import {drawStyle,design,slots,gearSkill,gearInfo} from './gear.js'
import {fishGuide,fishingGround} from './fish-species.js'
import {afloat} from './ocean.js'
import {conditions} from './forecast.js'
import {masterySteps} from './progression.js'

export function travelPace(g,afloat){
  const s=g.s
  if(s.companions?.riding||s.inside)return 1
  const skill=afloat?'sailing':'agility'
  return 1+masterySteps(s.professions[skill])*.025+(!afloat&&wearing(s,'agility')?.08:0)
}
export function trainTravel(g,pixels,afloat){
  const s=g.s,d=s.lessons
  if(!d||s.inside||s.companions?.riding||!Number.isFinite(pixels)||pixels<=0)return
  const skill=afloat?'sailing':'agility',key=afloat?'wake':'steps'
  d[key]+=pixels
  const laps=Math.floor(d[key]/200)
  if(!laps)return
  d[key]-=laps*200
  g.train(skill,laps*((afloat?10:4)+Math.floor(rank(s,skill)/4)))
  if(!afloat)objective(s,skill,laps*200)
}
export function wardFactor(g,attacker){
  const d=g.s.lessons
  let factor=1
  if(d?.antidote&&attacker?.kind!=='pilot'&&(attacker?.profile?.form==='brood'||
    ['spider','scorpion','toad','widow'].includes(attacker?.native?.shape)||!g.s.inside&&conditions(g.s).effect==='toxic')){
    factor=.7
    d.antidote--
    g.pop(g.s,'Antidote · '+d.antidote,'#8ce4ce')
  }
  if(!d?.ward)return factor
  d.ward--
  g.pop(g.s,'Ward · '+d.ward,'#ffe49a')
  return factor*(.8-.04*masterySteps(g.s.professions.prayer))
}
// Both co-op clients call this only after the server accepts the heal.
// Changing parties or hosts can't award experience twice in the same window.
export function medicineAid(g){
  const {lessons:d,workMinutes}=g.s
  if(!d||!Number.isFinite(workMinutes)||workMinutes<d.aid||g.fallen||g.s.hp<=0)return false
  d.aid=workMinutes+60
  g.train('medicine',8)
  g.emit('save')
  return true
}
export function spiritStrike(g,enemy){
  const s=g.s,d=s.lessons
  if(!d?.shade||enemy.gone||enemy.kind==='cow'||enemy.kind==='pilot')return 0
  d.shade--
  objective(s,'necromancy')
  g.train('necromancy',4)
  const damage=3+Math.floor(rank(s,'necromancy')/3)+(wearing(s,'necromancy')?4:0)
  if(d.curse&&!enemy.boss&&!enemy.profile&&!enemy.native?.lair){
    enemy.chilledUntil=Math.max(enemy.chilledUntil||0,g.time+1.6)
  }
  g.fx.push({x:enemy.x,y:enemy.y-12,nova:10,color:'#d298ff',ttl:.25,life:.25})
  g.pop({...enemy,y:enemy.y-12},(d.curse?'Specter +':'Shade +')+damage,'#dfacff')
  return damage
}

const seconds=(s,time)=>Math.max(0,Math.ceil((time-s.workMinutes)/2))
const near=(g,kinds)=>!g.s.inside&&g.zone.objects.some(o=>!o.gone&&!o.slayerMaster&&kinds.includes(o.kind)&&distance(g.s,o)<64)
const landing=g=>!g.s.inside&&g.zone.type==='harbor'
const dock=g=>landing(g)||!g.s.inside&&g.zone.type==='quays'
const crossbows=slots.findIndex(slot=>slot.id==='crossbow')
function quarrySpot(g){
  const {s,zone:z}=g
  if(s.inside||z.estateName||z.type!==z.biome||z.objects.some(o=>!o.gone&&o.native?.lair))return
  for(let i=0;i<12;i++){
    const angle=i*Math.PI/6,x=Math.round(s.x+100*Math.cos(angle)),y=Math.round(s.y+100*Math.sin(angle))
    if(g.clearDropSpot(x,y)&&!z.objects.some(o=>!o.gone&&distance(o,{x,y})<22))return {x,y}
  }
}
function activeQuarry(g){
  for(const zone of g.zones.values()){
    const target=zone.objects.find(o=>o.quarry&&!o.gone)
    if(target)return {target,zone}
  }
}

// The panel and transaction build offers from current state. A stale
// button can't replay a reward, reuse materials or bypass a location.
function buildOffers(g,id){
  const s=g.s,d=s.lessons,t=courseById[id],result=[]
  if(!Object.hasOwn(courseById,id)||!d)return result
  const level=rank(s,id),bonus=wearing(s,id)
  function add(key,name,min,description,blocked,apply,cost={},gain={},stacks={}){
    const bill=ingredientPlan(s,cost)
    const issue=level<min?'Requires '+t.name+' '+min:blocked||(!afford(s,cost)?'Gather '+describe(bill):
      !fitsPack(s,{...gain,...stacks},costPlan(s,cost))?packFull:'')
    result.push({key,name,min,description,cost,gain,stacks,bill:describe(bill),issue,apply})
  }
  if(id==='agility'){
    const stamina=12-masterySteps(points(s,id))
    add('vault','Vault forward',1,'Spend '+stamina+' stamina to jump 44 px in the direction you face.',
      s.inside||s.companions.riding||afloat(g)?'Stand outdoors on foot.':s.adventure.stamina<stamina?'Recover '+stamina+' stamina.':
      !canVault(g)?'Face clear ground.':'',()=>{
        s.x+=g.face[0]*44;s.y+=g.face[1]*44;s.adventure.stamina-=stamina
        g.startMotion('jump',.32)
        trainTravel(g,44,false)
        g.fx.push({x:s.x,y:s.y,nova:8,color:'#aeeed9',ttl:.28,life:.28})
      })
  }
  if(id==='thieving'){
    const wait=seconds(s,d.theft)
    for(const [kind,name,min,coin,xp] of [['villager','Lift a purse',1,4,16],['market','Open a market till',3,12,36],['bank','Crack a vault lock',8,30,85]]){
      const loot=coin+(bonus?5:0)
      add(kind,name,min,loot+' crowns · '+xp+' XP. Wait 15 seconds of play between thefts.',
        wait?'Lie low for '+wait+'s.':near(g,[kind])?'':'Stand outside near a '+kind+'.',()=>{
          d.theft=s.workMinutes+30
          g.train(id,xp);objective(s,id)
        },{},{coin:loot})
    }
  }
  if(id==='slayer'){
    const c=d.contract,master=nearbyMaster(g),record=slayerRecord(s)
    if(!c)for(const [key,h] of Object.entries(hunts)){
      const {coin,xp,marks}=slayerPay(s,h,bonus)
      const issue=!h.master?'':record.index<h.rank?'Reach '+slayerRanks[h.rank].name+' rank.':
        master!==h.master?'Visit '+masterPosts[h.master].title+'.':
        !slayerSites(s,h).length?'No hunting grounds on this world.':''
      add(key,h.name,h.level,h.detail+' '+coin+' crowns · '+marks+' marks · '+xp+' XP on completion.',issue,()=>{
        d.contract=h.master?{kind:key,count:0,world:slayerWorld(s),tally:{}}:{kind:key,count:0}
        if(s.pin?.quest==='slayer')s.pin=null
      })
    }else{
      const h=hunts[c.kind],done=c.count>=h.need
      const {coin,xp,marks}=slayerPay(s,h,bonus)
      const active=c.kind==='quarry'&&activeQuarry(g)
      if(c.kind==='quarry'&&!done){
        const spot=!active&&quarrySpot(g)
        add('lure','Lure the Collector',h.level,'The Collector launches a fan of bolts. Dodge sideways.',
          active?'Hunting you in '+active.zone.i+', '+(-active.zone.j)+'.':spot?'':'Find open wilderness away from towns and lairs.',()=>{
            const hp=420+3*level
            g.zone.objects.push({...spot,kind:'wraith',v:s.r,homeX:spot.x,homeY:spot.y,max:hp,hp,
              id:g.zone.key+'@collector',quarry:true,phase:0,alert:g.time+6,elite:{name:'Pale Collector',color:'#bff9ff'}})
          },{bait:1})
      }
      const issue=!done?'Complete the contract first.':h.master&&master!==h.master?'Return to '+masterPosts[h.master].title+'.':''
      add('claim','Collect pay',1,h.name+' · '+c.count+'/'+h.need+' · '+coin+' crowns · '+marks+' marks · '+xp+' XP.',issue,()=>{
        completeSlayer(s,c)
        objective(s,id);g.train(id,xp)
        const after=slayerRecord(s)
        if(after.index>record.index)g.emit('toast','Slayer rank · '+after.rank.name)
      },{},{coin})
      if(!done)add('abandon','Abandon',1,'Lose this contract’s progress and reset your streak.','',()=>{
        if(active)active.target.gone=true
        d.contract=null
        d.slayer.streak=0
        if(s.pin?.quest==='slayer')s.pin=null
      })
    }
    for(const r of slayerShop){
      add(r.id,r.name,1,r.marks+' marks · '+describe(r.gain),
        record.balance<r.marks?'Earn '+(r.marks-record.balance)+' more marks.':'',()=>{
          d.slayer.spent+=r.marks
        },{},r.gain)
    }
  }
  if(id==='prayer'){
    const place=near(g,['chapel','shrine'])||g.zone.shop==='chapel'
    for(const [key,name,min,cost,hits,xp] of [['vow','Light a candle',1,{flower:1},2,18],['rite','Temple vigil',4,{flower:2,crystal:1},8,72]]){
      add(key,name,min,xp+' XP · Reduce the next '+(hits+(bonus?3:0))+' hits by '+(20+4*masterySteps(points(s,id)))+'%.',
        d.ward?'Blessing active · '+d.ward+' hits left.':place?'':'Stand near a chapel or shrine.',()=>{
          d.ward=hits+(bonus?3:0);g.train(id,xp);objective(s,id)
        },cost)
    }
  }
  if(id==='fletching'){
    for(const [key,name,min,cost,qty,xp] of [['arrows','Cut arrows',1,{wood:1},1,12],['bolts','Tip bolts',3,{wood:2,ore:1},3,34],
      ['barbs','Cut barbed arrows',7,{wood:3,ore:2,hide:1},6,90]]){
      const quiver=qty+(bonus?1:0)
      add(key,name,min,quiver+' × quiver · '+xp+' XP. Each quiver boosts ten ranged hits.','',()=>{
        g.train(id,xp);objective(s,id)
      },cost,{quiver})
    }
    for(const [index,r] of bows.entries()){
      const bow=r.tier==null,item=!bow&&gearInfo(design(0,crossbows,r.tier,0))
      add('bow'+index,r.name,r.level,r.xp+' XP · '+(bow?'Unlocks your ranged slot.':
        item.name+' · Requires Archery '+gearSkill(item).level+' and Courier '+item.level+' to equip.'),
        bow&&s.gear.bow?'Bow already owned.':'',()=>{
          if(bow)s.gear.bow=1
          g.train(id,r.xp);objective(s,id)
        },r.cost,{},bow?{}:{['gear:'+item.id]:1})
    }
  }
  if(id==='marksmanship'){
    add('pistol','Draw gun',1,'Use your equipped gun or starter pistol against a monster. Hits earn Marksmanship XP.','',()=>{drawStyle(s,'gun')})
  }
  if(id==='sailing'){
    const wait=seconds(s,d.voyage)
    if(!d.voyage){
      const routes=[{level:1,seconds:30,cost:{wood:2}},...islands]
      for(const [index,r] of routes.entries()){
        const destination=index?(d.discoveries&(1<<(index-1))?'Revisit ':'Discover ')+r.name:'Launch fishing boat'
        add(index?'island'+index:'send',destination,r.level,'Return after '+r.seconds/(bonus?2:1)+' seconds of play for a local fish and '+
          (index?describe(r.gain):'rations')+'.',dock(g)?'':'Visit the landing or merchant quays.',()=>{
            d.voyage=s.workMinutes+r.seconds*(bonus?1:2)
            d.island=index
            d.catch=4*fishingGround(s,g.zone)+Math.min(index,2)
          },r.cost)
      }
    }else{
      const island=islands[d.island-1],first=island&&!(d.discoveries&(1<<(d.island-1)))
      const xp=(island?island.xp:25+level*3)*(first?2:1)
      const gain=island?island.gain:{rations:2+Math.floor(level/5)}
      const fish=fishGuide[d.catch]?d.catch:0
      add('return','Unload catch',1,(island?island.name+' · ':'')+xp+' XP'+(first?' (first discovery)':'')+' · '+fishGuide[fish][0]+' · '+describe(gain),
        wait?'At sea · '+wait+'s remaining.':dock(g)?'':'Return to the landing or merchant quays.',()=>{
          if(island)d.discoveries|=1<<(d.island-1)
          d.voyage=d.island=d.catch=0
          g.train(id,xp);objective(s,id)
        },{},gain,{['fish:'+fish]:1})
    }
  }
  if(id==='necromancy'){
    for(const [key,name,min,count,hits] of [['shade','Bind a shade',1,1,3],['specter','Bind a specter',5,3,12]]){
      add(key,name,min,count+' soul fragments · Adds shadow damage to '+hits+' hits. '+(key==='specter'?'Curses ordinary foes with 1.6s of slow. ':'')+d.souls+' fragments held.',
        d.shade?'Shade active · '+d.shade+' strikes left.':d.souls<count?'Defeat monsters to gather souls.':'',()=>{
          d.souls-=count;d.shade=hits;d.curse=key==='specter';g.train(id,12*count)
          g.fx.push({x:s.x-18,y:s.y,defeat:'wraith',v:s.r,dir:1,life:.7,ttl:.7})
        })
    }
  }
  if(id==='medicine'){
    for(const [key,name,min,cost,heal,xp] of [['wrap','Apply bandage',1,{flower:1},16,12],['salve','Treat deep wounds',4,{flower:1,shroom:1},40,28]]){
      const amount=heal+(bonus?12:0)+3*masterySteps(points(s,id))
      add(key,name,min,'Restore up to '+amount+' HP · '+xp+' XP.',s.hp>=g.max?'Health is full.':'',()=>{
        g.heal(Math.min(amount,g.max-s.hp));g.train(id,xp)
      },cost)
    }
    add('antidote','Drink antidote',6,'Take 30% less damage from spiders, scorpions, toads and toxic climates for six hits · 48 XP.',
      d.antidote?'Antidote active · '+d.antidote+' hits left.':'',()=>{
        d.antidote=6
        g.train(id,48)
      },{flower:2,shroom:2,crystal:1})
  }
  const count=id==='marksmanship'?points(s,id):d.progress[id]
  if(!d.claimed[id]){
    add('reward','Claim '+t.tool,1,t.quest+' · '+t.goal+' ('+Math.min(t.need,count)+'/'+t.need+'). '+t.effect,
      count<t.need?'Complete the challenge.':'',()=>{d.claimed[id]=true;d.equipped=id;g.train(id,48)})
  }else add('tool',(bonus?'Remove ':'Equip ')+t.tool,1,t.effect+' One field tool can be equipped at a time.','',()=>{
    d.equipped=bonus?'':id
  })
  return result
}
export function activities(g,id){
  return buildOffers(g,id).map(({apply,...offer})=>offer)
}
function canVault(g){
  const {s,face:[x,y]}=g
  return Math.hypot(x,y)<=1.001&&Math.hypot(x,y)>.99&&g.clearDropSpot(s.x+44*x,s.y+44*y)
}
export function performActivity(g,id,key){
  if(!Object.hasOwn(courseById,id)||g.s.hp<=0||g.fallen||g.victory||g.s.inOrbit||g.s.overflight)return 'Return to the field first.'
  const offer=buildOffers(g,id).find(o=>o.key===key)
  if(!offer)return 'Activity unavailable.'
  if(offer.issue)return offer.issue
  if(!transfer(g.s,offer.cost,offer.gain))return 'Check your supplies.'
  for(const [stack,n] of Object.entries(offer.stacks))adjustStack(g.s,stack,n)
  offer.apply()
  g.sound('loot');g.emit('save')
  return ''
}
