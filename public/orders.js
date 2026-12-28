// Branches of the five orders. A commission follows its own progress on the
// planet that issued it. Work done before accepting never counts retroactively.
import {orders,address,placeName} from './kingdoms.js'
import {distance} from './world.js'
import {trail} from './trail.js'

const roles=Object.keys(orders)
export const branches=[
  [0,'King’s ransom','An empty coach reached the palace. A ransom note was sewn inside the harness.','The missing rider fled the court to testify against Ives.'],
  [0,'Stolen roots','A sawmill has been cutting grave trees. Leth wants the owners found.','The last living grave has a young green shoot.'],
  [0,'The thirteenth hunter','Twelve hunters set out. Thirteen sets of boots came home.','A deserter wore the old captain’s boots. The clan votes to shelter her.'],
  [0,'Crows at the gate','Smugglers have been using mail tubes to carry medicine.','The infirmary keeps a place by the fire for anyone wearing a black pin.'],
  [0,'The unlit vigil','Ash priests are going blind from the blue fire beneath the cathedral.','The flame dies. A child sees her mother for the first time.'],
  [1,'Cannon fodder','A company of conscripts has orders to march into its own barrage.','The artillery crew turns its last cannon into a water main.'],
  [9,'A borrowed spine','A grove of bell trees has learned to walk. Its roots are full of bones.','The trees march to the coast and stand watch for the fleet.'],
  [5,'The last thaw','Warm water has stopped reaching the nursery on the frost plain.','A girl plants a single plum stone beside the heating vent.'],
  [19,'Ghost tickets','Vee needs authentic fares for a trainload of fugitives.','Every fugitive gets a new name. Vee keeps her old one.'],
  [14,'Preserved sunlight','A priest found his own childhood trapped in a salt crystal.','He returns a year to each worker on the night shift.'],
  [6,'Riot at Red Gate','A soldier’s pay has gone missing. The garrison threatens to mutiny.','The paymaster empties his safe on the parade ground.'],
  [10,'An orchard in reverse','Rain is lifting the trees out of the ground, roots first.','The orchard sails out to sea and bears fruit above the reef.'],
  [12,'The weight of a name','Families ask for the bodies of miners swept into the upper air.','A hundred stones hang from a kite. They each bear a name.'],
  [11,'The half-second man','A thief steps through mirrors before his reflection catches him.','His reflection takes the cell. He keeps the key.'],
  [7,'The fourth furnace','There are three furnaces on the map. Each night a fourth starts up.','The hidden furnace melts the chains of the debtors who worked it.'],
  [15,'Red water treaty','An envoy drowned crossing the delta. Both banks claim his seal.','Two small bridges begin growing from opposite banks.'],
  [4,'The garden below','A coral nursery is bleaching. The divers blame the harbour lights.','Hatchlings swim home by starlight.'],
  [17,'Cloth of truce','A flag maker is hiding a regiment in her dye house.','The white cloth hangs between both armies until morning.'],
  [8,'Prism thieves','A stolen ledger is sealed under six inches of coloured glass.','The ledger lists every sailor who bought passage off the shelf.'],
  [13,'The hollow choir','The dead keep calling from the timber inside the chapel walls.','For one evening every voice in the chapel belongs to the living.'],
  [2,'The regent’s shadow','A second court meets on the underside of the capital.','The two courts agree to share a single treasury.'],
  [18,'Pearls of the dead','Lost divers are returning as points of blue light.','The last light comes to rest in a wedding ring.'],
  [1,'The miners’ wake','The miners need a day of silence to bury their dead.','For one long day no hammer falls.'],
  [16,'Wick cutters','Someone has been stealing the light from ships crossing the moor.','The smugglers leave a lantern on every doorstep.'],
  [3,'A clean page','The last scribe remembers the name of every sacrificed town.','When she finishes writing, the ink runs all the way to the sea.']
]
const duties=[
  ['tree','Cut timber',4,'village'],['ore','Mine veins',4,'city'],['catch','Land fish',2,'village'],
  ['defeat','Defeat enemies',5,'harbor'],['flower','Gather flowers',4,'village'],
  ['explore','Discover regions',5,'city'],['chest','Open treasure chests',2,'harbor'],
  ['shroom','Pick mushrooms',4,'village'],['deep','Defeat enemies underground',4,'city'],
  ['night','Hunt after dark',3,'harbor']
]
const sites=['quarry','ruins','watchpost','observatory','fair','outpost','waystone','hamlet','borough','graveyard']
const clues=['Look for a stone mouth in the rock.','Search the fallen columns.','A lookout once kept watch here.','Follow the lens that reads the stars.','The stalls pack up after the last dance.','Seek a remote garrison.','Find a stone that remembers travellers.','Search a small, distant settlement.','Find a walled market beyond the city.','Follow the names of the dead.']
export function initOrders(a){
  const old=a.orders||{}
  const milestones=branches.map((_,i)=>Math.max(0,Math.min(5,Math.floor(+old.steps?.[i]||0))))
  const opened=[...new Set((Array.isArray(old.opened)?old.opened:[]).filter(i=>Number.isInteger(i)&&i>=0&&i<50))]
  const active=old.active
  a.orders={steps:milestones,opened,research:opened.length}
  if(Number.isInteger(active)&&active>=0&&active<branches.length&&milestones[active]<5){
    a.orders.active=active
    a.orders.done=Math.max(0,Math.min(20,Math.floor(+old.done||0)))
  }
  if(Number.isInteger(old.map)&&old.map>=0&&old.map<50&&!opened.includes(old.map)&&milestones[Math.floor(old.map/2)]>=(old.map%2?5:2))a.orders.map=old.map
}
export function duty(a,i){
  const stage=a.orders.steps[i]
  if(stage>=5)return null
  const [type,action,base,place]=duties[(i*3+stage*7+Math.floor(i/5))%duties.length]
  return {type,action,count:base+Math.floor(i/10),place,faction:roles[i%5],stage}
}
export function advanceOrder(game,kind,data){
  const {s}=game,b=s.journey.orders,i=b.active
  if(i==null||address(s)!==branches[i][0]||s.inside==='moon')return
  const d=duty(s.journey,i)
  if(!d||b.done>=d.count)return
  const match=kind==='harvest'?data.type===d.type:kind==='defeat'?
    d.type==='defeat'||d.type==='deep'&&!!s.inside||d.type==='night'&&(s.minutes%1440<300||s.minutes%1440>=1200):
    kind===d.type
  if(match){
    b.done++
    if(b.done===d.count)game.emit('toast',branches[i][1]+' · Return to the '+d.place)
  }
}
export function acceptOrder(game,i){
  const {s}=game,a=s.journey,b=a.orders,d=duty(a,i)
  if(!d||b.active!=null||branches[i][0]!==address(s))return
  b.active=i;b.done=0;game.emit('save')
}
export function turnIn(game,i){
  const {s}=game,a=s.journey,b=a.orders,d=duty(a,i)
  if(b.active!==i||!d||b.done<d.count||branches[i][0]!==address(s)||s.inside||game.zone.type!==d.place)return false
  b.steps[i]++;delete b.active;delete b.done
  a.rep[d.faction]=Math.min(100,a.rep[d.faction]+6)
  const reward=85+25*d.stage+20*Math.floor(i/5)
  game.gain('coin',reward);game.train('diplomacy',50)
  game.xp(75+50*i)
  game.emit('save')
  game.emit('toast',orders[d.faction]+' +6 · '+reward+' crowns')
  return true
}

export function cacheClue(i){
  return clues[(i*7)%sites.length]
}
export function cacheSite(s,i){
  return trail({...s,i:0,j:0},sites[(i*7)%sites.length],48)||[0,0]
}
export function trackCache(game,i){
  const {s}=game,b=s.journey.orders,k=Math.floor(i/2)
  if(address(s)!==branches[k]?.[0]||b.steps[k]<(i%2?5:2)||b.opened.includes(i))return
  b.map=i
  const [x,y]=cacheSite(s,i)
  s.pin={r:s.r,i:x,j:y,title:branches[k][1]}
  game.restage();game.emit('save')
}
export function placeTreasure(game,locate){
  const {s,zone:z}=game,i=s.journey.orders.map
  if(i==null||s.inside||address(s)!==branches[Math.floor(i/2)][0])return
  const [x,y]=cacheSite(s,i)
  if(x!==s.i||y!==s.j)return
  z.objects.push({kind:'chest',cacheId:'buried'+i,id:'buried'+i,v:0,prompt:'Excavate the cache',...locate(z,i%2?120:-120,92)})
}
export function readTreasure(game,o){
  const {s,zone:z}=game,b=s.journey.orders,i=b.map
  if(i==null||o.cacheId!=='buried'+i||!z.objects.includes(o)||distance(o,s)>46||b.opened.includes(i))return
  b.opened.push(i);b.research++;delete b.map
  game.gain('coin',250+20*i);game.gain('crystal',4)
  game.train('archaeology',125)
  game.restage();game.sound('loot');game.emit('save')
  game.dialog(branches[Math.floor(i/2)][1],placeName(address(s))+' · Gate blueprint '+(i+1)+'\n\n'+(250+20*i)+' crowns · 4 aether · 125 Archaeology XP\n\nResearch recovered · '+b.research+' / 50')
}
