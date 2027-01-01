// Append-only save IDs. The twelve seals are independent of the story flags.
// Gear continues to use the legendary art base, with its own rune and rarity.
const shapes={
  sword:['Sword','sword','Swordsmanship','attack'],staff:['Staff','staff','Magic','magic'],
  bow:['Bow','bow','Archery','bow'],gun:['Gun','gun','Marksmanship','gun'],
  wand:['Wand','staff','Magic','magic'],crossbow:['Crossbow','bow','Archery','bow']
}
const seals=[
  ['The Forgotten King','knight',8500,65,10,'Royal catacombs','#ffe08c',
    'A King Without a Face','Someone chipped the face from every coin in Petalport. Press one against the grave and listen for the hammer.',
    'Save your special for the crown. Stop hitting Mirror guard, then step past the paired lances.',
    ['Thunderlord’s Hammer','sword',80,1,'Lightning arcs to two nearby enemies.','Thunderclap','Stun the circle for 3 seconds.'],
    ['city','Take a rubbing of the royal coin','Stand in the open city square on Bloomreach and press Take rubbing in this journal.',0],
    ['smelt','Cast a funeral bell','Bring 6 Star ore and 3 Aether to this page.',{ore:6,crystal:3}]],
  ['Queen of Webs','brood',12000,75,13,'The Silk Nursery','#dcff90',
    'A Thread of Midnight','The queen weaves her prisoners into the nursery walls. A child has knotted a map in the silk.',
    'Move diagonally out of the silk, then kill every hatchling before shattering a seal.',
    ['Eclipse Daggers','sword',85,9,'Deal 35% more damage from behind.','Shadow Dance','Six rapid cuts split between nearby foes.'],
    ['hunt','Cut six living threads','Kill 6 monsters in any cave, vault or buried road.',6],
    ['bind','Stitch a decoy','Spend 4 Hide from the workshop and 5 Heartwood.',{hide:4,wood:5}]],
  ['Elder Frost Giant','mammoth',18000,95,16,'The Cold Stair','#80e9ff',
    'The Last Warm Stone','A glacier has grown around the village stove. The giant on the other side is trying to warm his hands.',
    'Dodge across the tusk charge and stay close inside Ice shelf. Break his seals from within 52 px.',
    ['Frostmourner','staff',80,6,'Ice slows enemies for 4 seconds.','Absolute Zero','Freeze nearby enemies for 5 seconds.'],
    ['kit','Sew a fleece cloak','Craft a fleece cloak in Survival → Kit. Keep the cloak.','cloak'],
    ['parry','Ring the frozen bell','Perfectly parry 3 enemy attacks. Face the enemy and press R just before impact.',3]],
  ['The Drowned Emperor','leviathan',24000,110,19,'The Sunken Choir','#56ffe4',
    'Salt in the Crown','A choir still sings below the shipping lane. Read the names of the drowned to silence its emperor.',
    'Run out of Undertow and dodge across High water. Break the seal between waves.',
    ['Spear of the First Sun','sword',92,7,'Sunlight doubles your normal melee reach.','Solar Lance','A long piercing strike burns up to 8 foes.'],
    ['ocean','Dive for the choir list','Get a diving suit or submarine. Visit the cave on the Reef channels planet and decode the list here.',0],
    ['depth','Recover the coral crown','Clear a buried road through floor B5, including every enemy and champion.',1]],
  ['Varkhul, Lord of Hell','maw',35000,140,22,'The Ash Crown','#ff8059',
    'The Crown Beneath the Ashes','The cinders of a whole city still burn under Furnace Row. Nell hid one spark where the rebels would find it.',
    'Avoid the lava lanes. Use water or ice magic on a raised seal, then land your special while the core is blue.',
    ['Hellfire Blade','sword',90,4,'Each hit builds infernal burn up to five stacks.','Hell’s Gate','Split the floor and ignite the circle.'],
    ['city','Find the rebel spark','Stand outside in Cinderdeep’s capital and uncover the spark here.',1],
    ['kit','Make a heat mantle','Craft the heat mantle in Survival → Kit. Keep it for infernal fire.','mantle'],
    ['special','Break the chains','Hit monsters with 12 special attacks. Each impact counts.',12]],
  ['The Angel Who Fell','heron',42000,155,25,'The Broken Heavens','#fff49d',
    'A Feather Too Heavy','The archer who shot down heaven left a confession in the wind. Read it aloud at the court that sentenced her.',
    'Fight the wind and sidestep lightning. Strike her crown with a special while no attack is winding up.',
    ['Gods’ Bow','bow',90,8,'Arrows split to strike two additional foes.','Judgment','Rain light on up to 10 enemies.'],
    ['city','Read the confession','Open this journal in Highmere’s capital, outdoors.',2],
    ['bow','Thread the sky','Land 20 bow or crossbow impacts. Guns will not count.',20]],
  ['Mother of Dragons','dragon',48000,170,28,'Dragonbone Valley','#ffc35e',
    'One Surviving Egg','A blacksmith is selling crosses cut from the bones of missing riders. Follow his trail into the nesting ground.',
    'Dodge the fan. Break seals only on the ground. Her dive marks the end of a flight.',
    ['Dragonbone Crossbow','crossbow',85,3,'Bolts deal 30% extra damage against plated targets.','Dragon’s Breath','Exploding bolts burn a cluster of enemies.'],
    ['depth','Find the bone mill','Earn two new B5 clears. Full rematches count.',2],
    ['bind','Mend a dragon egg','Spend 12 Aether and 6 Star ore.',{crystal:12,ore:6}]],
  ['The Blood Queen','sable',55000,180,31,'Crimson Palace','#ff7cad',
    'The Red Banquet','The queen drinks the years her subjects would have lived. Only a guest carrying a stolen invitation can approach.',
    'Wait out Mirror and escape the remembered cross. Use a special when her counter is down.',
    ['Blood Queen’s Wand','wand',88,10,'When mana runs out, spend health on spells without taking a fatal hit.','Blood Pact','Trade up to 30 HP for a devastating strike.'],
    ['hunt','Recover the invitations','Defeat 20 underground enemies.',20],
    ['brew','Set an extra place','Hand over 10 Tonics and 5 Glowshrooms.',{potion:10,shroom:5}]],
  ['Machine God 001','executioner',65000,200,34,'Relay Zero','#63f6ff',
    'Project Lazarus','One of the machine passengers knows your name. Its voiceprint matches a message from Nell.',
    'Move off the projected grid and out of the EMP circle. EMP jams specials, so keep moving.',
    ['Starbreaker','gun',99,11,'Rounds slow targets with a gravity field.','Orbital Strike','Call down charged blasts on up to 6 targets.'],
    ['city','Read the stolen keycard','Open this journal outdoors in Gridspire, Neon Meridian.',15],
    ['bind','Build a voice filter','Spend 10 Parts from the workshop and 8 Aether.',{parts:10,crystal:8}],
    ['gun','Silence the relay','Land 30 gun hits in combat.',30]],
  ['The Keeper of Souls','eater',75000,220,37,'The Seven Graves','#d7a0ff',
    'The Seven Names of Death','Seven kingdoms erased the name of Death. The shipping registers still carry the weight of seven empty coffins.',
    'Light a lantern in Survival before firing your special. The bell follows your previous positions.',
    ['Staff of Death','staff',85,9,'Drain 8% of the damage you deal as health.','Soul Harvest','Three spirits strike your victim in succession.'],
    ['cave','Translate the seventh register','Stand inside the story cave on The Hush and trace the names here.',3],
    ['kit','Craft a Soul Lantern','Fit a lantern in Survival → Kit. The names turn its flame violet.','lantern'],
    ['vault','Read the seven graves','Earn 7 new full vault clears. Rematches count.',7]],
  ['The World Eater','stag',120000,280,40,'The Dead Orchard','#b7f59a',
    'The Orchard at the End','Something has eaten the planet below the orchard. Its roots reach down into empty sky.',
    'Interrupt Green spring or it will heal. Break the seals within 52 px of the roots.',
    ['Voidwalker Scythe','sword',95,11,'Sweep two more foes with a normal cut.','Gravity Collapse','Drag monsters toward you and cleave the circle.'],
    ['seals','Recover eight royal seals','Win against 8 different Thrones. Previous wins count.',8],
    ['depth','Descend to the last root','Complete 3 new buried roads. Rematches count.',3]],
  ['The Nameless God','bandit',250000,350,45,'Outside Known Space','#fff1c4',
    'The Last Empty Chair','The god who founded the court gave away his name to escape judgment. His judges left you their chairs.',
    'Kill the summoned guards. Cross the charge lane, then use a special during recovery.',
    ['Eye of Eternity','staff',99,7,'Every fourth spell echoes for half damage.','Time Fracture','Slow and stun the entire group for 6 seconds.'],
    ['seals','Convene the full court','Win against all 11 other Thrones.',11],
    ['parry','Refuse the final decree','Perfectly parry 10 attacks with R.',10]]
]
export const thrones=seals.map(([name,form,hp,hit,level,zone,color,quest,story,tactic,gear,...steps],id)=>({
  id,name,form,hp,hit,level,zone,color,quest,story,tactic,weapon:7204+id,icon:gear[1],
  steps:steps.map(([kind,text,guide,value])=>({kind,text,guide,value}))
}))
const finale=['The Last Word','gun',90,5,'Every seventh round deals triple damage.','Execution','Three shots slam into a single target.']
export const mythicGear=[...seals.map(row=>row[10]),finale].map(([name,slot,need,material,passive,special,effect],i)=>{
  const [type,mastery,skill,stat]=shapes[slot],source=thrones[i]?.name||'The Thirteenth Throne'
  return Object.freeze({id:7204+i,mythic:true,source,need,mastery,skill,slot,name,type,passive,special,effect,
    material,realm:Math.floor(material/3),icon:slot,level:thrones[i]?.level||45,tier:4,rune:13+i%3,
    rarity:'Mythic',color:thrones[i]?.color||'#ffcf79',bonus:{[stat]:32+2*i}})
})
export function mythicFor(s,tool){
  const slot=tool==='staff'&&s.armory?.equipped?.wand!=null?'wand':tool==='bow'&&s.armory?.equipped?.crossbow!=null?'crossbow':tool
  const item=mythicGear[s.armory?.equipped?.[slot]-7204]
  return item?.mastery===tool?item:undefined
}
