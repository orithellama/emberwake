// Emberwake · The missing mail run
// Puzzle answers are zero-based. Each lock can be solved without its letter.
export const intro = 'Seven years ago, your hometown of Lowbell fell out of the sky. Your sister Nell flew after it.\n\nToday her mailship, Moth, came down in Bloomreach with an empty seat and a broken warp drive. From inside the cracked brass bell came two soft taps.\n\nYour old signal for “still here.”';

export const worlds = [
  {
    name: 'Bloomreach',
    subtitle: 'The orchard at the edge of the sky',
    town: 'Petalport',
    village: 'Sporewick',
    boss: 'The Briar Stag',
    sigil: 'Seed Sigil',
    angel: 'Nell left two locks on each guardian. Answer the cave shrine, then the dungeon shrine. Once both locks give way, your blade can free the sigil.',
    villager: 'That long yellow scarf! There used to be a kid at each end of it. I kept a letter for you here in Sporewick.',
    merchant: 'The Briar Stag carries a spark strong enough to wake a warp drive. Bring it down, then open your crafting kit.',
    letter: {
      title: 'Postmarked the day of the fall',
      from: 'Nell, aboard Moth',
      body: 'I saw Lowbell go over the edge. I counted every window on the way down. Thirty-one, all still lit.\n\nI know we agreed to sell the mailship. I need her for one last run. Keep my end of the scarf warm.',
    },
    cave: {
      prompt: 'I drink through a hundred straws, clap with a thousand hands and keep a diary in rings. What am I?',
      options: ['A mushroom', 'A tree', 'A rain cloud'],
      answer: 1,
      hint: 'Look at the circles on a freshly cut stump.',
    },
    dungeon: {
      prompt: 'Three stones must be laid in a line. Rain comes before Seed. Sun comes after Rain but before Seed. Which stone goes in the middle?',
      options: ['Sun', 'Seed', 'Rain'],
      answer: 0,
      hint: 'Rain has to be first, and Seed has to be last.',
    },
    victory: 'The stag sheds its iron antlers. Nestled in the moss is the Seed Sigil. You can craft a warp drive now. Moth’s first route leads down to Hell.',
  },
  {
    name: 'Cinderdeep',
    subtitle: 'The foundries of Hell',
    town: 'Furnace Row',
    village: 'Sootbank',
    boss: 'The Iron Maw',
    sigil: 'Coal Sigil',
    angel: 'A thing in the dark learned to hunt by lamplight. We forged four guardians to bolt the road behind your sister. They have very strict orders.',
    villager: 'Nell sat by this fire all winter, sending sparks up the chimney in pairs. One morning two sparks came back down.',
    merchant: 'Even down here, a little wood goes a long way. Light a campfire before you face the Maw. It helps to have somewhere warm to come back to.',
    letter: {
      title: 'A note on scorched paper',
      from: 'Nell, Sootbank forge',
      body: 'The lights went out below the ash sea. Then I tapped twice on Moth’s bell. Thirty-one pairs of sparks rose through the soot!\n\nThey can hear us. The smith says a bell can reach farther than a ship. I’m taking ours to Heaven to find out how.',
    },
    cave: {
      prompt: 'Born in a hearth, I climb without feet. The tighter you shut the chimney, the more of me you meet. What am I?',
      options: ['A flame', 'An ember', 'Smoke'],
      answer: 2,
      hint: 'I leave a black coat on the inside of a chimney.',
    },
    dungeon: {
      prompt: 'The forge lift only moves with exactly 12 stones of weight. A smith aboard weighs 5. Which pair of ingots must join her?',
      options: ['2 and 4', '3 and 4', '3 and 5'],
      answer: 1,
      hint: 'Take the smith’s weight away from 12. The two ingots must add up to what is left.',
    },
    victory: 'The Maw opens one last time. Its glowing tongue is the Coal Sigil. A bright seam splits the smoke, tracing the way to Heaven.',
  },
  {
    name: 'Highmere',
    subtitle: 'The tide pools of Heaven',
    town: 'Aureole',
    village: 'Kite End',
    boss: 'The Gilded Heron',
    sigil: 'Wing Sigil',
    angel: 'I taught Nell to fold the distance between two bells. She tested it on my lunch. My soup arrived at the forge with steam still on it.',
    villager: 'She bought thirty-one little bells. I asked how she would carry them down. She winked and said, “In my pockets, very quietly.”',
    merchant: 'The Heron guards the last bright gate. Beyond it, even angels carry matches. Stock up while you can still see the price tags.',
    letter: {
      title: 'A feather for a stamp',
      from: 'Nell, south pier of Heaven',
      body: 'Moth only has one seat. I’ve sent her back to you and taken the long stairs down.\n\nEach sigil is a piece of a bell. Bring all four to Moth and we can fold the road home. I’ll put a little bell in every house so nobody gets left behind.',
    },
    cave: {
      prompt: 'I slip through a window without breaking it, show you the dust in the air and reach you before thunder. What am I?',
      options: ['Light', 'Wind', 'A feather'],
      answer: 0,
      hint: 'A single flash of me can turn midnight into noon.',
    },
    dungeon: {
      prompt: 'One angel holds the key. Exactly one tells the truth.\nAda says “I have it.”\nOrr says “Ada has it.”\nKit says “I don’t have it.”\nWho holds the key?',
      options: ['Ada', 'Kit', 'Orr'],
      answer: 2,
      hint: 'Ada and Orr make the same claim. They cannot both be telling the truth. That leaves Kit as the truthful one.',
    },
    victory: 'The Heron folds into a single golden feather. The Wing Sigil hums in your palm. Far below the pier, a little brass bell answers.',
  },
  {
    name: 'The Hush',
    subtitle: 'The sea of darkness',
    town: 'Last Watch',
    village: 'Wick’s End',
    boss: 'The Lantern Eater',
    sigil: 'Bell Sigil',
    angel: 'The last guardian swallowed the thing that hunted the lights. It has been hungry ever since. Free the Bell Sigil and the people below can light their lamps again.',
    villager: 'The postwoman passed through here yesterday. She was all grown up. Still had that crooked grin. Left something for you.',
    merchant: 'We trade by touch here. A coin has a milled edge. A shroom has a soft one. You’d be surprised how often people try.',
    letter: {
      title: 'Still here',
      from: 'Nell, 8 Lantern Lane, Lowbell',
      body: 'I’m writing this in our kitchen. The kettle still whistles flat. There are thirty-one bells hung and ready.\n\nWhen the last guardian falls, go back to Moth. Ring for us. I’ve got my boots on and the whole town has been practicing the reply.',
    },
    cave: {
      prompt: 'I borrow your voice and give it right back. I know every word you know, but I can never speak first. What am I?',
      options: ['A shadow', 'A letter', 'An echo'],
      answer: 2,
      hint: 'Call into the mouth of a deep cave and listen.',
    },
    dungeon: {
      prompt: 'A town lights its windows in a pattern. On the first beat, 1 glows. Then 3, then 7, then 15. How many windows glow on the fifth beat?',
      options: ['31', '23', '30'],
      answer: 0,
      hint: 'Each time, double the lights you see and add one. Nell counted them all on the day of the fall.',
    },
    victory: 'The Lantern Eater cracks like a clay pot. Seven years of stolen light spill out. The Bell Sigil rings twice. Take it back to Moth.',
  },
];

export const ending = 'The four sigils fit around the crack in Moth’s bell. You tap twice.\n\nThirty-one bells answer. The sky folds like a letter, and Lowbell settles into the orchard, right where it used to be.\n\nNell steps out of the kitchen. You’re both taller now. For a terrible second you think the scarf won’t reach.\n\nThen she takes two steps closer.';

export const relics = [
  { name: 'Brass thimble', description: 'A dent for every needle Nell bent knitting your scarf. She insists there were only three.' },
  { name: 'Orchard token', description: 'Good for one basket of windfalls or a ride in the wheelbarrow. You always chose the ride.' },
  { name: 'Spore print', description: 'A little purple galaxy on the back of a market receipt. A mushroom made it overnight.' },
  { name: 'Glass match', description: 'The flame inside leans toward the nearest campfire, even when the wind blows the other way.' },
  { name: 'Smith’s tooth', description: 'An iron tooth with a tiny maker’s mark. Someone took the time to engrave a smile on it.' },
  { name: 'Ash pearl', description: 'A hundred winters of soot pressed around one bright seed. Warm enough to hatch something.' },
  { name: 'Soup spoon', description: 'Property of the angel on lunch duty. One end smells distinctly of brimstone.' },
  { name: 'Cloud anchor', description: 'Small enough to pin a cloud to a kite string. The warning label says to let go before rain.' },
  { name: 'Stair ticket', description: 'One way, all the way down. Nell doodled a pair of very tired boots in the margin.' },
  { name: 'Night compass', description: 'The needle turns toward the last place someone said your name out loud.' },
  { name: 'Wax earplugs', description: 'Sold in pairs at Last Watch. A surprising number of sailors here snore.' },
  { name: 'Spare house key', description: 'The paint has worn away, but your thumb knows the shape. Number 8, Lantern Lane.' },
];
