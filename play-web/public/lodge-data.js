// Stable keys are save data. Hunting contracts are tied to the accepting
// planet so that a job in a dangerous region cannot be finished at home.
export const contracts=[
  ['patrol',1,'The broken fence','Defeat wild enemies outdoors','Stay outside caves and vaults. Farm animals never count.',4,2],
  ['cave',6,'Lantern patrol','Clear cave creatures','Go inside a cave. The entrance can be marked on the map.',3,4],
  ['night',12,'Keep the lamps lit','Hunt creatures of the night','Look outdoors after dark for night hunters.',6,7],
  ['vault',20,'Behind the seal','Defeat vault sentries','Fight in a dungeon. Guardians have their own warrant.',4,10],
  ['veteran',32,'The old guard','Hunt veterans and elites','Look for veteran or elite enemies in the wild.',5,14],
  ['guardian',45,'Break the crown','Defeat a guardian','Defeat a dungeon boss or a lair chief. Rematches count.',1,17],
  ['elite',60,'Eyes in the brush','Take down elite enemies','Hunt elite packs in the wild. Ordinary veterans do not count.',6,22],
  ['lair',75,'Under the den','Defeat lair chiefs or deep sentinels','Hunt lair leaders on the four home planets. On any planet, defeat the sentinel on floor five of an expedition.',3,28],
  ['court',90,'Nine empty thrones','Defeat nine bosses','Lair chiefs and vault bosses count. Repeat a vault to continue.',9,40]
].map(([id,level,name,goal,hint,count,marks])=>({id,level,name,goal,hint,count,marks}))

const visit=(site,text)=>({kind:'visit',site,text})
const action=(kind,text,count=1)=>({kind,text,count})
const puzzle=(text,options,answer)=>({kind:'puzzle',text,options,answer})
export const stories=[
  {id:'lighthouse',world:0,name:'The keeper’s last watch',art:'fire',reward:'A lamp lens · +2 Fishing XP per catch and the Lantern cordial formula.',
    text:'A light is still blinking from the old river tower. Nell found the keeper’s empty coat on the steps. A trout scale is caught in the sleeve.',
    steps:[visit('village','Ask the ferryman at the village about the coat.'),action('catch','Catch two fish. A strand of copper turns up in the net.',2),
      visit('cave','Follow the copper wire inside the cave.'),
      puzzle('The lamp signals one flash, two, four, eight. The keeper has left a dial in the dark. Which notch comes next?',['Ten','Twelve','Sixteen'],2),
      visit('harbor','Bring the lit lamp to the landing.')],
    ending:'Nell hangs your lamp on the ferry. An old man climbs out from under its canvas. He had been guiding the boat from below all winter.'},
  {id:'steam',world:1,name:'The boiler on platform six',art:'ore',reward:'A pressure gauge · +3 Mining XP per vein and the Boiler rivets formula.',
    text:'Every time the last train departs, one passenger disappears from the manifest. The stationmaster insists there is no platform six.',
    steps:[visit('city','Inspect the departure board in the city.'),action('ore','Mine three samples of stone to expose the buried rail.',3),
      puzzle('Carriage 2 weighs 7 tons. Carriage 4 weighs 9 tons. The lift must carry exactly 16 tons. Which carriages do you load?',['2 and 4','2 alone','4 alone'],0),
      visit('dungeon','Enter the vault through the buried station.'),action('vault','Defeat three sentries on the platform.',3),visit('city','Take the hidden passenger list to the stationmaster.')],
    ending:'The missing passengers were furnace workers. The stationmaster prints their names on every timetable, then hands you her pressure gauge.'},
  {id:'song',world:2,name:'The silent orchard',art:'axe',reward:'A tuning fork · +3 Woodcutting XP per tree and the Singing arrows formula.',
    text:'A musician offers you a silent bell. The metal is sound. The clapper was cut from a tree that no longer remembers the wind.',
    steps:[action('tree','Fell three trees for strips of resonant bark.',3),visit('village','Take the strips to the village choir.'),
      puzzle('The bells speak in reverse. You hear high, high, low. Which sequence did the choir play?',['High, low, high','Low, high, high','Low, low, high'],1),
      action('night','Drive off two night hunters drawn to the song.',2),visit('harbor','Hang the restored bell at the landing.')],
    ending:'A bell rings from the orchard across the valley. One by one the other trees answer. The musician keeps the bell and gives you his fork.'},
  {id:'midnight',world:3,name:'One seat on the ferry',art:'moon',reward:'The ferryman’s seal · +2 marks per warrant and the Last fare formula.',
    text:'The ferryman has received a ticket in his own handwriting, dated tomorrow. His boat has a single empty seat.',
    steps:[visit('cave','Search inside the cave for the ticket punch.'),action('cave','Defeat the three creatures guarding the punch.',3),
      puzzle('The ticket says “I lose a minute for every hour I work.” At noon the clock is correct. What will it show four hours later?',['4:04','4:00','3:56'],2),
      action('guardian','Defeat a guardian to claim its passage.'),visit('village','Show the punched ticket to the ferryman at the village.')],
    ending:'The ferryman finally sits down. His apprentice takes the oars for the first time. You keep the seal and the fare.'}
]

export const pets=[
  {kind:'briarling',name:'Bramble',title:'Briarling',trait:'Gentle',work:'Heals 6 HP every 25 seconds when injured.',colors:['#325745','#59a752','#99da62','#d8f786','#fffbc5']},
  {kind:'furnaceling',name:'Cork',title:'Furnace imp',trait:'Fierce',work:'Pounces for 8 damage. Leaves the final blow for you.',colors:['#8e2c44','#bc5226','#f6972d','#ffdc65','#ffe8e2']},
  {kind:'nimbusling',name:'Chime',title:'Nimbus spirit',trait:'Restless',work:'Restores 8 stamina every 12 seconds while winded.',colors:['#3c3f90','#6f80c8','#74deed','#cfefff','#fff789']},
  {kind:'veilling',name:'Ebb',title:'Veil spirit',trait:'Gentle',work:'Restores 6 mana every 20 seconds after casting.',colors:['#522d71','#8046b9','#c284fa','#f9abcb','#f7f6ff']}
]

export const disciplines={
  woodcutting:['Grain print','Fell trees','axe'],
  mining:['Core sample','Mine a vein','ore'],
  fishing:['Pearl scale','Catch a fish','fish'],
  herbalism:['Spore print','Gather a flower or mushroom','flower']
}
export const studyRanks=[[12,8],[30,6],[45,4],[65,3],[85,2],[99,1]]

// Specimens are bound to a field notebook. Studying a tree or a vein never
// alters its one-unit output or deposits a second item in the backpack.
export const patterns=[]
function pattern(skill,level,name,cost,gain,notes=0,story){
  patterns.push({skill,level,name,cost,gain,notes,story,id:skill+level})
}
pattern('woodcutting',18,'Seasoned beams',{wood:2},{planks:14},1)
pattern('woodcutting',36,'Horn bows',{wood:3,hide:1},{quiver:8},2)
pattern('woodcutting',55,'Ship frames',{wood:4,parts:1},{planks:45,parts:5},3)
pattern('woodcutting',76,'Hollow mast',{wood:6,crystal:2},{chart:6,planks:60},4)
pattern('woodcutting',95,'Royal arrow chest',{wood:8,hide:3},{quiver:45,focus:30},6)
pattern('mining',18,'Geode split',{ore:2},{crystal:4},1)
pattern('mining',36,'Smoked ingots',{ore:3,wood:1},{ironBar:5,copperBar:5},2)
pattern('mining',55,'Crystal lattice',{ore:4,crystal:1},{ward:10},3)
pattern('mining',76,'Siege plating',{ore:6,ironBar:2},{parts:30,ward:8},4)
pattern('mining',95,'Crown vault',{ore:8,copperBar:3},{crystal:40,ward:35},6)
pattern('fishing',18,'Scented lure',{shroom:1},{bait:8},1)
pattern('fishing',36,'Reef meal',{flower:2},{rations:14,potion:3},2)
pattern('fishing',55,'Prism oil',{flower:3,crystal:1},{manaPotion:8},3)
pattern('fishing',76,'Deepwater lines',{wood:5,hide:1},{bait:35,rations:32},4)
pattern('fishing',95,'Drowned treasure',{crystal:4,ore:6},{essence:24,chart:15},6)
pattern('herbalism',18,'Wound dressing',{flower:2},{potion:5},1)
pattern('herbalism',36,'Spore tea',{shroom:3},{manaPotion:5},2)
pattern('herbalism',55,'Redroot poultice',{flower:4},{potion:16,ward:4},3)
pattern('herbalism',76,'Guard incense',{shroom:5,crystal:2},{ward:20},4)
pattern('herbalism',95,'Orchard feast',{flower:6,shroom:6},{rations:50,potion:28,manaPotion:18},6)
pattern('alchemy',3,'Lantern cordial',{flower:1,shroom:1},{manaPotion:2},0,'lighthouse')
pattern('engineering',5,'Boiler rivets',{ore:2},{parts:8},0,'steam')
pattern('archery',7,'Singing arrows',{wood:1,crystal:1},{quiver:6},0,'song')
pattern('summoning',10,'Last fare',{flower:2,crystal:2},{essence:6,ward:4},0,'midnight')
