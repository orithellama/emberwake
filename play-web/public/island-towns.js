// A charter for each of the four seafaring peoples. The same data
// supplies the directory, local government, traders and residents.
export const islandTowns={
  goblin:{
    name:'Rivetwick',people:'Goblin city',shop:'Second Spark',role:'Salvage & repairs',ruler:'Dockmaster Pex',
    army:'Hook Guard',faith:'Shrine of the Spark',custom:'Every wreck belongs to the crew that brings its survivors home.',
    law:'Give broken tools to the apprentices.',goods:{parts:4,ore:3},price:34,store:'guild',
    names:['Pex','Rattle','Nib','Vix','Kip','Crank','Pock','Glim','Zig','Spoke','Tack','Chit'],
    houses:['Cog','Tinhand','Brasscap','Redbolt'],work:['Lens grinder','Wrecker','Net mender','Powder runner','Tinker','Diver','Riveter'],
    story:'The first hull came ashore in pieces. We built houses from the ribs, a bridge from its mast and a bell from the last good propeller. Hear it twice? Someone needs a tow.'
  },
  elf:{
    name:'Silverbough',people:'Elven city',shop:'The Bowyer’s Loft',role:'Fletching & remedies',ruler:'Keeper Ilwen',
    army:'Leafwardens',faith:'Grove of the New Moon',custom:'Plant a sapling for each bow you cut.',
    law:'Leave the first fruit for the birds.',goods:{quiver:3,manaPotion:1},price:45,store:'library',
    names:['Ilwen','Aster','Reed','Fara','Orin','Nessa','Meren','Vela','Aris','Edda','Linn','Soren'],
    houses:['Underleaf','Starling','Hazel','Dewfall'],work:['Bowyer','Reed pilot','Seed keeper','Grove scout','Healer','Scribe','Luthier'],
    story:'Our oldest tree grew from a seed caught in a sailor’s coat. Every home keeps a cutting. At the new moon we trade them across the water.'
  },
  troll:{
    name:'Boulderby',people:'Troll city',shop:'Three Hammers',role:'Masonry & metalwork',ruler:'Elder Grunn',
    army:'Breakwater Watch',faith:'Hall of Echoes',custom:'Each household carries one stone to the breakwater every spring.',
    law:'No quarrying beneath a home.',goods:{ore:5,planks:2},price:38,store:'chapel',
    names:['Grunn','Moss','Borra','Flint','Hobb','Greta','Knoll','Droth','Rusk','Dalla','Orr','Keld'],
    houses:['Granite','Longstep','Clayfoot','Crag'],work:['Stone carver','Pier builder','Lichen farmer','Wall keeper','Mason','Quarry hand','Drummer'],
    story:'Grandmother heard the tide cracking the cliff. She moved the village inland one house at a time. The little stones you see in the square mark the houses she saved.'
  },
  tidekin:{
    name:'Conchwater',people:'Tidekin city',shop:'Blue Lantern',role:'Outfitting & provisions',ruler:'Pilot Nami',
    army:'Lantern Fleet',faith:'House of the Returning Tide',custom:'Keep a lamp burning for the last boat out.',
    law:'A castaway eats before the captain.',goods:{bait:5,rations:3},price:30,store:'bakery',
    names:['Nami','Shell','Tavi','Finn','Sula','Kelp','Lio','Neri','Ona','Bree','Venn','Ari'],
    houses:['Reef','Deepwater','Pearl','Whitecap'],work:['Pearl cutter','Pilot','Reef gardener','Buoy keeper','Sailmaker','Net caster','Shell singer'],
    story:'A white light means safe water. A blue light means a berth and a hot meal. When fog takes the lights we blow conches from the rooftops to call the boats in.'
  }
}
const peoples=Object.keys(islandTowns)
export function cityIsland(index,k){
  if(k%3!==0)return
  const folk=peoples[(k/3+index)%4],city=islandTowns[folk]
  return {folk,people:city.people,name:city.name}
}
