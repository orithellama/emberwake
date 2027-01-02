import {islandTowns} from './island-towns.js'
// Charters occupy existing outpost lots. The climate determines the
// architecture, trade and civic customs even on a far survey planet.
// Keep three quarters of historic relay lots as small outposts so that
// protected city land and a viable wilderness coexist on every world.
export const charterCity=z=>z.continent&&z.type==='outpost'&&(z.seed&3)===1
const codes={
  meadow:['Honey Barley Cider Mill Lark Briar Butter Wheat','Grain exchange','Reeve','Sheaf Hall','Seed grain must be held for spring.',{seed:5,rations:3},17,'bakery','fountain'],
  forest:['Hazel Aspen Linden Moss Rowan Pine Yew Ivy','Archery school','Forester','Longbow Lodge','Leave one branch in three uncut.',{quiver:2,wood:2},20,'guild','statue'],
  rainforest:['Kapok Orchid Tiger Jade Pepper Fern Banyan Lotus','Medicine & poisons','Healer','Viper House','Carry antidote with every vial of venom.',{potion:2,bait:2},32,'chapel','well'],
  elfwood:['Veil Moon Moth Dusky Thorn Night Silk Wisp','Silk & enchantments','Oracle','Veiled Spindle','Cover the looms at moonrise.',{essence:2,ward:1},32,'library','fountain'],
  desert:['Amber Palm Sun Mirage Gold Copper Jackal Saffron','Caravans & tomb guides','Emir','Scarab Vault','Water must be free at the city well.',{chart:1,rations:3},22,'guild','well'],
  tundra:['Frost Rime Snow Winter Wolf Bear Birch Ice','Ice keep & hunting','Jarl','White Antler','Take no game at a wintering ground.',{hide:2,bait:3},22,'tower','statue'],
  highlands:['Sky Eagle Crag Cairn Granite Cloud Ram Goat','Mountain patrols','Castellan','High Pass','Travellers share their rope on the pass.',{ward:2,rations:2},24,'tower','statue'],
  coast:['Gull Salt Shell Coral Wave Pearl Tide Herring','Shipwrights','Admiral','Beacon Quay','Wreck salvage belongs to the lifeboat crew.',{parts:2,planks:4},26,'guild','fountain'],
  wetlands:['Reed Willow Fen Heron Lily Sedge Marsh Crane','River pilots','Keeper','Lantern Ferry','The last boat waits for the sick.',{flower:2,manaPotion:1},26,'chapel','well'],
  badlands:['Ember Iron Coal Ash Cinder Fire Anvil Copper','Volcanic smithing','Forgemaster','Red Anvil','Quench all iron before crossing the plaza.',{parts:3,ore:2},33,'forge','statue'],
  obsidian:['Glass Prism Mirror Onyx Shard Raven Violet Flint','Lens cutters','Warden','Black Mirror','Travellers must sheath their glass blades.',{crystal:2,focus:2},41,'library','statue'],
  sulfur:['Steam Brass Brimstone Salt Yellow Flare Smelt Smoke','Distilleries','Master','Brass Still','No open flames near the vents.',{manaPotion:2,shroom:2},40,'forge','well']
}
const stems='Alder Bell Blue Broad Bright Clear Deep East Elder Fair Far Fox Grey Green High Iron King Long Low New North Old Red Silver South Star Still Stone Swift Tall West White'.split(' ')
const endings='bank borough bridge bury crest croft dale fall field ford gate hall haven hill hold keep march market mere point reach ridge rise run stead vale view watch well wick wood worth'.split(' ')
export function charterName(z){
  const [roots]=codes[z.biome]||codes.meadow
  const n=z.seed>>>0
  return stems[n>>2&31]+' '+roots.split(' ')[n>>7&7]+endings[n>>10&31]
}

const historic={
  Petalport:['King Orren','Royal bank & diplomacy','Crown Exchange',{chart:2,focus:2},32,'Foreign envoys have safe conduct.'],
  Qasra:['Emira Layla','Desert trade, thieves & tombs','Jackal Bazaar',{chart:1,crystal:1,bait:2},35,'Declare tomb finds before leaving the bazaar.'],
  Rimeholt:['Jarl Astrid','Northern fortress & hunting','Icewall Armoury',{hide:3,ward:2},38,'All hunters owe hides to the winter watch.'],
  Aldermere:['Ranger Iven','Forest archery','Seven Bows',{quiver:4,focus:1},34,'Arrows may be loosed only at the butts.'],
  Tamara:['Matron Suri','Jungle medicine & poisons','Orchid Apothecary',{potion:2,manaPotion:1,bait:2},47,'Keep an antidote for every poison.'],
  'Furnace Row':[null,'Volcanic smithing','Magma Forge',{parts:4,ore:3,ward:1},58,'All slag must be returned to the furnace.']
}
export function charterStyle(biome){
  const [,,,,,,,shop,monument]=codes[biome]||codes.meadow
  return {shop,monument}
}
export function charter(z,name,c){
  if(z.folk){
    const {ruler,role,shop,goods,price,law}=islandTowns[z.folk]
    return {name,ruler,role,shop,goods,price,law,tax:3+(z.seed>>>12)%11}
  }
  const [,role,title,shop,law,goods,price]=codes[z.biome]||codes.meadow
  const [king,office,stall,items,cost,edict]=historic[name]||[]
  const personal=c.names[(z.seed>>>9)%c.names.length]+' '+c.houses[(z.seed>>>16)%c.houses.length]
  return {name,ruler:king||title+' '+personal,role:office||role,shop:stall||shop,law:edict||law,
    goods:items||goods,price:cost||price,tax:3+(z.seed>>>12)%11}
}
