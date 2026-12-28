// Permanent IDs, appended after the relic weapons. These designs use the
// normal equipment slots and combat stats but have independent recipes.
const designs=[
  ['Ranger’s hide vest','armor','Torso',1,0,7,8,{defense:.06,bow:2},'Soft leather under the drawing arm gives the bowstring room to pass.'],
  ['Ranger’s hide chaps','legs','Legs',2,1,7,8,{defense:.03,bow:2},'Double stitching keeps the trousers quiet in thorn country.'],
  ['Ranger’s hide coif','helmet','Helmet',2,1,7,8,{defense:.02,bow:1},'The long ear flaps keep out the wind without dulling the sound of hooves.'],
  ['Copperwood buckler','shield','Shield',1,0,7,9,{defense:.05},'Copper from the west cut rings twice when a blade hits the centre boss.'],
  ['Ironwake sword','sword','Sword',3,1,10,10,{attack:6},'Three folds of south seam iron, quenched in cold spring water.'],
  ['Ironwake hauberk','armor','Torso',4,2,10,10,{defense:.15},'Every third row of links is stamped with the old royal seal.'],
  ['Courier’s windlass','crossbow','Crossbow',5,2,6,11,{bow:8},'A messenger’s crossbow with a leather sling and a copper winding key.'],
  ['Bellkeeper’s loop','ring','Ring',4,2,7,9,{magic:4,defense:.01},'A warm little ring made from the bell that warned the miners.'],
  ['Ash runner’s boots','boots','Boots',6,2,4,11,{defense:.03,attack:2,bow:2},'Coalpine soles leave no trace on the hot roads of Sootbank.'],
  ['Lanternwatch clasp','charm','Necklace',8,3,9,12,{attack:3,bow:3,magic:5},'Each lamp on the clasp burns for a town on the lost mail route.'],
  ['The Twentyfold Band','band','Band',12,3,8,12,{attack:5,magic:5,bow:5,gun:5,defense:.04},'The completed register of the Free Guild, worn on the wrist that signed it.']
]
export const guildGear=designs.map(([name,slot,type,level,tier,material,rune,bonus,lore],n)=>Object.freeze({
  id:7217+n,guild:true,name,slot,type,level,tier,material,rune,bonus:Object.freeze(bonus),lore,
  realm:0,icon:slot,rarity:['Common','Uncommon','Rare','Epic'][tier]
}))
