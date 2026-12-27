// Story mode keeps the original four sigils as travel credentials. Each
// court releases its seal differently. The reader can keep old save flags.
export const acts=[
  ['The counterfeit king','The bells of Lowbell toll once for each of its thirty-one homes. This morning a thirty-second bell rang. Nell has stitched the address of its owner into her mail.'],
  ['The siege of Furnace Row','The regent has offered to end a miners’ strike with a bombardment. The troops have no idea that their families are still below the city.'],
  ['Above the white line','Aureole owns the only press that can copy a royal seal. A courier climbing the high pass has the original. Three different armies want her dead.'],
  ['The empty chair','The dead have kept a seat for Lowbell at the last court. Someone wearing your sister’s coat has been voting in it.']
]
export function chapters(s){
  const a=s.saga||{},royal=a.banner==='crown',rescue=a.siege==='lift'
  return [
    [
      {name:'A second signature',place:'city',scene:'watchpost',
        task:'Find the sealed summons in Petalport square. Decide who may read Nell’s evidence.',
        text:'“I sign my orders with a pear pip,” King Orren whispers. “The warrant that sent my soldiers to burn Lowbell bears a thorn.” A dark elf steps from behind the throne. She holds out her empty hands. “Your Majesty, that was my mother’s seal. She died before you were born.”',
        choice:'banner',options:[['Trust the king','crown'],['Follow the elf','thorns']]},
      royal?{name:'The green ambush',place:'rainforest',scene:'camp',foes:['jade-mantis','orchard-spider'],
        task:'Defend the royal dispatch in Orchid Jungle. Kill both marked ambushers, then open the satchel.',
        text:'The satchel is still warm. Under a false bottom lie two sets of identical orders, one for each army. Both tell their readers to expect the enemy in the snow.'}:
        {name:'The thorn witness',place:'elfwood',scene:'graveyard',foes:['briar-seer','orchard-spider'],
        task:'Break the regent’s cordon in the dark elf forest. Search the roots for a letter.',
        text:'“My name is Leth. I cut the seal off Mother’s finger myself. I sold it to a man who paid in counterfeit snow crowns. Please find him before the king finds my brother.”'},
      {name:'The thirty-second bell',place:'tundra',scene:'observatory',
        task:'Climb Whitepine Reach. Find the frozen bell in the snow and work out which house is missing.',
        text:'Nell has scratched four numbers into the ice. “The foundry ships bells in pairs. Thirty-one homes, one bell for the road home. How many pairs must cross the pass?”',
        riddle:['15 pairs','16 pairs','32 pairs'],answer:1,hint:'Count the bell for the journey too. Divide the total by two.'},
      {name:'The treasury under the orchard',place:'quarry',depth:2,scene:'dungeon',treasure:36,
        task:'Descend to B2 in the marked quarry. Clear each floor and open the brass payroll chest.',
        text:'A ledger lies under the crowns. “Paid to Regent Sable for one false war, to be fought by others.” A familiar thread marks a page. Nell has underlined the name of the ironworks three times.'}
    ],
    [
      {name:'Siege orders',place:'harbor',scene:'caravan',
        task:'Read the courier’s last orders near the landing forge. Choose what to save.',
        text:'A scout puts a red flare in your hand. “Feed the lift and we can bring up the prisoners. Fire the guns and we keep the city walls. The same coal cannot do both.” Behind her, the first shell lands in the hospital garden.',
        choice:'siege',options:[['Power the lift','lift'],['Hold the wall','wall']]},
      rescue?{name:'The last cage',place:'sulfur',scene:'watchpost',cost:{ore:4,wood:2},
        task:'Bring 4 star ore and 2 heartwood to the jammed lift in Brimstone Flats. Dodge the vents.',
        text:'A boy climbs out carrying a helmet full of teeth. “The gears kept slipping,” he says. “The engineer took them out of his own machine.” The walls have fallen. The miners are alive.'}:
        {name:'Black glass battery',place:'obsidian',scene:'watchpost',foes:['iron-scorpion','slag-hound'],
        task:'Take the battery on Glass Spires. Defeat its two sentries and turn the guns.',
        text:'The first shot knocks down the empty bridge. The second lands among the siege engines. The city stands. No one can hear the tapping from below anymore.'},
      {name:'The ink that burns',place:'ruins',depth:3,scene:'dungeon',treasure:54,
        task:'Enter the ruined vault and fight down to B3. Bring oxygen. Read the letter in the pay chest.',
        text:'“I never sent a fleet. Sable sold the same furnace twice, to the miners and the crown. Each shell they fire is another debt he owns. Meet my courier above the clouds.” — Nell',
        seal:'cave'},
      {name:'The armistice',place:'badlands',scene:'fair',foes:['coal-spider','cinder-drake'],
        task:'Defeat the regent’s beasts at the siege lines in the furnace wastes, then deliver the ledger.',
        text:rescue?'The freed miners pull the chains off the Iron Maw. The guns fall silent, one after another. Their foreman gives you a red scarf and safe passage.':'The gunners lower their flags. On a broken shield someone has written the names of the men left in the mine. You fold it into your pack. The Iron Maw is loose.',
        seal:'dungeon'}
    ],
    [
      {name:'The high road',place:'highlands',scene:'watchpost',foes:['storm-roc'],
        task:'Light the pass beacon above Aureole. Defeat the roc circling the ridge. A torch helps in fog.',
        text:'A rope runs from the beacon into the clouds. When you pull, a basket rises. Inside is a warm cup of tea, a severed glove and a message. “I am still climbing. Keep the fire lit.” — Oona'},
      {name:'The broken signal',place:'tundra',scene:'camp',cost:{wood:3,crystal:1},
        task:'Rebuild the second beacon in the snow with 3 heartwood and 1 aether.',
        text:'The fire catches. A courier in a torn coat crosses the last span on her knees. “The bridge was cut from our side,” she says. She hands you the regent’s cipher, still wet with snow.'},
      {name:'A mirror in the clouds',place:'observatory',scene:'observatory',
        task:'Decode Oona’s signal at the observatory. The order of the lamps is reversed in the lens.',
        text:'In the telescope the lamps burn blue, red, then gold from left to right. “The mirror turns left into right,” Oona wrote. “Repeat the true sequence to open the press.”',
        riddle:['Red, blue, gold','Blue, red, gold','Gold, red, blue'],answer:2,hint:'The rightmost lamp in the lens is the first lamp on the tower.',seal:'cave'},
      {name:'The snow crown',place:'quarry',depth:4,scene:'dungeon',treasure:75,
        task:'Recover the stolen printing plates on B4 of the Cloud Crypt. Take spare air and a lantern.',
        text:'Each coin is stamped with a different king. Only the face on the last one is familiar. The regent has been minting crowns with Nell’s portrait for seven years.'},
      {name:'Judgment in the sky',place:'city',scene:'sanctuary',
        task:'At the steps of Aureole, decide who controls the plates. Your decision follows you to the last court.',
        text:'Oona holds out the die. “Break it and nobody can forge another order. Keep it and we can summon the regent’s whole army to a place where they can see his crimes.”',
        choice:'press',options:[['Break the plates','free'],['Call the army','summon']],seal:'dungeon'}
    ],
    [
      {name:'An empty uniform',place:'graveyard',scene:'graveyard',foes:['void-widow'],
        task:'Defeat the widow in the graveyard. Inspect the coat left on the thirty-second stone.',
        text:'Every button is sewn on backwards. Nell always did that so she could fasten them with gloves. In the pocket you find a map of the Moonless Mine. Five short lines mean five floors down.'},
      {name:'The sleepless treasury',place:'ruins',depth:5,scene:'dungeon',treasure:120,
        task:'Clear all five floors. Defeat the sentinel and search the hidden chest behind the vault.',
        text:'Beneath the gold, thirty-one deeds in your sister’s name. A last letter, written in charcoal. “The court only hears landowners. I bought every house. Now I need someone to give them all back.”',seal:'cave'},
      {name:'The regent’s last guard',place:'badlands',scene:'watchpost',
        foes:a.press==='summon'?['bone-drake','grief-wyrm','void-widow']:['bone-drake','grief-wyrm'],
        task:'Cross the ash field and break the royal guard. Search the abandoned war standard.',
        text:a.press==='summon'?'An entire army stands behind the regent. As you read out the names from the ledger, one soldier kneels. Then another. Finally the regent is kneeling too.':'With the plates destroyed, Sable cannot call for reinforcements. You find him hiding under the banner, writing his own pardon in pencil.'},
      {name:'The last vote',place:'city',scene:'sanctuary',
        task:'Bring the deeds to Last Watch. Decide who owns Lowbell when its bells ring again.',
        text:(royal?'Orren takes off his crown. “You trusted me once. Let me give them a home.”':'Leth lays a thorn on the empty chair. “No more orders in the names of the dead.”')+' A hand reaches through the veil and puts a pen in yours. It is your sister’s.',
        choice:'verdict',options:[['Return the crown','king'],['Give the deeds away','commons']],seal:'dungeon'}
    ]
  ]
}
export function aftermath(s){
  const a=s.saga
  return (a.verdict==='king'?'Orren opens the palace to the families of Lowbell. Every year the crown must answer to thirty-one households.':'The thirty-one families elect a ferryman as their first speaker. They put the throne to good use as a bench at the docks.')+
    (a.siege==='lift'?' The miners bring the bell home by hand.':' A red flag flies over the empty lift at Furnace Row.')+
    (a.press==='summon'?' The soldiers melt their swords into doorbells.':' Oona opens a school in the old printing house.')
}
