import {stations} from './island-lessons.js'
import {scoreSkills} from './score-skills.js'

const route={
  Mina:'Press E or tap Talk beside Mina. Walk toward the ring by the wreck. Use Shift or Roll to cross to the chest, then search it for the beacon lens.',
  Alder:'Stand by either marked tree. Hold E or Chop for four swings, then move to the other tree and repeat. You need both pieces of Heartwood at the pools.',
  Pip:'Use slot 6 at the campfire site. Cast at the pool, wait for a bite and reel in. Back at the fire, open Backpack → Fish, select the minnow and grill it. Eat the fillet in Backpack → Items.',
  Bea:'Pick Sunleaf. At the garden, plant it in Crafting → Nature and harvest the two flowers when ripe. Use your sword on each cow and pick up each hide. In Guild workshop → Tailoring, tan both hides and sew a vest. Equip it in Gear → Pack. Pick the medicinal herb and use Skills → Medicine to bandage the cut.',
  Tor:'Hold Mine at each of four copper veins. Unpack the timber and go to the forge. In Guild workshop → Smithing, smelt two bars and make a buckler. Equip it in Gear → Pack. Mine the Star ore, then select it in Backpack → Items and choose Refine one.',
  Kit:'Unpack the crate. Make clockwork parts in Guild workshop → Engineering and build a Tinker beetle in Companions → Hatch & build. Saw four planks in Construction. Hold Build at the shed to make the frame. Cut arrows in Skills → Fletching and craft a bow in Crafting → Equipment. Gather two Sunleaf and one Aether. Brew a mana potion in Crafting → Camp. Right-click slot 5 or hold it on mobile, then select the potion under Items and assign it.',
  Rook:'Draw the bow with 7. Hold Attack until all three targets fall. Press Q twice to switch from bow to pistol and shoot the next target. When the red circle appears, roll out with Shift. For the next strike, stay inside the circle and press R to guard. Cast Air dart with 8 and use your potion with 5.',
  Vale:'Take Road patrol in Skills → Slayer. Gather Sunleaf and offer it at the shrine in Skills → Prayer. Draw your sword with 1, sneak with V, then strike the first slime up close. Pick up the fragment and bind a shade in Skills → Necromancy. Defeat the other two slimes, take the spare sword and collect 24 Crowns in Slayer.',
  Els:'Lift a purse in Skills → Thieving for 4 Crowns. Sell the spare sword to the weaponsmith for 8 more. At the bank, choose Deposit → All and deposit 36 Crowns. Enter the safe ring, then use Map → Teleports to return to the Village.',
  Jun:'Withdraw exactly 8 Crowns. Hire a grower in My settlement → People and summon a Bell spirit in Companions → Hatch & build. Invite Mina from Party → Nearby. Teleport to Lantern Quay. Defeat both bats to break the ward, then defeat the guardian and pick up the pilot flame.',
  Sol:'Collect Aether and refine it in Training ship → Fuel. Take off, steer through the star gate and then the east gate, and land on the marked pad.',
  Fenn:'Fit the frame and lens, then light the beacon with the pilot flame. Board the ferry. Steer through the channel ring and use Sail at the last marker.'
}

// The checklist numbers follow the island map. Each direction starts at
// the previous mentor, with north at the top of the drawing.
function stop({title,mentor,x,y},i){
  const from=stations[i-1]
  const direction=!from?'Start here':x>from.x?'East':x<from.x?'West':y<from.y?'North':'South'
  return {text:title+' · '+mentor,guide:direction+' · '+route[mentor]}
}

export const islandGuide={
  id:'guide-gullwake',name:'Gullwake Isle',category:'Guides',art:['icon','compass'],
  caption:'First steps · Tutorial',
  description:'Gullwake lies off the south coast of Bloomreach. Begin journey follows your descent from the stars. Skip intro takes you straight to the dock. New couriers on official worlds begin at Wreck Cove. Follow the '+stations.length+' numbered stops to recover the lens, build its frame and bring the pilot flame to Beacon Pier.',
  stats:{
    Move:'Use WASD, the arrow keys or the left stick. Clicking or tapping the gold marker walks you to the objective. You still need to perform the action there.',
    Interact:'Press E or tap the named action beside the target. Hold to chop, mine or build. After a hunt, step up to the drop and pick it up.',
    Menus:'Press B for Backpack, K for Skills, C for Crafting or G for Gear. J opens the Guild workshop during workshop tasks and the journal otherwise. Select a tab, then an item or recipe to see its action. Press E beside a bank, shop or ship to open it.',
    Combat:'Hold Space or Attack. Q cycles through sword, pistol, staff and bow once crafted. V toggles sneaking. Use Shift to roll and R to guard during the red warning. On a touch screen, tap the matching buttons and hotbar slots.',
    Route:'Tap Route to check your objective and the list of stops. Open the map with M. Practice gear and supplies stay on Gullwake. You can see the island on Map → Planet after graduation. The ferry is one way.',
    Resume:'Each courier has their own progress. Choose Worlds to leave and rejoin with the same courier to resume your last task.',
    Graduation:'This one-time reward brings your balance to 100 Crowns and raises your courier and all '+scoreSkills.length+' skills to level 2.'
  },
  stepTitle:'Island route',
  steps:stations.map(stop),
  sourceTitle:'On Bloomreach',
  source:'Select Enter Bloomreach. Follow the gold arrow to the child beside Moth’s wreck. Press E or tap the child to start Nine days. Open J → Story to check the next objective.',
  related:['kingdoms-chapter-1','guide-start','guide-skills','guide-harvesting','guide-combat','guide-maps']
}
