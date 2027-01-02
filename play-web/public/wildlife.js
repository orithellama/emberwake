import {roaming} from './roaming-species.js'
import {shoreSpecies} from './shore-life.js'
import {moves} from './enemies.js'

// Species IDs survive new additions and reordering. 'kind' deliberately
// stays the combat skeleton used by targeting, navigation and hit effects.
function beast(id,name,shape,kind,color,shade,hp,damage,attack,stats,hint){
  return {...moves[kind],wild:true,id,name,shape,kind,color,shade,hp,damage,attack,...stats,hint}
}

export const wildlife=[
  [
    beast('orchard-spider','Orchard spider','spider','thornling','#c6ef66','#487640',115,15,'Silk net',
      {range:124,spread:.19,bolt:167,delay:.64},
      'Every second cast lays out five silk threads. Take a long sidestep or wait between threads at range.'),
    beast('jade-mantis','Jade mantis','mantis','reedstalker','#91ffa0','#227868',154,19,'Scissor leap',
      {speed:298,radius:22,followUp:.57,element:'spark'},
      'Its first jump is a feint if you dodge. Keep moving until both blades have struck.'),
    beast('rain-jaguar','Rain jaguar','cat','demon','#ffbf57','#a65538',174,22,'Thunderclap',
      {speed:274,delay:.58,followUp:.68,aftershock:43,element:'spark'},
      'Duck behind a trunk to interrupt the pounce. If the cat lands cleanly, get out of the thunder ring.'),
    beast('dark-elf','Dark elf ranger','elf','thornling','#de9aff','#7639a5',161,19,'Moon arrows',
      {sight:166,range:151,reach:209,bolt:235,spread:0,wideFan:false,followUp:.48,followSpread:.23},
      'The ranger marks a single straight shot and then three more. Move again when the bow bends a second time.'),
    beast('briar-seer','Dark elf seer','elf','mossguard','#80ffcc','#207984',172,21,'Briar cage',
      {crest:'staff',range:128,radius:21,delay:.93,cross:true,flanks:{offset:40,radius:21},element:'spark'},
      'Four root circles surround the target on every cast. Run diagonally through a gap before the thorns close.'),
    beast('woolly-mammoth','Woolly mammoth','mammoth','tuskboar','#ffd5a7','#904e49',292,30,'Tusk avalanche',
      {range:119,delay:1.04,hitRadius:25,speed:272,overshoot:49,rest:1.74,element:'frost'},
      'The mammoth swings a wide pair of tusks. Lure it into a boulder to stun it, then attack the flank.'),
    beast('pine-owl','Pine owl','owl','wraith','#bbfaff','#427da2',132,16,'North wind',
      {sight:148,bolt:142,reach:196,radial:8,element:'frost'},
      'Eight feather darts fly in a circle. Wait for the dotted rays and step into a gap away from the owl.'),
    beast('mire-toad','Mire toad','toad','reedstalker','#deff70','#367d55',167,20,'Mudslide',
      {delay:.7,radius:37,speed:214,range:108,element:'spark'},
      'Move out of the wide circle when its throat swells. It lands hard and sits still after the splash.'),
    beast('dune-scorpion','Dune scorpion','scorpion','mossguard','#ffce70','#a94a2e',178,22,'Buried sting',
      {delay:.79,radius:22,followUp:.61,flanks:null,element:'fire'},
      'Two stingers rise beneath your feet in sequence. The second sting locks onto your next position.'),
    beast('brass-kite','Brass kite','hawk','bat','#ffe178','#b55538',120,16,'Sickle dive',
      {speed:231,range:112,sight:138,delay:.53,element:'fire'},
      'The kite banks back if you stay nearby. Cross its path after the warning and keep moving.'),
    beast('antler-knight','Antler knight','knight','tuskboar','#89ecc6','#357077',207,23,'Green lance',
      {speed:310,range:123,overshoot:58,delay:.76,element:'spark'},
      'A gleaming lance signals a charge that carries past you. Dodge sideways to make the knight strike cover.'),
    beast('cave-widow','Cave widow','spider','reedstalker','#ff7396','#733874',177,23,'Fang drop',
      {crest:'widow',speed:324,range:120,delay:.64,radius:28,followUp:.53,element:'fire'},
      'The red hourglass flashes before the widow jumps. It can spring again as soon as it lands.'),
    beast('orchard-fox','Bramble fox','fox','reedstalker','#ffac56','#b04647',118,16,'Tail feint',
      {speed:250,range:102,radius:19,followUp:.49,element:'fire'},
      'Its white tail rises before it springs. When it turns back, dodge away from the second landing.'),
    beast('timber-wolf','Timber wolf','wolf','tuskboar','#cbe2ec','#515583',179,21,'Running bite',
      {range:132,pace:56,delay:.67,speed:294,overshoot:25,element:'frost'},
      'The mane flattens before the wolf runs straight ahead. A tree gives you cover and stuns the wolf.'),
    beast('flower-deer','Flower deer','deer','tuskboar','#ffc797','#b06460',185,23,'Briar rush',
      {speed:302,range:122,hitRadius:20,delay:.77,overshoot:40,element:'spark'},
      'Move out from between the antlers. Dodge sideways as the deer lowers its head.'),
    beast('moss-troll','Moss troll','troll','mossguard','#8bc968','#36615d',314,29,'Oak hammer',
      {range:129,radius:37,delay:1.09,cross:true,flanks:{offset:52,radius:19},element:'spark'},
      'The troll lifts its club and marks a cross. Cut between the rings and move behind its shoulder.'),
    beast('gutter-goblin','Gutter goblin','goblin','thornling','#c6e373','#5a804c',149,17,'Pocket knives',
      {range:134,spread:.32,bolt:184,wideFan:false,delay:.66,element:'spark'},
      'A goblin winds back its knife hand before throwing three blades. Slip between the blades and close in.'),
    beast('lantern-ghost','Lantern ghost','ghost','wraith','#acffe4','#38779a',172,21,'Lamp waltz',
      {radius:null,spread:.37,followUp:.8,followSpread:.22,element:'frost'},
      'Three blue lights drift out in a fan. Change direction for the narrower fan that follows.'),
    beast('vine-dragon','Vine dragon','dragon','duskwing','#cde46a','#277364',344,30,'Orchid storm',
      {range:137,sight:160,reach:206,radial:8,delay:.85,followUp:.87,element:'spark'},
      'Its wings release two wheels of thorns. Wait at range where the gaps between thorns are wider.')
  ],[
    beast('coal-spider','Coal spider','spider','wraith','#ff7d68','#813f40',173,21,'Coal wheel',
      {crest:'embers',flies:false,radial:9,bolt:163,element:'fire',delay:.81},
      'Its abdomen throws out nine sparks in a ring. Back up so there is space between the lanes.'),
    beast('cinder-drake','Cinder drake','drake','duskwing','#ffbd53','#b74135',214,23,'Furnace breath',
      {delay:.7,bolt:191,spread:.31,followUp:.64,followSpread:.19,element:'fire'},
      'Move across the first three breath lanes. The dragon turns for a tighter second volley.'),
    beast('obsidian-bull','Obsidian bull','bull','tuskboar','#f17af9','#52426a',276,29,'Glass plough',
      {delay:.87,speed:326,range:128,overshoot:72,hitRadius:23,element:'spark'},
      'The purple horns cut a broad path. A sprint sideways sends the bull past you and into nearby cover.'),
    beast('ash-giant','Ash giant','giant','mossguard','#ff9571','#8b3c56',303,32,'Caldera',
      {radius:32,cross:true,flanks:{offset:51,radius:23},element:'fire'},
      'Escape diagonally before the giant breaks the ground in a cross. Its fists take time to rise again.'),
    beast('sulfur-wasp','Sulfur wasp','wasp','duskwing','#fcff73','#b16a30',151,18,'Needle stitch',
      {delay:.51,followUp:.4,followSpread:0,bolt:241,element:'spark'},
      'Watch the stinger. The second dart aims at your new position almost as soon as the first one leaves.'),
    beast('fume-toad','Fume toad','toad','sporecap','#e5ff66','#a89638',193,23,'Sulfur plume',
      {crest:'vapour',radius:54,flanks:{offset:60,radius:28},range:52,element:'fire'},
      'Run directly away as the throat expands. Every other burst covers both sides with sulfur.'),
    beast('sand-wyrm','Sand wyrm','wyrm','mossguard','#ffcd79','#bd6548',225,26,'Sinkhole',
      {delay:.9,flanks:null,radius:35,range:122,followUp:.73,element:'fire'},
      'Two sinkholes open underfoot. Save a dodge for the second if you are near a wall.'),
    beast('iron-scorpion','Iron scorpion','scorpion','thornling','#a7e7ff','#61608a',206,23,'Iron rain',
      {crest:'iron',delay:.75,spread:.26,bolt:193,reach:201,element:'frost'},
      'The tail sends a fan of three darts followed by five on the next attack. Run between the lines.'),
    beast('slag-hound','Slag hound','cat','demon','#ff8353','#713d6d',192,25,'Spark trail',
      {crest:'flame',speed:302,aftershock:49,pace:53,element:'fire'},
      'The hound bursts into flame after rushing. Sidestep and close in only once the sparks die.'),
    beast('lesser-demon','Lesser demon','imp','reedstalker','#ff9863','#ae3356',166,22,'Hot coals',
      {delay:.56,radius:27,speed:252,element:'fire'},
      'Watch for a single smoldering ring. The small horns dip just before it jumps.'),
    beast('forge-demon','Forge demon','fiend','demon','#ff8451','#893653',328,32,'Crucible',
      {delay:.79,speed:265,range:132,aftershock:52,followUp:.79,element:'fire'},
      'Horns glow red before a charge. Reach cover quickly or leave the second circle before the furnace opens.'),
    beast('lava-dragon','Lava dragon','dragon','thornling','#ffcd61','#b73a40',369,32,'Magma deluge',
      {delay:.94,spread:.25,wideFan:true,followUp:.8,followSpread:.36,bolt:202,element:'fire'},
      'Leave room on both sides to dodge two bursts of molten glass. Watch the lanes change on alternating attacks.'),
    beast('slag-troll','Slag troll','troll','sporecap','#e5a666','#8a374a',359,34,'Bellows slam',
      {range:60,radius:63,delay:1.05,flanks:{offset:73,radius:24},element:'fire'},
      'The club strikes near the troll. Every second blow spills molten rock to the sides.'),
    beast('brass-goblin','Brass goblin','goblin','thornling','#ffde64','#7c675b',196,23,'Blasting caps',
      {crest:'bomb',spread:0,wideFan:false,followUp:.6,followSpread:.36,bolt:241,element:'fire'},
      'A snap of the fuse warns of a fast bolt. Three slower-looking trails mark the second shot.')
  ],[
    beast('ice-mammoth','Glacier mammoth','mammoth','demon','#baffff','#488db5',338,32,'Icebreaker',
      {crest:'shards',range:127,delay:.94,hitRadius:25,aftershock:54,followUp:.95,speed:254,element:'frost'},
      'Stay clear of the tusks and the ice burst that follows a clean rush. A pillar can stop both.'),
    beast('halo-owl','Halo owl','owl','wraith','#ffe7a2','#977dad',185,23,'Sun crown',
      {crest:'halo',radial:12,bolt:151,element:'fire',delay:.96},
      'Twelve rays fly out from the halo. Leave room to weave between the rays before it flashes.'),
    beast('storm-roc','Storm roc','hawk','bat','#9ef8ff','#594bba',206,25,'Cloud shear',
      {crest:'arc',speed:308,range:134,sight:149,delay:.65,followUp:.55,element:'spark'},
      'A second dive comes from behind. Stay alert for the second warning after you evade the first.'),
    beast('sky-warden','Sky warden','knight','mossguard','#fffacf','#607abb',282,29,'Falling stars',
      {crest:'wings',radius:28,range:129,followUp:.78,element:'frost'},
      'The warden marks your feet twice. Every other pair of hits also shatters stars on either side.'),
    beast('blizzard-wolf','Blizzard wolf','wolf','reedstalker','#d3fbff','#4274aa',232,28,'Winter hunt',
      {delay:.68,range:125,radius:30,followUp:.56,speed:312,element:'frost'},
      'Watch the cold blue mane. The wolf springs twice if you stay too close.'),
    beast('dawn-deer','Dawn deer','deer','tuskboar','#fff899','#7771ad',258,29,'Dawn procession',
      {range:121,speed:322,overshoot:62,delay:.86,element:'spark'},
      'The bright horns sweep far beyond the first target. Step behind high rocks before the deer lowers them.')
  ],[
    beast('bone-drake','Bone drake','drake','duskwing','#fff1c0','#825996',240,26,'Pale fire',
      {crest:'bone',bolt:191,delay:.78,spread:.26,wideFan:true,followSpread:.43,element:'fire'},
      'A wide fan of pale sparks precedes a second volley. Keep a clear route away from the wings.'),
    beast('void-widow','Void widow','spider','mossguard','#fa97ff','#6638a2',264,28,'Night lattice',
      {crest:'void',radius:24,cross:true,flanks:{offset:49,radius:26},delay:.96,element:'spark'},
      'Luminous silk forms a cross around you. Run for the dark corners before the threads snap.'),
    beast('grief-wyrm','Grief wyrm','wyrm','demon','#9bf5f9','#346795',298,31,'Undertow',
      {crest:'ghost',speed:315,range:128,aftershock:56,followUp:.85,element:'frost'},
      'Bait a charge behind a tree. In open country the wyrm unleashes a blue shock wave after it passes.'),
    beast('choir-ghost','Choir ghost','ghost','wraith','#f7b3fe','#7440af',238,28,'Broken hymn',
      {radial:10,delay:.78,bolt:156,element:'spark'},
      'The choir ghost rises to release ten notes. Weave between the dotted paths and move in when the music stops.'),
    beast('dusk-demon','Dusk demon','fiend','mossguard','#f786ac','#663067',384,35,'Velvet eclipse',
      {cross:true,flanks:{offset:50,radius:25},delay:1.18,radius:31,range:118,element:'fire'},
      'Five circles form a cross when the demon raises its wings. Run diagonally until the ground goes quiet.')
  ]
]

// Small local packs leave room for the old residents. Other
// habitats can reuse a species without copying or modifying its statistics.
for(const [r,species] of wildlife.entries())species.push(...roaming[r])
const [b,c,h,n]=wildlife
const packs=[
  {forest:[b[0],b[10],b[13]],rainforest:[b[1],b[2],b[18]],elfwood:[b[3],b[4],b[17]],tundra:[b[5],b[6],b[13]],
    desert:[b[8],b[9],b[16]],meadow:[b[12],b[14],b[0]],highlands:[b[10],b[5],b[15]],wetlands:[b[7],b[1]],
    coast:[b[7],b[6],b[12]],cave:[b[11],b[0],b[16]],dungeon:[b[11],b[4],b[17]],quarry:[b[11],b[8],b[15]],ruins:[b[3],b[10],b[16]]},
  {badlands:[c[0],c[8],c[9]],highlands:[c[1],c[3],c[12]],desert:[c[6],c[7],c[13]],obsidian:[c[2],c[3],c[10]],
    sulfur:[c[4],c[5],c[11]],forest:[c[0],c[4]],wetlands:[c[5],c[8]],coast:[c[6],c[1]],
    cave:[c[0],c[7],c[13]],dungeon:[c[2],c[1],c[10]],quarry:[c[2],c[0],c[12]],ruins:[c[3],c[8],c[9]]},
  {tundra:[h[0],h[1],h[4]],highlands:[h[2],h[0],h[5]],meadow:[h[1],h[3],h[5]],forest:[h[1],h[2],h[4]],
    coast:[h[2],h[3]],wetlands:[h[1],h[2]],dungeon:[h[2],h[3]],cave:[h[0],h[3]]},
  {forest:[n[0],n[1],n[3]],wetlands:[n[1],n[2],n[3]],badlands:[n[0],n[2],n[4]],highlands:[n[1],n[0],n[4]],
    tundra:[n[2],n[1]],coast:[n[0],n[2]],dungeon:[n[0],n[2]],cave:[n[1],n[2]]}
]

export function localPack(z){
  const local=packs[z.r]
  if(!local||z.continent===false)return []
  if(!z.r&&Math.hypot(z.i,z.j)<=2&&!z.inside)return []
  if(z.depth||z.inside)return local[z.depth?'cave':z.inside]||[]
  return local[z.type]??local[z.biome]??[]
}

export function ranges(r,e){
  if(e.shore)return 'Beaches and offshore islands'
  if(e.biome)return e.biome+' patrols'
  if(e.shape==='roamer')return ['3–5','5–8','8–12','12+'][e.tier]+' regions from landing'
  return Object.keys(packs[r]).filter(k=>packs[r][k].includes(e)).join(', ')
}

// Each survey habitat has a resident in addition to the planet's two
// widespread species. Borrow a combat pattern and its animated skeleton
// together so the warning, dodge window and field notes always agree.
const residents=[
  {coast:['Surf kite','storm-roc','Breaker dive'],forest:['Mangrove stalker','rain-jaguar','Branchfall'],
    wetlands:['Coral toad','mire-toad','Reef splash']},
  {tundra:['Glacier mammoth','ice-mammoth','Shelf collapse'],highlands:['Rime owl','pine-owl','Ice needles'],
    forest:['Snowpine wolf','blizzard-wolf','Frostbite']},
  {desert:['Amber scorpion','dune-scorpion','Sand barb'],badlands:['Siege bull','obsidian-bull','Battering rush'],
    coast:['Salt corsair','brass-goblin','Grapeshot']},
  {badlands:['Kiln drake','cinder-drake','Slag spray'],highlands:['Crater giant','ash-giant','Venting fissure'],
    desert:['Glass wyrm','sand-wyrm','Kiln pit']},
  {tundra:['Prism wolf','blizzard-wolf','Shard leap'],highlands:['Geode rammer','ice-mammoth','Crystal break'],
    coast:['Opal owl','pine-owl','Glass feathers']},
  {forest:['Bellwood hart','flower-deer','Chiming rush'],meadow:['Thistle fox','orchard-fox','Thornstep'],
    wetlands:['Reed mantis','jade-mantis','Reed shear']},
  {wetlands:['Lotus hopper','mire-toad','Monsoon drop'],forest:['Pomelo dragon','vine-dragon','Orchard squall'],
    meadow:['Nectar weaver','orchard-spider','Honey threads']},
  {wetlands:['Filter toad','fume-toad','Gas pocket'],coast:['Mirage wisp','lantern-ghost','False reflection'],
    highlands:['Vapour wasp','sulfur-wasp','Twin vapour trails']},
  {highlands:['Chalk troll','slag-troll','Quarry blast'],tundra:['Ivory wolf','timber-wolf','Pale rush'],
    coast:['Pillar roc','storm-roc','Gravity dive']},
  {forest:['Hollow widow','void-widow','Black trellis'],wetlands:['Echo wyrm','grief-wyrm','Lost current'],
    badlands:['Hush drake','bone-drake','Silent cinders']},
  {desert:['Helio wyrm','sand-wyrm','Brine sink'],badlands:['Sunplate scorpion','iron-scorpion','Salt volley'],
    highlands:['Corona kite','brass-kite','Daybreak dive']},
  {badlands:['Powder hound','slag-hound','Flint rush'],wetlands:['Delta ambusher','jade-mantis','Rush cutter'],
    highlands:['Copper sentinel','sky-warden','Battery marks'],coast:['Sluice wyrm','grief-wyrm','Riptide']},
  {wetlands:['Marsh chorister','choir-ghost','Lantern round'],forest:['Wick spider','coal-spider','Spark wheel'],
    coast:['Shore revenant','lantern-ghost','Beacon lights']},
  {meadow:['Pennant knight','antler-knight','Banner charge'],desert:['Saffron adder','sand-wyrm','Sand trap'],
    highlands:['Saddle hawk','brass-kite','Ridge dive']},
  {coast:['Trench wyrm','grief-wyrm','Abyssal surge'],wetlands:['Pearl widow','cave-widow','Reef ambush'],
    highlands:['Midnight roc','storm-roc','Moon dive']},
  {obsidian:['Glass tower bull','obsidian-bull','Rail charge'],wetlands:['Static toad','mire-toad','Short circuit'],
    highlands:['Relay knight','sky-warden','Signal drop'],forest:['Wire spider','orchard-spider','Live wires']}
]
const templates=new Map(wildlife.flat().map(e=>[e.id,e]))
export const surveySpecies=residents.map((zones,i)=>Object.fromEntries(Object.entries(zones).map(([biome,[name,id,attack]])=>{
  const e=templates.get(id),world=i+4,markings=roaming[world][0]
  return [biome,{...e,id:'patrol-'+i+'-'+biome,world,biome,name,attack,shade:markings.shade,
    hp:Math.round(e.hp*.8),damage:Math.round(e.damage*.86)}]
})))
// Existing indices still address the original illustrations.
export const bestiary=wildlife.concat(roaming.slice(4).map((pack,i)=>[...pack,...Object.values(surveySpecies[i])]))
  .map((pack,i)=>[...pack,...shoreSpecies[i]])

// The shield only closes during the visible attack warning. Counterattacks,
// attacks during recovery and spells pass it without a permanent damage tax.
export function braceDamage(enemy,force,style){
  const guard=enemy.native?.brace
  if(!guard||enemy.state!=='windup'||enemy.stunned>0||style==='staff')return force
  return Math.max(1,Math.round(force*(1-guard)))
}
