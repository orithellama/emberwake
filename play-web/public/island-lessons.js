// These are practice supplies. No action on Gullwake reads or changes a courier save.
export const supplies={
  lens:{label:'Beacon lens',icon:'gem'},
  wood:{label:'Heartwood',icon:'wood'},
  flower:{label:'Sunleaf',icon:'flower'},
  quiver:{label:'Quiver',icon:'quiver'},
  line:{label:'Set line',icon:'bait'},
  fish:{label:'Pollen minnow',icon:'fish'},
  fillet:{label:'Grilled fillet',icon:'stew'},
  bed:{label:'Sunleaf bed',icon:'seed'},
  cowhide:{label:'Cowhide',icon:'hide'},
  leather:{label:'Leather',icon:'hide'},
  vest:{label:'Ranger’s hide vest',icon:'armor'},
  copperOre:{label:'Copper ore',icon:'ore'},
  ironOre:{label:'Iron ore',icon:'ore'},
  copperBar:{label:'Copper bar',icon:'ore'},
  ironBar:{label:'Iron bar',icon:'ore'},
  parts:{label:'Clockwork parts',icon:'parts'},
  ore:{label:'Star ore',icon:'ore'},
  metal:{label:'Rose iron',icon:'ore'},
  crystal:{label:'Aether',icon:'crystal'},
  planks:{label:'Planks',icon:'planks'},
  frame:{label:'Lens frame',icon:'hammer'},
  bow:{label:'Comet bow',icon:'bow'},
  manaPotion:{label:'Mana potion',icon:'manaPotion'},
  contract:{label:'Road patrol',icon:'book'},
  soul:{label:'Soul fragment',icon:'moon'},
  shade:{label:'Shade',icon:'death'},
  sword:{label:'Spare sword',icon:'sword'},
  coin:{label:'Crowns',icon:'coin'},
  slip:{label:'Bank slip',icon:'mail'},
  essence:{label:'Essence',icon:'essence'},
  ember:{label:'Pilot flame',icon:'fire'},
  fuel:{label:'Flight fuel',icon:'warp'},
  beacon:{label:'Lit beacon',icon:'sun'},
}

// Give actions stable IDs so a shuffled set of choices is safe to replay.
function task(text,[answer,label,icon],alternatives,success,details={}){
  const choices=[{id:answer,label,icon},...alternatives.map(([id,label,icon,hint])=>({id,label,icon,hint}))]
  return {text,choices,answer,success,...details}
}

export const stations=[
  {x:106,y:322,title:'Wreck Cove',mentor:'Mina',icon:'compass',skills:['agility','archaeology'],steps:[
    task('Fog has grounded the ferry. Take the job to relight Gullwake’s beacon.',
      ['track','Track beacon quest','book'],[
        ['trade','Open market','coin','The keeper left a job in your Quest log.'],
        ['sail','Board ferry','compass','The captain needs a light to steer by.']
      ],'The keeper’s note says the spare lens went down with a ship.',{
        desktop:'Press J for the journal, then choose Quest log.',
        touch:'Tap Journal, then Quest log to track a job.'
      }),
    task('Two wrecks show on your map. The keeper wrote “east of the dock”. Set a pin.',
      ['east','Right of dock','map'],[
        ['west','Left of dock','map','Left is west. East is to the right.'],
        ['north','Above dock','map','North is up. Head right for east.']
      ],'A mint pin points to a broken gangway.',{
        desktop:'M opens the map. Clear a pin to see the gold story arrow.',
        touch:'Tap the minimap. Clear a pin to see the gold story arrow.'
      }),
    task('One board is missing. Face the clear deck across the gap and spend stamina to cross.',
      ['vault','Vault forward','jump'],[
        ['sneak','Sneak forward','boots','Sneaking keeps you quiet. Use Agility to jump.']
      ],'You land on the wreck. New wrecks and caves train Archaeology.',{
        desktop:'WASD moves. K opens Skills → Agility → Activities.',
        touch:'Steer with the stick. Tap Menus → Skills → Agility.'
      }),
    task('The cabin is flooded. The logbook says “stowed under the only dry sail”.',
      ['sailcloth','Lift dry canvas','hand'],[
        ['chest','Dive for chest','water','The sail is still high and dry on deck.']
      ],'A lens! You’ll need a new frame and a flame.',{
        gain:{lens:1},desktop:'Click a drop or press E beside it to collect it.',
        touch:'Tap a drop to collect it. Hold it to inspect first.'
      })
  ]},
  {x:254,y:322,title:'Sunleaf Grove',mentor:'Alder',icon:'axe',skills:['woodcutting','herbalism','medicine','fletching'],steps:[
    task('Gather six fallen logs for camp and the workshop. I’ll match your haul.',
      ['chop','Chop six logs','axe'],[
        ['mine','Swing pickaxe','pick','Use a pickaxe on ore. Use an axe on wood.'],
        ['clear','Pay to clear land','coin','Paid clearing gives no timber or XP.']
      ],'Six from you, six from me. Keep the timber raw for recipes.',{
        trial:'chop',gain:{wood:12},desktop:'2 selects the axe by default. Hold E to chop a tree.',
        touch:'Tap a log to gather it. Hold Chop beside a tree.'
      }),
    task('Fill a medicine pouch with seven flowers. Look for bright yellow petals.',
      ['pick','Pick Sunleaf','flower'],[
        ['caps','Pick Glowshrooms','shroom','A mushroom has a cap. Look for flower petals.'],
        ['berries','Pick Roseberries','roseberry','Fruit helps with hunger. We need flowers.']
      ],'Seven Sunleaf. Save a cutting for Bea’s farm.',{
        gain:{flower:7},desktop:'B opens your backpack. Identical plants stack together.',
        touch:'Tap Backpack → Items. Identical plants stack together.'
      }),
    task('A splinter took 16 HP. Use one Sunleaf to dress the cut.',
      ['wrap','Apply bandage','heart'],[
        ['water','Drink water','flask','Water helps thirst. Medicine turns a flower into a bandage.'],
        ['brew','Brew tonic','potion','A tonic also needs two mushrooms. Try a bandage.']
      ],'The bandage restores 16 HP.',{
        cost:{flower:1},desktop:'K → Medicine → Activities treats wounds while hurt.',
        touch:'Tap Menus → Skills → Medicine → Activities while hurt.'
      }),
    task('Cut shafts from one timber. We’ll use them on the archery range.',
      ['arrows','Cut arrows','quiver'],[
        ['planks','Saw braces','planks','Braces need three timber. Make a quiver with one.']
      ],'One quiver boosts ten ranged hits automatically.',{
        cost:{wood:1},gain:{quiver:1},desktop:'K → Fletching → Activities makes quivers and bows.',
        touch:'Tap Menus → Skills → Fletching → Activities.'
      })
  ]},
  {x:396,y:322,title:'Tide Pools',mentor:'Pip',icon:'fish',skills:['fishing','fire','cooking'],steps:[
    task('Minnows are feeding in the shallows. Set a rod where the water ripples.',
      ['cast','Cast into ripples','bait'],[
        ['walk','Walk to far bank','boots','Aim at the water itself to cast.']
      ],'The float bobs. You can leave three lines fishing at once.',{
        gain:{line:1},desktop:'Press E on the bank or click water to set a line.',
        touch:'Tap the water to fish. Tap dry land across it to walk.'
      }),
    task('Night demons hunt from 20:00 to 05:00. Spend two timber to shelter us on dry sand.',
      ['fire','Light campfire','fire'],[
        ['torch','Carry a torch','sun','A torch lights your path. Stay by a campfire for shelter.'],
        ['pier','Climb the pier','wood','A pier is outdoors. Firelight drives off hunters.']
      ],'Warm at last. Rest by a fire to heal and set a checkpoint.',{
        cost:{wood:2},desktop:'6 lights a campfire by default. X shows survival needs.',
        touch:'Tap the fire on your hotbar. Check Menus → Survival.'
      }),
    task('The float just vanished. Bring in the catch without losing the rod.',
      ['reel','Reel in','fish'],[
        ['ditch','Ditch rod','hand','Ditching loses both rod and fish. Reel it in instead.']
      ],'One Pollen minnow wriggles in your hands.',{
        trial:'fish',cost:{line:1},gain:{fish:1},desktop:'B → Fish → Lines lists rods and waiting bites.',
        touch:'Tap the float or check Backpack → Fish → Lines.'
      }),
    task('No bait today. Grill the minnow over the flames for a hot meal.',
      ['cook','Grill fillet','fire'],[
        ['bait','Cut bait','bait','Bait attracts fish. Cook this catch by the fire.']
      ],'The fillet crisps at the edges.',{
        cost:{fish:1},gain:{fillet:1},desktop:'Beside fire, open B → Fish → Catch to cook.',
        touch:'At a fire tap Backpack → Fish → Catch to cook.'
      }),
    task('The climb left you hungry and short of health. Use your hot meal.',
      ['eat','Eat grilled fillet','stew'],[
        ['sip','Sip from flask','flask','Water lowers thirst. Cooked fish helps hunger and HP.']
      ],'The fillet restores up to 18 HP and cuts hunger by 35.',{
        cost:{fillet:1},desktop:'X → Needs → Water flask lets you refill in town.',
        touch:'Tap Survival → Needs → Water flask to refill in town.'
      })
  ]},
  {x:534,y:322,title:'East Pasture',mentor:'Bea',icon:'seed',skills:['farming','hunting','tailoring'],steps:[
    task('Rain is falling. Give one Sunleaf a bed away from the road.',
      ['soil','Plant in meadow','seed'],[
        ['road','Plant on road','wood','Keep roads clear. Plant outdoors on open ground.'],
        ['stall','Plant in stable','house','Native cuttings need open ground outside.']
      ],'The cutting takes root. Rain waters beds for free.',{
        cost:{flower:1},gain:{bed:1},desktop:'C → Nature → Plant here. In dry weather bring water.',
        touch:'Tap Craft → Nature → Plant here. Bring water on dry days.'
      }),
    task('Six game hours later the petals open. Pick both flowers and keep the roots alive.',
      ['harvest','Harvest and water','flower'],[
        ['clear','Clear bed','axe','Clearing uproots the cutting. Harvest it to keep growing.']
      ],'Two flowers picked. Bea will tend the next crop.',{
        cost:{bed:1},gain:{flower:2},desktop:'Use Pin bed in Nature. Press E beside a ripe crop.',
        touch:'Tap Pin bed in Nature, then tap the ripe crop to harvest.'
      }),
    task('The guild needs two hides. Hunt at the pasture, then collect the drops for a vest.',
      ['collect','Hunt cows, take hides','hide'],[
        ['report','Hunt and report','book','Hunt credit leaves drops on the ground. Pick them up.']
      ],'Two hides collected. Guild quests track your workshop jobs.',{
        gain:{cowhide:2},desktop:'M → Hunts shows habitats. J opens Guild quests.',
        touch:'Use Map → Hunts to find wildlife. Tap drops to collect.'
      }),
    task('Raw hides crack when folded. Rub each with the sap of one Sunleaf.',
      ['tan','Tan both hides','hide'],[
        ['sew','Stitch raw hides','armor','Tan first. Each hide needs one flower.']
      ],'The leather bends without cracking.',{
        cost:{cowhide:2,flower:2},gain:{leather:2},desktop:'J → Guild quests → Workshop lists recipes and XP.',
        touch:'Tap Journal → Guild quests → Workshop for recipes.'
      }),
    task('You have two leather pieces. Sew a torso piece for the range.',
      ['vest','Sew hide vest','armor'],[
        ['legs','Sew hide chaps','legs','Chaps protect legs and need three leather.'],
        ['coif','Sew hide coif','helmet','A coif covers your head. A vest guards your torso.']
      ],'Your new vest adds defense and bow damage.',{
        cost:{leather:2},gain:{vest:1}
      }),
    task('You’re Courier level 1 here. Wear the piece you qualify for to free a pack slot.',
      ['wear','Hide vest · Lv 1','armor'],[
        ['chaps','Hide chaps · Lv 2','legs','Check both Courier and skill requirements before equipping.']
      ],'Vest equipped. Worn gear takes no backpack space.',{
        cost:{vest:1},desktop:'G → Equipped manages gear. K shows skill unlocks.',
        touch:'Tap Gear → Equipped. Menus → Skills shows unlocks.'
      })
  ]},
  {x:534,y:200,title:'Copper Cut',mentor:'Tor',icon:'pick',skills:['mining','smithing','engineering','enchanting'],steps:[
    task('We need two copper and two iron ore for clockwork. Work the guild seams.',
      ['mine','Mine four veins','pick'],[
        ['star','Mine Star ore','ore','Star ore is ordinary ore. Guild bars need matching ores.']
      ],'Four seams, four nuggets. Keep copper and iron separate.',{
        gain:{copperOre:2,ironOre:2},desktop:'3 selects the pick by default. Hold E beside a vein.',
        touch:'Tap a vein to approach. Hold Mine to finish it.'
      }),
    task('Each bar needs two matching ores and one timber for fuel. Load both furnaces.',
      ['sort','Sort by metal','ore'],[
        ['mix','Mix the metals','hammer','Put both copper nuggets together and both iron together.'],
        ['refine','Refine in backpack','bag','Use the Guild workshop to smelt guild ores.']
      ],'One copper bar and one iron bar cool on the rack.',{
        cost:{copperOre:2,ironOre:2,wood:2},gain:{copperBar:1,ironBar:1},
        desktop:'J → Guild quests → Workshop → Smelt copper or iron.',
        touch:'Tap Guild quests → Workshop to smelt each pair.'
      }),
    task('Kit’s little robot needs three moving parts. File teeth into the two bars.',
      ['parts','Make clockwork parts','parts'],[
        ['shield','Forge a buckler','shield','A buckler uses two copper bars. Clockwork uses one of each.']
      ],'Three parts for a Tinker beetle.',{
        cost:{copperBar:1,ironBar:1},gain:{parts:3}
      }),
    task('The beetle needs two Star ore, the bow needs two, and we’ll refine one. Mine just enough.',
      ['five','Mine five Star ore','pick'],[
        ['four','Mine four Star ore','pick','Save an extra piece for refining.'],
        ['six','Mine six Star ore','pick','Two pairs and a single leave one vein for the next miner.']
      ],'Five Star ore in one stack.',{
        gain:{ore:5},desktop:'K opens Skills. Check Mining for levels and unlocks.',
        touch:'Tap Menus → Skills → Mining for levels and unlocks.'
      }),
    task('Turn one Star ore into Rose iron for the lens frame. Keep four ore raw.',
      ['one','Refine one','hammer'],[
        ['all','Refine full stack','ore','Refining spends raw ore. The bow and beetle need four.']
      ],'A lucky aether find trains Enchanting. I’ll add two more.',{
        cost:{ore:1},gain:{metal:1,crystal:3},desktop:'B → Items → Refine previews the forge material.',
        touch:'Tap Backpack → Items, choose ordinary ore, then Refine.'
      })
  ]},
  {x:396,y:200,title:'Gear Shed',mentor:'Kit',icon:'hammer',skills:['construction','robotics','craft','alchemy'],steps:[
    task('Use three clockwork parts and two ore to build a companion that scans for ore.',
      ['beetle','Build Tinker beetle','parts'],[
        ['owl','Adopt an owl','feather','Owls help at night. Assemble a beetle for mining.'],
        ['drake','Hatch sky drake','air','Drakes fly. The beetle has an ore scanner.']
      ],'Bolt clicks to life. Exploring with a fed beetle trains Robotics.',{
        cost:{parts:3,ore:2},desktop:'N → Companions → Hatch & build. Feed Bolt spare parts.',
        touch:'Tap Menus → Companions → Hatch & build. Bolt eats parts.'
      }),
    task('The keeper needs four planks. Saw three timber into braces at the Guild workshop.',
      ['braces','Saw braces','planks'],[
        ['refine','Refine timber','wood','Refining makes forge stock. Saw braces for planks.']
      ],'Four planks ready. Small workshop jobs train Construction.',{
        cost:{wood:3},gain:{planks:4},desktop:'Z opens Build outdoors. Find spot previews a site.',
        touch:'Tap Build outdoors, then Find spot to preview a site.'
      }),
    task('Shape the Rose iron into a rim on the anvil. Fit it around the four planks.',
      ['forge','Hammer the rim','hammer'],[
        ['saw','Saw the rim','axe','Keep the ring whole. Shape the hot metal with a hammer.']
      ],'The lens fits snugly. Save the frame for Beacon Pier.',{
        trial:'forge',cost:{metal:1,planks:4},gain:{frame:1},
        desktop:'In Build, choose Place to confirm or Esc to leave.',
        touch:'In Build, tap Place to confirm or Done to leave.'
      }),
    task('Make a ranged weapon from four wood, two ore and one aether.',
      ['bow','Craft Comet bow','bow'],[
        ['blade','Temper blade','sword','Tempering improves melee. Pick a weapon that fires arrows.']
      ],'The bow unlocks your Ranged slot. You won’t run out of arrows.',{
        cost:{wood:4,ore:2,crystal:1},gain:{bow:1},desktop:'C → Equipment lists weapons and their ingredients.',
        touch:'Tap Craft → Equipment to check a weapon recipe.'
      }),
    task('For spell practice, brew a blue bottle with two flowers and one aether.',
      ['mana','Brew mana potion','manaPotion'],[
        ['tonic','Brew health tonic','potion','Red tonics restore HP. The blue potion restores MP.']
      ],'One mana potion corked. It restores 40% of maximum MP.',{
        cost:{flower:2,crystal:1},gain:{manaPotion:1},desktop:'C → Camp has both mana potions and health tonics.',
        touch:'Tap Craft → Camp to brew potions or tonics.'
      }),
    task('Keep the potion within reach. Replace the mushroom in slot 5 with your new bottle.',
      ['pin','Items → Mana potion','manaPotion'],[
        ['spell','Spells → Air dart','air','Spells spend mana. Pick a bottle under Items.'],
        ['clear','Clear slot','editBar','Clearing leaves it empty. Assign the bottle under Items.']
      ],'Practice slot 5 now holds a potion shortcut.',{
        desktop:'Right-click a hotbar slot to edit it. Use keys 1–8.',
        touch:'Press and hold a hotbar slot to edit it. Tap to use it.'
      })
  ]},
  {x:254,y:200,title:'Sparring Yard',mentor:'Rook',icon:'sword',skills:['archery','marksmanship','defense','magic'],steps:[
    task('Ten straw gulls bob beyond sword reach. Train Archery with your new weapon.',
      ['volley','Shoot ten arrows','bow'],[
        ['slash','Swing sword','sword','The gulls are too far away for melee.'],
        ['shoot','Fire pistol','gun','Gun hits train Marksmanship. Draw your bow for Archery.']
      ],'Ten hits. The quiver’s bonus is spent. The bow still fires.',{
        cost:{bow:1,quiver:1},desktop:'7 draws your bow by default. Hold Space to attack.',
        touch:'Tap the bow shortcut. Hold the attack button to fire.'
      }),
    task('Next, train Marksmanship. Switch to a gun and hit the brass bell.',
      ['pistol','Fire pulse pistol','gun'],[
        ['crossbow','Fire crossbow','crossbow','Crossbows train Archery. Use your pistol.']
      ],'The bell rings. Only the drawn weapon adds its bonuses.',{
        desktop:'Q cycles weapons. Press F to use a special attack.',
        touch:'Tap the weapon icon to cycle. Tap Special for its attack.'
      }),
    task('A red charge line runs straight toward you. Get clear before the ram hits!',
      ['dodge','Dodge sideways','boots'],[
        ['back','Run along the line','boots','The charge follows the line. Cross it to either side.'],
        ['aim','Aim at the ram','gun','Firing leaves you in its path. Move off the line.']
      ],'The ram misses. Stay outside any follow-up blast circle.',{
        trial:'dodge',desktop:'Move with WASD and press Shift to dodge.',
        touch:'Aim the stick and tap the boots to dodge.'
      }),
    task('Face my sword. Parry as the blade reaches you to open a counterattack.',
      ['guard','Guard at impact','shield'],[
        ['early','Guard at windup','shield','Wait until the sword is about to land.'],
        ['turn','Turn your back','boots','Face the incoming blow and guard just before it hits.']
      ],'Steel rings. A timed guard trains Defense.',{
        desktop:'Press R just before impact. Guarding costs stamina.',
        touch:'Tap the shield just before impact. Guard costs stamina.'
      }),
    task('Draw a staff. Your Magic is level 1. Strike the wind vane with a spell you know.',
      ['air','Cast Air dart · 1','air'],[
        ['ice','Cast Ice · 6','ice','Ice needs Magic 6. Air starts at 1.']
      ],'The vane spins. Casting spent some of your mana.',{
        desktop:'Y opens the Fighting book. Slot 8 casts Quick spell.',
        touch:'Tap Fighting book → Magic. Slot 8 casts Quick spell.'
      }),
    task('Your MP bar is low. Use the hotbar shortcut you made in the shed.',
      ['drink','Use slot 5','manaPotion'],[
        ['heal','Use slot 4','potion','Slot 4 holds a health tonic. You put the blue bottle in 5.'],
        ['cast','Use slot 8','spark','Quick spell spends more mana. Try the blue bottle.']
      ],'Mana restored. You keep the potion if your MP is already full.',{
        cost:{manaPotion:1}
      })
  ]},
  {x:106,y:200,title:'Night Watch',mentor:'Vale',icon:'moon',skills:['slayer','prayer','stealth','swordsmanship','combat','necromancy'],steps:[
    task('Three monsters block the road to town. Take the Slayer contract that counts all three.',
      ['patrol','Take Road patrol','book'],[
        ['elite','Take elite hunt','skull','Elite hunts need tougher targets. Road patrol counts any three.']
      ],'Road patrol accepted. Defeat three monsters, then claim pay.',{
        gain:{contract:1},desktop:'K → Slayer → Activities lists contracts and masters.',
        touch:'Tap Menus → Skills → Slayer → Activities for contracts.'
      }),
    task('At the wayside shrine, offer one Sunleaf to soften the next two blows.',
      ['vow','Light a candle','sun'],[
        ['fire','Build campfire','fire','Campfires shelter you at night. Prayer grants a blessing.']
      ],'The candle flares. Two incoming hits will hurt less.',{
        cost:{flower:1},desktop:'Near a shrine open K → Prayer → Activities.',
        touch:'At a shrine tap Menus → Skills → Prayer → Activities.'
      }),
    task('The first monster faces away. Train Stealth and Swordsmanship with one quiet strike.',
      ['ambush','Sneak and slash','sword'],[
        ['fire','Shoot from cover','gun','For Stealth XP, sneak behind an unaware foe with a sword.']
      ],'One down. The fallen monster leaves a soul fragment.',{
        gain:{soul:1},desktop:'V toggles sneaking. Approach from behind and press Space.',
        touch:'Tap Survival → Combat → Guard & stealth, then sneak.'
      }),
    task('Bind your soul fragment to add shadow damage to three hits.',
      ['shade','Bind a shade','moon'],[
        ['specter','Bind a specter','death','A specter takes three fragments. A shade needs one.']
      ],'A second shadow falls across the road.',{
        cost:{soul:1},gain:{shade:1},desktop:'K → Necromancy → Activities spends soul fragments.',
        touch:'Tap Menus → Skills → Necromancy → Activities.'
      }),
    task('Two left. One raises a shield. Wait for an opening and strike with your shade.',
      ['counter','Strike after swing','sword'],[
        ['rush','Hit raised shield','shield','Let the shield drop when the monster attacks.']
      ],'Three down. Combat XP earned. You pick up a spare sword.',{
        cost:{shade:1},gain:{sword:1},desktop:'M → Train estimates hits. A ! warns of a much higher foe.',
        touch:'Tap Map → Train to compare monsters before a fight.'
      }),
    task('Road patrol reads 3/3. Collect the reward before taking another job.',
      ['claim','Claim patrol pay','coin'],[
        ['abandon','Abandon contract','book','You finished the job. Claim it in Slayer activities.']
      ],'You earn 24 crowns and a Slayer mark. The road is clear.',{
        cost:{contract:1},gain:{coin:24}
      })
  ]},
  {x:106,y:84,title:'Crown Bank',mentor:'Els',icon:'coin',skills:['thieving','diplomacy'],steps:[
    task('I hid four practice crowns in my coat. Try the first Thieving activity beside me.',
      ['purse','Lift a purse','coin'],[
        ['till','Open market till','bag','A till takes Thieving 3. Start beside a resident.']
      ],'Four crowns. Wait 15 seconds between attempts in the field.',{
        gain:{coin:4},desktop:'K → Thieving → Activities lists actions by level.',
        touch:'Tap Menus → Skills → Thieving → Activities.'
      }),
    task('Sell the spare sword. The weaponsmith offers eight crowns and the general store offers five.',
      ['smith','Take eight crowns','sword'],[
        ['store','Take five crowns','coin','Specialists often pay more for matching gear. Take eight.'],
        ['drop','Drop the sword','hand','Choose Sell at a shop to earn crowns.']
      ],'The smith pays eight. Trading trains Diplomacy.',{
        cost:{sword:1},gain:{coin:8},desktop:'Choose Sell → Negotiate to ask for a better price.',
        touch:'Tap Sell → Negotiate to ask for a better price.'
      }),
    task('World 1 Wilderness drill. Protect all 36 crowns before stepping into PvP.',
      ['bank','Deposit all 36','coin'],[
        ['carry','Carry them in','bag','Defeat costs 10% of carried crowns, or 25% with a skull.']
      ],'Your vault is safe. Defeat costs 10% carried, or 25% if marked.',{
        cost:{coin:36},gain:{slip:1},desktop:'M shows Crown Bank as a gold coin. Talk to the teller.',
        touch:'Tap the gold coin on the map to locate Crown Bank.'
      }),
    task('A rival fires. Avoid a skull and get to safety in the official Wilderness.',
      ['retreat','Enter mint bank ring','shield'],[
        ['return','Return fire','gun','Even a hit in retaliation marks you for one hour.'],
        ['guard','Call city guards','sword','Reach the mint bank ring. City guards hunt marked pilots.']
      ],'Safe. Hitting a player marks you for an hour, even in reply.',{
        desktop:'M → Teleports asks before Wilderness. Private PvP differs.',
        touch:'Map → Teleports asks before Wilderness. Private PvP differs.'
      }),
    task('Leave the drill for town. On private PvP servers even banks allow combat.',
      ['leave','Choose Village','house'],[
        ['duel','Challenge rival','sword','Choose Village to exit the Wilderness.']
      ],'Back in town. A branch here can access your deposit.',{
        desktop:'M → Teleports → Duel Arena opens ranked duels.',
        touch:'Tap Map → Teleports → Duel Arena for ranked duels.'
      })
  ]},
  {x:254,y:84,title:'Town Hall',mentor:'Jun',icon:'house',skills:['summoning'],steps:[
    task('Our settlement needs a grower. Withdraw exactly eight crowns at this branch.',
      ['eight','Withdraw eight','coin'],[
        ['all','Withdraw all 36','bag','A hire costs eight crowns. Leave the rest in the vault.']
      ],'Eight in hand, 28 still banked. Your vault works across branches.',{
        cost:{slip:1},gain:{coin:8},desktop:'U opens My settlement. A deed needs Construction 15.',
        touch:'Tap Menus → My settlement. Deeds need Construction 15.'
      }),
    task('Hire someone to feed the lighthouse crew. Spend the eight crowns on a food producer.',
      ['grower','Hire grower','seed'],[
        ['watch','Hire sentry','shield','Sentries defend the walls. A grower makes meals.']
      ],'The kitchen is staffed. Take this essence for a companion.',{
        cost:{coin:8},gain:{essence:1},desktop:'U → People assigns jobs. L shows growth and local events.',
        touch:'Tap My settlement → People to assign jobs.'
      }),
    task('The pilot flame lies in a vault. Summon a healer with one essence and two flowers.',
      ['summon','Call a Bell spirit','charm'],[
        ['beetle','Build a beetle','parts','A beetle repairs weapons. The Bell spirit heals you.']
      ],'Ting joins your side. Keep companions fed so they can help.',{
        cost:{essence:1,flower:2},desktop:'N → Companions → Hatch & build summons the spirit.',
        touch:'Tap Menus → Companions → Hatch & build to summon.'
      }),
    task('Mina is online. Form a party with her for the practice raid.',
      ['invite','Invite to party','pilot'],[
        ['friend','Add friend','heart','Friends can chat. Choose Invite to party to team up.'],
        ['challenge','Challenge','sword','Challenge starts a duel. Invite Mina to your party.']
      ],'Mina joins. Party chat reaches your group of up to eight.',{
        desktop:'Right-click a player to invite, inspect, trade or chat.',
        touch:'Hold a player name to invite, inspect, trade or chat.'
      }),
    task('Bring your party to Lantern Quay. Choose the meeting place in Teleports.',
      ['quay','Trade & raids','portal'],[
        ['pit','Duel Arena','sword','The arena is for duels. Trade & raids leads to the Quay.'],
        ['wild','Wilderness','skull','That opens PvP. Meet at Lantern Quay via Trade & raids.']
      ],'You meet at the Quay. Open Expedition to face a guardian.',{
        desktop:'P opens Friends. Enter chats nearby. M opens Teleports.',
        touch:'Tap Map → Teleports to travel or Friends for messages.'
      }),
    task('Your friend faces the guardian. Its shield is linked to two sentries. Help break it.',
      ['sentries','Clear both sentries','sword'],[
        ['boss','Rush the guardian','skull','The shield stays up while any sentry lives.']
      ],'Shield down! You both hit the guardian and recover the flame.',{
        gain:{ember:1},desktop:'For raid credit, hit the guardian in its last 30 seconds.',
        touch:'For raid credit, hit the guardian in its last 30 seconds.'
      })
  ]},
  {x:396,y:84,title:'Flight Deck',mentor:'Sol',icon:'warp',skills:['astronomy','piloting'],steps:[
    task('Try Moth’s flight simulator. The engine is empty. Turn your last aether into 35 fuel.',
      ['fuel','Refine fuel','crystal'],[
        ['warp','Warp now','warp','Check fuel before a flight. Refine one aether in orbit.']
      ],'Tank charged. Repair the real Moth through Act I on Bloomreach.',{
        cost:{crystal:1},gain:{fuel:35},desktop:'At a repaired ship press E → Take off. Space ascends.',
        touch:'At a repaired ship tap Take off, then Ascend.'
      }),
    task('A star marks the next story world on the chart. Plot a practice jump there.',
      ['star','Warp to the star','star'],[
        ['lock','Land on locked world','gear','Chart → Locked lists unmet landing requirements.'],
        ['home','Choose Home','house','Home returns to your current world. Follow the star.']
      ],'You arrive in orbit over Cinderdeep on the simulator.',{
        desktop:'Check Chart → Locked for story gates and required kit.',
        touch:'Tap Chart → Locked for story gates and required kit.'
      }),
    task('Fly under power toward an unexplored valley. There’s a storm above the western ridge.',
      ['east','Steer east','compass'],[
        ['west','Steer west','shower','West takes you into the storm. Take the eastern approach.']
      ],'Powered flight trains Piloting. A new region trains Astronomy.',{
        desktop:'Steer with WASD or arrows. In orbit, Shift boosts.',
        touch:'Steer with the stick. Hold Boost in orbit for cruise.'
      }),
    task('Descend and land. Leave space for the hatch and keep clear of enemies.',
      ['land','Land on open grass','pilot'],[
        ['sea','Land in deep water','water','Find dry ground for the ship and hatch.'],
        ['camp','Land by raiders','skull','Enemies block landing. Choose the open clearing.']
      ],'Smooth touchdown. Simulation over. The ferry is waiting.',{
        trial:'land',cost:{fuel:35},desktop:'Press E to land on clear ground. M marks your ship.',
        touch:'Tap Land above clear ground. Your map marks the ship.'
      })
  ]},
  {x:534,y:84,title:'Beacon Pier',mentor:'Fenn',icon:'sun',skills:['sailing'],steps:[
    task('The lamp socket is bare. Bolt the support from Kit’s shed onto the beacon first.',
      ['mount','Mount the frame','hammer'],[
        ['lens','Balance the lens','gem','The lens needs a frame to hold it steady.']
      ],'Four planks and a band of Rose iron hold fast.',{
        cost:{frame:1}
      }),
    task('The rim is ready. Fit the piece you saved from the wreck to focus the light.',
      ['lens','Set the lens','gem'],[
        ['flame','Tip in the flame','fire','Fit the glass before lighting the lamp.']
      ],'Through the lens you can make out the Bloomreach shore.',{
        cost:{lens:1}
      }),
    task('The ferry sounds its horn. Bring the flame from the vault to the wick.',
      ['light','Light the beacon','fire'],[
        ['bell','Ring the bell','sound','A bell carries through fog, but the captain needs light.']
      ],'Gold light sweeps the bay. The captain answers with two blasts.',{
        cost:{ember:1},gain:{beacon:1}
      }),
    task('Guide the ferry through the deep channel. Leave the shallows clear for swimmers.',
      ['steer','Steer through blue','water'],[
        ['wade','Wade across','boots','You can wade in pale streams. Deep blue needs a boat.']
      ],'Clear of the reef. The beacon will guide the next crew home.',{
        desktop:'K → Sailing → Activities launches boats at the landing.',
        touch:'At the landing tap Menus → Skills → Sailing → Activities.'
      }),
    task('Make for Bloomreach. At Moth’s wreck, speak to the child to start your story.',
      ['sail','Sail to Bloomreach','compass'],[
        ['return','Turn back to port','house','The beacon is lit. Follow the captain to Bloomreach.']
      ],'Land ahead! Follow the gold arrow at the wreck.',{
        cost:{beacon:1},desktop:'J → Story shows the next objective. H opens the guide.',
        touch:'Tap Journal → Story for objectives or Guide for help.'
      })
  ]}
]

export function lessonResult(step,bag,id){
  const choice=step.choices.find(option=>option.id===id)
  if(!choice||id!==step.answer)return {ok:false,message:choice?.hint||'Choose an action from this lesson.'}
  const next={...bag}
  for(const [item,count] of Object.entries(step.cost||{})){
    if(!Number.isSafeInteger(next[item])||next[item]<count)
      return {ok:false,message:'You need '+count+' × '+supplies[item].label+' in your satchel.'}
    next[item]-=count
    if(!next[item])delete next[item]
  }
  for(const [item,count] of Object.entries(step.gain||{}))next[item]=(next[item]||0)+count
  return {ok:true,bag:next,message:step.success}
}
