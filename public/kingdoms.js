// World addresses 0–3 are realms. Addresses 4–19 are the permanent survey
// indices plus four. Use the biome on charts since pilot seeds change names.
import {surveys} from './starfields.js'
import {worlds} from './lore.js'

export const campaignTitle='The Kingdoms That Time Forgot'
export const orders={crown:'Golden Crown',thorns:'Thornbound',north:'Northern Clans',lantern:'Black Lantern',ash:'Order of Ash'}
export const acts=[
  ['The Forgotten Kingdom','1–14','Seven years after Lowbell fell, someone inside the wreck of Moth knocks twice.'],
  ['The War of Iron','14–24','On both sides of the siege, the guns carry the same maker’s mark.'],
  ['The Kingdom Beneath the Sea','24–35','A distress bell rings out beneath an ocean that has swallowed six cities.'],
  ['The City That Never Sleeps','35–48','Someone has been selling the years stolen from Lowbell. Follow the money.'],
  ['The War Above the Clouds','48–60','Your sister has declared war. Every promise you made on the way here is coming due.'],
  ['The Last Bell','60–75','On the ninth evening, the lamps in your old house come on. Dinner is still on the table.']
]
export const address=s=>Number.isInteger(s.frontier)?4+s.frontier:s.r
export const placeName=n=>n<4?worlds[n].name:surveys[n-4].type
export const campaign=[]
let act=0,world=0
function at(w,a=act){world=w;act=a}
function add(place,name,task,text,extra={}){
  const [site,depth]=place.split('/')
  campaign.push({world,act,place:site,depth:Number(depth)||0,name,task,text,...extra})
}
const decision=(site,name,task,text,key,...options)=>add(site,name,task,text,{key,options})
const fight=(site,name,id,task,text)=>add(site,name,task,text,{boss:id})
const line=(site,name,task,text,...sequence)=>add(site,name,task,text,{sequence})
const stand=(site,name,task,text,waves=2)=>add(site,name,task,text,{waves})
const job=(site,name,task,text,kind,count)=>add(site,name,task,text,{work:kind,count})
const sneak=(site,name,task,text)=>add(site,name,task,text,{stealth:true})
const vault=(site,name,task,text,treasure)=>add(site,name,task,text,{treasure})
const guardian=(name,text)=>add('dungeon',name,'Enter Warden’s Gate. Read the guardian’s warning and break its defence.',text,{guardian:true})

// I. Give the player a decision at the crash site before showing a waypoint.
decision('harbor','Nine days','Meet the child beside Moth’s mail hold. Follow the gold arrow, then press E or tap the child.',
  'A child crawls out carrying a warm loaf. “Why did you stop looking? It’s only been nine days.” In her pocket is Nell’s letter. “Keep the drive cold until you know what it eats.” Captain Ives holds out a pair of manacles.','child',
  ['Hide her in the mail','hide','thorns','crown'],['Hand her to Ives','custody','crown','lantern'],['Break the cordon','fight','north','crown'])
stand('village','The village that burns','Protect Sporewick’s well. Hold the refuge through two raids.','A raider has a palace key sewn into his sleeve. The uniform beneath his coat is still wet with dye.')
decision('village','One bucket left','Decide where the bucket line goes.','Fire reaches the school and the storehouse together. Leth catches your wrist. “We have one minute.”','fire',
  ['Clear the school','school','thorns','ash'],['Save the winter stores','stores','north','thorns'],['Catch the torchbearer','torch','crown','north'])
job('orchards','Bread for the displaced','Catch two fish in Bloomreach waters. Meet the refugees in the orchards.','A hungry guard draws a road in the ashes. He swears his orders came from a dead man.','catch',2)
fight('watchpost','The crown in the mud','bandit','Challenge the Bandit King at the watchpost.','A hollow crown spills out receipts from the king’s own treasury. Every payment falls due tomorrow.')
sneak('fort','The prison beneath Petalport','Pass the patrol lights outside the fort. Reach the lock unseen.','The last cell has two beds. One belongs to a copyist who forges royal orders. The other is made up for you.')
line('city','The king’s feast','Open the servants’ passages in the order dinner arrives. The steward pours after bread and before dessert.','Through a grate you see Orren’s cup change hands. A thorn floats in the wine.','Bread','Wine','Pear')
decision('city','A bitter toast','Choose who will drink from the poisoned cup.','“I know where your sister went,” says the king. The cup is already at his lips.','feast',
  ['Warn the king','warn','crown','thorns'],['Expose the steward','witness','thorns','lantern'],['Switch it for water','switch','lantern','crown'])
job('elfwood','Thread of the dead','Harvest four flowers. Bring the dye to the dark elves.','In thorn dye a second signature appears on the warrant. The hand is Nell’s.','flower',4)
fight('rainforest','The silk nursery','brood','Track the Broodmother to the rain forest. Cut down the brood before it hatches.','A cocoon splits. Inside is the last diver from a cathedral drowned in the war.')
line('quarry/2','The drowned cathedral','Descend to B2. Drain the nave from the lowest room to the highest.','The congregation is carved in stone. Every figure has its hands over its ears.','Crypt','Nave','Belfry')
vault('quarry/3','The missing house','Search the crypt on B3 for the sealed deeds.','Thirty-one homes. Thirty-two deeds. The last belongs to a road with no ground beneath it.',145)
job('tundra','Warm hands','Cut six trees for the northern rescue party. Take the timber report to the snow line.','A hunter points at the ridge. Every set of tracks goes up. Only one comes back down.','tree',6)
fight('tundra','The white bull','mammoth','Hunt the Frozen Mammoth. Escape its charge and falling ice.','A brass tube rattles in its harness. Nell’s expedition climbed into the storm voluntarily.')
line('observatory','Mountain without a name','Reconstruct Nell’s ascent. Start in the pines and finish above the clouds.','The lens shows Lowbell exactly as it was seven years ago. A girl is running to catch Moth.','Forest','Glacier','Summit')
sneak('arts','A thieving guild','Slip past the lamplighters and enter the engraver’s workshop.','The stamp is warm. A clerk is churning out death certificates for everyone in Sporewick.')
decision('ward','The king’s confession','Confront Orren’s envoy in the western ward.','“I signed it,” Orren says through the brass speaking tube. “One town for a road between stars. It was supposed to be empty.” Sporewick is next.','banner',
  ['Publish his confession','print','thorns','crown'],['Demand a royal escort','escort','crown','ash'],['Burn the route book','burn','ash','lantern'])
stand('village','Refuse the second toll','Defend the evacuation route from the king’s collectors.','Every refugee crosses the line. For the first time, the machine below the road misses a beat.',3)
fight('ruins/2','Oath in rust','knight','Descend to the ruined barracks on B2. Duel the Forgotten Knight.','As he falls the knight salutes you by your father’s name. His shield holds Moth’s regulator.')
add('harbor','Fit the cold engine','Rebuild the hull and cooling loop beside Moth.','Nell left a bypass in the housing. If the first attempt fails, you will only lose the ship.',{cost:{wood:18,ore:12,crystal:4}})
guardian('The Briar Stag','The antlers fall away. A cold spark catches in the regulator. Now Moth can fly without consuming the village.')

// II. The convoy crosses two war fronts before the foundry is accessible.
at(1,1)
decision('harbor','Siege of Furnace Row','Meet the two crews at the landing forge.','One battery, two cables. The lift is full of prisoners. The wall guns are pointed at an approaching column.','siege',
  ['Raise the cage','lift','north','crown'],['Hold the wall','wall','crown','north'])
stand('city','A street of helmets','Hold the triage post against the siege column.','A wounded artilleryman asks you to take his pay to his brother. His brother is shooting from the opposite wall.',3)
job('village','A war paid twice','Mine five local veins. Compare the slag with the shells in the village.','The ore in both shells is from a single quarry on Amber waste.','ore',5)
at(6)
sneak('fort','The counterfeit regiment','Evade the searchlights and steal the quartermaster’s book.','The entire regiment died two winters ago. Sable is still drawing their wages.')
line('city','The powder train','Uncouple the train safely. Empty the fuel before opening the axle and release the brake last.','The train rolls into a dry ravine. Under its false floor is a route to Cinnabar delta.','Fuel','Axle','Brake')
at(15)
stand('quays','Until the last barge','Guard the pier while three barges cross.','The ferryman pulls a girl from the reeds. She is carrying an order for a hundred thousand empty coffins.',3)
decision('village','Terms of passage','Set terms with the ferrymen.','The last boat can carry the stolen guns or the wounded. The pilot looks to you.','barges',
  ['Ship the wounded','mercy','north','crown'],['Supply the rebels','arms','lantern','ash'])
at(17)
job('harbor','Six empty saddles','Defeat six enemies on Saffron steppe and report to the outriders.','One rider carried a map of the underground railway back to Furnace Row.','defeat',6)
sneak('dungeon','Flags in the dark','Reach the white standard outside the vault without alerting the sentries.','The truce flies. A runner hands you a detonator wrapped in your old school scarf.')
at(1)
line('ruins/3','The guns of Saint Orro','Descend to B3. Cut power, drain the pressure and only then pull the fuse.','Silence travels down the line faster than any order.','Power','Pressure','Fuse')
vault('ruins/4','Four hundred birthdays','Enter the officers’ treasury on B4.','Sable was buried four hundred years ago. The undertaker has been paid to change his flowers every morning since.',420)
decision('city','The peace of iron','Decide who owns the forges.','The miners want a council. The officers want a king. The furnaces need hands before the winter.','forge',
  ['Seat the miners','miners','north','crown'],['Install the general','general','crown','thorns'],['Melt the guns','peace','ash','lantern'])
guardian('The Iron Maw','A voice in the cooling metal gives you the coordinates of a signal below the sea.')

// III. Two actual seabed expeditions and the construction of a submarine.
at(7,2)
job('city','Pressure hull','Mine six veins in Brass caldera. Meet the hullwright.','The shell bears a family stamp. Your father ordered a vessel for diving beneath the world.','ore',6)
stand('quarry','The bellows','Keep the cooling pumps running against the prospectors.','A glassblower gives you a lens. The serial number matches the one in your father’s spectacles.')
at(8)
vault('quarry/2','Cold glass','Retrieve the pressure gauge on B2 of the shelf.','The needle has been still for twenty years. As you pick it up, it begins to tick.',360)
at(4)
add('harbor','A second skin','Fit a diving suit in Ship → Kit, then meet the diver on Coral sea.','A hand beats against the inside of a glass buoy. It follows the rhythm of Moth’s bell.',{kit:'dive'})
add('village','The turtle road','Dive at sea. Free a trapped turtle and swim it to the nursery. Report in the village.','A shell bears a child’s drawing of Lowbell. The nursery has been receiving mail for years.',{water:32})
line('city','How to breathe','Test the city airlock. Close the sea door, drain the lock, open the inner door.','The dockmaster says your father signed in yesterday. His ink is still wet.','Sea door','Pump','Inner door')
add('harbor','Long descent','Fit a submarine in Ship → Kit. Bring it to the pilot at the pad.','The hull groans. Somewhere below, a second machine answers.',{kit:'sub'})
at(18)
add('harbor','A light on the bottom','Take the submarine to the Night reef seabed. Power the lighthouse and report to the pad.','The beam catches a city of glass coffins. A man in the first one wears your mother’s ring.',{water:32})
add('city','A vault without air','Use sonar, recover a wreck chart and open a seabed vault. Meet the archivist.','A handwritten log records the last night of the empire. Your father volunteered for the first crossing.',{water:16})
fight('quays','The Leviathan','leviathan','Draw the Leviathan up to the sea wall at the quays.','The shell splits along a line of rivets. Someone built this creature to keep the dead asleep.')
decision('city','Twenty years late','Choose whom to wake.','There is one warm bed in the infirmary. Your father is breathing. So is the engineer who knows how to open every other coffin.','father',
  ['Wake Father','family','lantern','ash'],['Wake the engineer','engineer','ash','north'])
at(12)
job('quarry','A feather of stone','Harvest four veins in the low gravity of Ivory crown. Meet the miner.','One shard contains a recording of Sable selling a year of your life on the open market.','ore',4)
line('harbor','Borrowed time','Set the receiver from the shortest unit to the longest.','Your stolen years are being traded on a night train. Its ticket office is in Mirror fen.','Pulse','Hour','Year')

// IV. The hidden technological history.
at(11,3)
sneak('village','The mirror crossing','Fit a gas mask before landing. Slip through the customs lights in Filter Row.','Your reflection touches the glass a moment before you do.')
vault('ruins/3','Sixteen faces','Retrieve a discarded identity on B3.','There are sixteen pictures of the regent in the case. Each has a different face and the same missing tooth.',640)
at(14)
job('city','Sun in a jar','Harvest five flowers on Solar salt and take samples to Helio Spire.','Each petal contains a second of stolen daylight. Enough to fool a retinal scanner.','flower',5)
stand('harbor','Burn the embargo','Protect a transmitter as it burns through the empire’s blockade.','A train ticket materializes in the reader. Arrival precedes departure by one hundred years.',3)
at(19)
decision('harbor','The fare','Select a way into Gridspire.','Vee can print one ticket. She asks for your memories of home or a promise to steal hers back.','fare',
  ['Take the debt','debt','lantern','crown'],['Give up the memory','memory','ash','thorns'])
sneak('quays','Line Zero','Get past the station cameras. Find the train that has no passengers.','Every seat is empty. Every window reflects someone watching you.')
line('arts','The memory auction','Trace the bid. Start at the seller, go through the broker and finish with the owner.','Sable buys a century in your father’s voice. The account belongs to the Imperial Ministry of Progress.','Seller','Broker','Owner')
stand('ward','A blackout in Low Circuit','Protect Vee’s repeater from debt collectors.','The lights go out. A thousand rented bodies wake up with their own names.',3)
vault('quarry/4','Museum of forbidden things','Open the buried museum on B4.','A Bloomreach engine sits under glass. Its plaque predates your kingdom. The empire confiscated every machine and called the survivors primitive.',800)
decision('city','A city for sale','Decide what Vee broadcasts.','The records prove who owns the trains. They also name every rebel, including Nell.','broadcast',
  ['Redact the names','safe','thorns','crown'],['Broadcast everything','public','crown','lantern'],['Erase the registry','erase','ash','north'])
fight('fort','The Neon Executioner','executioner','Face the empire’s debt collector on the fort roof.','The helmet opens on an empty chair. Sable is commanding it from another century.')
at(13)
sneak('cave','The other end','Cross the listening posts at the Hollow forest cave mouth.','“Stop chasing me,” your sister whispers through a dead tree. “Start asking who built the road.”')
line('harbor','An undeliverable letter','Rebuild the address from smallest to largest.','A handwriting you know fills the screen. Nell is commander of the rebel fleet. She has declared war.','House','City','World')

// V. Rally the surviving powers.
at(9,4)
job('village','The choir of wood','Fell six singing trees on Bellwood. Report to the choir.','Six stumps sing in harmony. A seventh voice answers from an island above the clouds.','tree',6)
decision('city','The treaty of roots','Choose the fate of the living shipyard.','Leth’s people can grow a fleet in a night. Each keel costs a century of forest.','fleet',
  ['Grow the fleet','grow','crown','thorns'],['Protect the old wood','roots','thorns','crown'])
at(10)
stand('orchards','Rain running uphill','Protect the evacuation of the floating orchard.','The last evacuee carries a tray of seedlings wrapped in a sky captain’s coat.',3)
job('quays','A promise in a bottle','Catch three Rain orchard fish for the sky sailors.','A compass sewn into the coat points to the first settlement above the frost.','catch',3)
at(5)
line('city','Whiteout','Relight the thermal conduits in the order heat travels, from flame to roof.','Through a gap in the snow you catch sight of a dragon towing a cathedral.','Furnace','Pipe','Chimney')
fight('ruins','The Ancient Dragon','dragon','Fight the cathedral dragon at the broken abbey.','The chains on its wings are fresh. The church has been using it to drag islands into firing range.')
at(2)
decision('harbor','A sister in uniform','Meet Nell under a white flag.','She looks exactly as you remember. “I spent nine days trying to come home. How long did you wait?”','nell',
  ['Tell her the truth','truth','north','ash'],['Say you never doubted','faith','thorns','lantern'])
sneak('fort','Gates of the faithful','Sneak through the church patrol to open the sky gate.','The statue of the creator has a maintenance hatch under its robes.')
vault('quarry/3','A god with a serial number','Descend beneath the temple to B3.','The first priests built the gates. The technology survives in the archives of five rival orders.',920)
stand('city','The battle of Aureole','Hold the council square. Allied forces will answer your calls.','The fighting stops when a child rings the little bell on the council door.',4)
decision('ward','The armistice','Choose the last order of the civil war.','The fleet is waiting. The prisoners have thrown down their guns. Your sister has her hand on the switch.','mercy',
  ['Release the prisoners','release','north','crown'],['Seize the fleet','seize','crown','lantern'])
line('observatory','The sky comes apart','Bring down the floating prison. Free the chains, trim the sails and drop the anchor.','One cell is still occupied. Sable smiles when the lock turns.','Chains','Sails','Anchor')
guardian('The Gilded Heron','A gold feather carries the address of Lowbell. Its postmark is tomorrow.')

// VI. The final decision happens after both fights.
at(16,5)
job('village','The lights we leave','Harvest seven flowers on Lantern moor. Return to Last Light.','Every flower is a little lamp. Each lights up when you say the name of someone you miss.','flower',7)
sneak('ruins','A postman for the dead','Avoid the patrol and board the last night coach.','The driver refuses your money. “We never charge for a return journey.”')
at(3)
line('village','Dinner for four','Reconstruct the family signal. Nell knocks twice, then you ring the bell.','Steam rises from the soup. Your mother scolds you for tracking mud across the clean floor.','First knock','Second knock','Bell')
stand('village','The collectors come home','Keep the collectors away from the thirty-one houses.','The last soldier takes off his helmet. It is Captain Ives, seven years younger.',4)
vault('ruins/4','A ledger of worlds','Open the imperial treasury on B4.','There is a second way to supply the road. Every kingdom would have to share its power, and every ruler would have to surrender a key.',1250)
fight('fort','The man who bought tomorrow','sable','Defeat Regent Sable at his final audience.','With every wound a different voice escapes him. In the end there is just an old man asking for one more minute.')
decision('city','Before the last bell','Give one person the key to the engine room.','Nell promises to turn it if you cannot come back. Ives promises to keep it safe if you do.','key',
  ['Give it to Nell','nell','thorns','crown'],['Give it to Ives','ives','crown','thorns'])
guardian('The Lantern Eater','The road is quiet. For the first time in seven years, every clock in the house tells the same time.')
add('harbor','The last delivery','At Moth’s landing, choose the future of the roads.','Nell puts the brass bell in your hand. “I’ve decided enough for both of us. You ring it.”',{final:true})

export const endings={
  emperor:['The Emperor','You take Sable’s chair. The roads reopen under your seal. That winter the first village sends its children to beg you to spare them.'],
  liberator:['The Liberator','The last ship clears the gate. Nell cuts the wire. Each world gets its own sky back. Every evening, the two of you sort letters that may take a lifetime to arrive.'],
  sacrifice:['The Sacrifice','You put your name on the thirty-second deed. The roads hold. Somewhere on every world, when a courier knocks twice, you knock back.'],
  united:['The United Kingdoms','Five keys turn at once. Each kingdom gives up one hour of light a year. The lamps in Lowbell flicker, then shine. Nell puts a blank envelope on the table. “Where next?”']
}

export function chapterReward(e){
  const xp=[140,760,2600,5100,8700,14800][e.act]
  const coin=e.treasure||[22,66,105,180,240,420][e.act]
  return {xp,coin,...(e.treasure?{crystal:e.act+2}:{}),...(e.waves?{potion:2}:{})}
}
export function rewardText(e){
  const {xp,coin,crystal,potion}=chapterReward(e)
  return [coin+' crowns',xp+' XP',potion&&potion+' tonics',crystal&&crystal+' aether'].filter(Boolean).join(' · ')
}

export const currentChapter=s=>s.journey&&campaign[s.journey.step]
export const firstVisit=n=>campaign.findIndex(e=>e.world===n)
export const engineStep=firstVisit(1)
export function driveLock(s){
  if(!s.journey)return 'Start the story at Moth’s wreck.'
  if(s.journey.step<engineStep)return 'Finish Act I · '+(campaign[s.journey.step]?.name||'Nine days')
  return s.progress[0].boss?'':'Recover the Seed Sigil in Bloomreach.'
}
export function routeLock(s,n){
  if(n===0)return ''
  const start=firstVisit(n)
  if(start<0||(s.journey?.step??0)<start){
    const e=campaign[start-1]
    return e?'Finish “'+e.name+'” on '+placeName(e.world)+'.':'Uncharted route.'
  }
  return ''
}

// A decision's immediate consequence is kept in the archive alongside the
// original dilemma. The keys are the same stable option IDs stored in saves.
export const replies={
  hide:'A sneeze comes from the mail sack. Ives pretends he heard a mouse. On the way out he leaves you a loaf of his own.',
  custody:'Ives clicks the cuffs around his own wrist and the handle of the mail cart. “There,” he tells her. “Now you’re taking me in.”',
  fight:'You snap the chain against the hull. The girl runs. Ives sends a second patrol down the road to Sporewick.',
  school:'The teacher counts the children twice. All safe. In the blackboard dust someone has drawn a door above a mountain.',
  stores:'You shovel wet grain into every sack you can find. That night a hundred people eat together on the steps of the ruined school.',
  torch:'You catch him at the well. The torchbearer wears a palace uniform under his coat. “They promised us a place on the last ship.”',
  warn:'Orren tips his wine into the roses. Every flower closes at once. He asks the guards to leave you two alone.',
  witness:'The steward drops the bottle. Before the guards reach him he tears out his false tooth and presses a roll of paper into your palm.',
  switch:'The king swallows, then glances at the wine stain on your sleeve. “I suppose we both owe someone an explanation.”',
  print:'The first copy goes up on the palace gates. By morning every baker in Petalport is wrapping bread in the king’s confession.',
  escort:'Orren gives you six riders. Their captain cuts the royal braid from his coat. “We’ll hold the north road. You get the families out.”',
  burn:'The roads to the villages curl up into ash. Now even the royal pilots will need a local guide.',
  lift:'The cage shudders into daylight. The prisoners start tearing their shirts into bandages as the first shells clear the wall.',
  wall:'The wall guns knock out the first wave. In the sudden quiet you can hear the prisoners below, banging spoons against the lift.',
  mercy:'The pilot leaves the guns on the bank. All night the wounded pass a single lantern back and forth between the boats.',
  arms:'The barge rides low with iron. Behind you a surgeon hangs a white sheet between two poles and settles in for a long night.',
  miners:'The miners call their first vote. The youngest apprentice wins the right to shut the furnace down at dusk.',
  general:'The general takes his seat. His first order doubles the coal ration for widows. His second puts every child over twelve on the factory rolls.',
  peace:'The gun barrels go into the furnace one by one. From the first pour a smith casts a bell for the school.',
  family:'He touches your face with both hands. “You grew.” The last time you saw him, you were small enough to sit on his shoulders.',
  engineer:'The engineer wakes with a mouthful of salt and asks for a spanner. She chalks your father’s name at the top of her list.',
  debt:'Vee punches a hole in your ticket. For half a breath you remember her mother humming on a train you’ve never taken.',
  memory:'The ticket warms in your hand. You can remember the sound of the front door, but the color of the house is gone.',
  safe:'Names vanish beneath black strips. Across the city the train drivers pull their brakes together. For once, you can hear the rain.',
  public:'The station screens fill with faces. Someone draws a crown around Nell’s head. The police are already copying the pictures.',
  erase:'Every turnstile opens. Thousands of people walk home with empty accounts. No one can prove who owned the trains.',
  grow:'Roots lift out of the soil and braid themselves into hulls. The new fleet takes wing. Below it lies a valley of stumps.',
  roots:'Leth plants the shipwright’s axe in the moss. A hundred families emerge from the branches overhead.',
  truth:'“Seven years.” Nell sets her cup down carefully. “I missed seven of your birthdays.” For the first time you see her cry.',
  faith:'“You always were a terrible liar.” She moves over on the bench and gives you half her blanket.',
  release:'The prisoners file past you. At the edge of the field they turn back and offer to defend the last houses in Lowbell.',
  seize:'Your flag goes up over the fleet. On the prison deck someone starts singing the old Lowbell anthem.',
  nell:'Nell threads the key onto a frayed yellow ribbon. It’s the same one she used to tie around your letters.',
  ives:'Ives locks the key in a brass case. “If you hear me ask for another minute, don’t give it to me.”'
}
