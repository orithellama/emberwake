import {worlds} from './lore.js'
import {surveys} from './starfields.js'

// The first 16 item IDs already exist in saves, bank deposits and ground loot.
// Append groups of four, always ordered common through legendary.
export const fishGuide = [
  ['Pollen minnow', 8, 'A shoal can turn a pond the color of honey.'],
  ['Orchard perch', 19, 'It waits under low branches for fallen fruit.'],
  ['Ribbon koi', 34, 'Two golden fins trail behind it like a very long scarf.'],
  ['Postmaster pike', 67, 'Carried a letter all the way upstream in its teeth.'],
  ['Kiln goby', 11, 'It sleeps on a pillow of warm stone.'],
  ['Pepper bream', 23, 'Sparks fly from its gills when it sneezes.'],
  ['Scoria eel', 53, 'Smiths used to mistake its eggs for hot coals.'],
  ['Ironjaw gar', 87, 'One bite left a permanent dent in the town bell.'],
  ['Cloud dace', 13, 'Its scales hold a drop of the morning sky.'],
  ['Halo trout', 29, 'A ring of light hangs above its dorsal fin.'],
  ['Kite ray', 52, 'Angels taught it to glide between pools.'],
  ['Cathedral sturgeon', 95, 'It keeps time with the bells of Aureole.'],
  ['Wick smelt', 9, 'It glows just long enough to light a match.'],
  ['Hollow bass', 32, 'An echo bubbles up behind every fin stroke.'],
  ['Velvet angler', 44, 'Its lure looks exactly like a yellow kitchen window.'],
  ['Lowbell oarfish', 134, 'Thirty-one points of light run down its back.'],
]

export const shoals=worlds.map((world,i)=>({label:world.name+' · Landing pools',color:[2,4,8,9][i]}))
const habitat={}
function add(key,label,color,...fish){
  habitat[key]=shoals.length
  shoals.push({label,color,key})
  fishGuide.push(...fish)
}
add('forest','Forest streams',6,
  ['Acorn dace',9,'It hides acorns in the roots of drowned oaks.'],
  ['Mossback bass',27,'Moss on its back keeps its first clutch warm.'],
  ['Copperleaf koi',41,'Autumn leaves gather in its wake.'],
  ['Antler gar',95,'A branching crest catches drifting branches and builds a nest.'])
add('rainforest','Rainforest rivers',8,
  ['Parrot tetra',7,'Rain draws bright green schools into the open.'],
  ['Passionfruit barb',18,'Cracks fallen fruit with a single tooth.'],
  ['Orchid ray',44,'Two petal fins hide among floating flowers.'],
  ['Monsoon arapaima',172,'A breath at the surface sounds like distant thunder.'])
add('elfwood','Elven woods',11,
  ['Wish fry',5,'It mouths wishes dropped into the river.'],
  ['Harpfin',22,'Its fin threads hum in the current.'],
  ['Starpetal koi',48,'Its scales close like flowers at dawn.'],
  ['Silverveil oarfish',141,'Couriers once mistook its tail for moonlight on the trail.'])
add('tundra','Tundra pools',10,
  ['Ice needlefish',12,'It pokes tiny breathing holes through new ice.'],
  ['Snowbell char',29,'This pale char shelters at the edge of a snowdrift.'],
  ['Glacier skate',58,'Its wings rasp the underside of the ice.'],
  ['Aurora sturgeon',106,'Bands of light roll over its armor on winter nights.'])
add('desert','Desert oases',2,
  ['Dune pupfish',7,'Its eggs sleep in the sand between storms.'],
  ['Cactus puffer',16,'The spines smell faintly of prickly pear.'],
  ['Mirage eel',52,'It seems to swim just above the water.'],
  ['Sundial ray',86,'The oldest caravans set their clocks by its tail.'])
add('wetlands','Wetland shallows',6,
  ['Reed goby',8,'It nests inside a single hollow reed.'],
  ['Bog drum',33,'Its knock carries across the marsh.'],
  ['Lilyback puffer',24,'Small frogs mistake it for a lily pad.'],
  ['Fen lanternfish',64,'Its light guides stragglers through the evening fog.'])
add('coast','Coastal waters',8,
  ['Salt silverling',12,'A fast swimmer at the edge of the surf.'],
  ['Tidepool bream',25,'It carries empty shells to the high tide line.'],
  ['Breakwater skate',54,'It rides a wave without moving its fins.'],
  ['Gale marlin',145,'A tall fin cuts a channel through the whitecaps.'])
add('highlands','Highland rivers',10,
  ['Pebble loach',9,'It burrows under smooth stones.'],
  ['Cliff trout',30,'Its spring migration climbs the waterfalls.'],
  ['Quartz pike',67,'A glittering jaw lures curious fish.'],
  ['Summit steelhead',103,'It spawns where the snowmelt starts.'])
add('obsidian','Obsidian shelves',9,
  ['Glassfin',12,'Its scales are edged like flakes of glass.'],
  ['Shard bream',32,'It shelters between blades of volcanic rock.'],
  ['Razor skate',56,'It cuts a clean line through ash.'],
  ['Blackglass gar',129,'Its teeth return a hundred tiny reflections.'])
add('sulfur','Sulfur springs',2,
  ['Brimstone danio',8,'It darts between warm bubbles.'],
  ['Vapour puffer',20,'It blows rings of steam at rivals.'],
  ['Fumarole eel',64,'It threads the narrowest cracks around a vent.'],
  ['Crater angler',76,'The lure is as bright as molten metal.'])

// Survey names are stable even when a world has a procedurally named star.
const planet=(i,...data)=>add('planet'+i,surveys[i].type,...data)
planet(0,8,
  ['Anemone sprite',8,'It tucks itself between the stinging tentacles.'],
  ['Coral wrasse',20,'Its teeth keep the gardens of Brinehaven in trim.'],
  ['Pearl skate',47,'The shape of a pearl shows beneath each fin.'],
  ['Reef monarch',118,'A hundred smaller fish follow its golden crest.'])
planet(1,10,
  ['Rime darter',11,'It lives in warm water beneath the frost.'],
  ['Glasshouse char',30,'Feeds on fallen greenhouse leaves.'],
  ['Icicle pipefish',43,'A clear body makes it hard to spot beneath ice.'],
  ['Ringfall ray',108,'It rises as the shadow of the ice ring crosses the plain.'])
planet(2,7,
  ['Amber dace',10,'It feeds on insects trapped in resin.'],
  ['Shield perch',23,'Thick scales turn aside shrapnel.'],
  ['Sentinel gar',70,'It circles the trenches after dark.'],
  ['Siege drum',96,'The army uses its low boom as a marching beat.'])
planet(3,4,
  ['Cinder sprat',9,'Spits grit at anything that comes too close.'],
  ['Rivet catfish',30,'Its whiskers pick up vibrations from the foundry.'],
  ['Bellows puffer',28,'It draws warm water through its gills.'],
  ['Crucible eel',132,'It swims down into the heart of the caldera.'])
planet(4,11,
  ['Prism tetra',6,'The shoal splits light into a spectrum.'],
  ['Opal gourami',17,'Tiny mirrors cover its silk fins.'],
  ['Amethyst ray',50,'Its wings scatter purple light under the shelf.'],
  ['Spectrum sailfish',141,'The tail flashes every color of the ice.'])
planet(5,6,
  ['Chime darter',9,'Its scales clink in rushing water.'],
  ['Grove carp',32,'Its dark green back resembles a mossy log.'],
  ['Tuning fork eel',49,'Two tail tips hum against the roots.'],
  ['Choir bass',81,'One call can wake an entire grove.'])
planet(6,6,
  ['Raindrop guppy',5,'It swims in the rain above the fruit terraces.'],
  ['Pomelo bream',25,'It nibbles the pith of fallen fruit.'],
  ['Upstream kitefish',42,'Tall fins catch the midnight rain.'],
  ['Cloudburst koi',77,'Its eggs hatch as the first drops rise.'])
planet(7,6,
  ['Miasma minnow',9,'A silver bladder traps clean air.'],
  ['Violet puffer',20,'Its spikes condense the green vapour into dew.'],
  ['Echo angler',42,'Its reflection follows the lure a beat too late.'],
  ['Mirrorback ray',92,'You can see yesterday in a polished fin.'])
planet(8,10,
  ['Chalk tetra',5,'It leaves a pale streak in the shallows.'],
  ['Ivory barb',17,'A long white spine balances it in weak gravity.'],
  ['Pinnacle perch',29,'It leaps from pool to pool between the spires.'],
  ['Weightless skate',127,'Its wings cast a shadow across the quarry.'])
planet(9,9,
  ['Hush dace',10,'It swims without disturbing the surface.'],
  ['Whisper bass',28,'It repeats names from the hollow trees.'],
  ['Ghost pipefish',52,'A translucent body hides among the roots.'],
  ['Pilot angler',85,'A lost beacon blinks at the end of its lure.'])
planet(10,2,
  ['Saltflake goby',10,'It eats the crust at the edge of the brine.'],
  ['Helio puffer',22,'It grows round with the light of two suns.'],
  ['Sunspot skate',60,'Its black markings shade the fry underneath.'],
  ['Eclipse marlin',133,'It surfaces only when the suns align.'])
planet(11,5,
  ['Ironfiling fry',6,'A shoal turns as one toward magnetic north.'],
  ['Sluice loach',24,'It settles in the lee of the floodgates.'],
  ['Compass eel',57,'The tail points north even in a net.'],
  ['Red standard carp',104,'Its banner fin spreads across the delta.'])
planet(12,11,
  ['Glow barb',8,'It flashes when a parcel arrives.'],
  ['Heather perch',26,'Pollen clings to its purple fins.'],
  ['Letter lanternfish',42,'The lure pulses in the old courier code.'],
  ['Midnight oarfish',166,'A chain of lights swims through the moor.'])
planet(13,7,
  ['Saffron minnow',9,'Its yellow scales scent the shallows.'],
  ['Drummer bream',27,'It keeps pace with armies on the steppe.'],
  ['Pennant ray',60,'Scouts look for its fins when crossing rivers.'],
  ['Armistice sturgeon',121,'Twice the armies stopped to watch it pass.'])
planet(14,9,
  ['Ink sprat',11,'Its dark skin absorbs stray light.'],
  ['Abyssal lanternfish',21,'It guides little fish to the flooded city.'],
  ['Black sail eel',68,'Aether spines run along its back.'],
  ['Wingbone ray',137,'Its wings match the fossils buried beneath the reef.'])

planet(15,9,
  ['Packet fry',10,'Follows pulses through the copper spillways.'],
  ['Relay bream',23,'Its scales flash in time with the street signs.'],
  ['Firewall skate',65,'It can heat the canal water to a boil.'],
  ['Ghost signal koi',138,'It still answers calls from the first tower.'])

export function fishingGround(s,z){
  if(Number.isInteger(s.frontier))return habitat['planet'+s.frontier]??s.r
  if(z.type==='harbor'||s.inside)return s.r
  if(Object.hasOwn(habitat,z.biome))return habitat[z.biome]
  return s.r
}
