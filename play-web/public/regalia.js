// Set and piece order are permanent save IDs. Each piece can be mixed
// with ordinary gear. The same palette drives icons and the field sprite.
export const uniforms={
  mage:['Mage','Magic','magic'],
  ranger:['Ranger','Archery','bow'],
  knight:['Knight','Swordsmanship','attack'],
  gunner:['Gunner','Marksmanship','gun'],
  space:['Astronaut','Engineering','ore']
}
const sets=[
  ['mage',1,3,2,'Stargazer','201239 392763 574395 7375d7 9fcdf8 e6ffff','ffc768',
    'Stargazer hood','Stargazer robes','Stargazer silk','Shooting Star','wand',
    'Apprentices stitch their first constellation in gold along the hem.'],
  ['mage',2,30,8,'Tide oracle','161339 242858 1f537e 298fac 70e8d9 d0ffef','f8db84',
    'Oracle veil','Robes of the Drowned Moon','Tide silk','The Undertow','staff',
    'The last oracle of Highmere read the future in a bowl of dark water.'],
  ['mage',3,72,10,'Death','140d22 251435 472357 6e3989 a776d9 e6cbff','79ffce',
    'Cowl of Death','Robes of Death','Shroud of Death','Last Whisper','wand',
    'Thirty-one names line the fold. In the dark, a green flame follows your hand from one to the next.'],
  ['ranger',1,2,0,'Greenbriar','172128 243931 316047 549958 9ccf71 e5f191','ffb74e',
    'Greenbriar hood','Greenbriar leathers','Greenbriar chaps','Briar string','bow',
    'Sporewick hunters tuck a sunbird feather into the hood after their first clean shot.'],
  ['ranger',2,27,6,'Cloud hawk','171633 23335b 345978 4a93ad 84deda dbfff4','ffcf68',
    'Cloud hawk hood','Cloud hawk mantle','Cloud hawk wraps','Highwind','crossbow',
    'A plume of sky silk shows the direction of the wind above the cloud line.'],
  ['ranger',3,75,9,'Thorn queen','191223 29223d 3c4053 3a7971 60c891 c6f291','ff8555',
    'Blackthorn hood','Mantle of the Thorn Queen','Blackthorn gaiters','The Heartwood Oath','bow',
    'The queen stepped into a hedge in full view of her guards. No one saw her emerge.'],
  ['knight',1,2,1,'Redwatch','1b1429 3b2844 653444 9c4951 e87959 ffbf80','ffc953',
    'Redwatch helm','Redwatch plate','Redwatch greaves','Redwatch claymore','sword',
    'A rose iron crest marks the soldiers who kept the bridge open during the evacuation.'],
  ['knight',2,33,4,'Sunforge','1c1833 39344c 70524d b77840 f8b443 ffed94','e65041',
    'Sunforge sallet','Sunforge cuirass','Sunforge tassets','Daybreak','sword',
    'The plates are tempered in daylight caught beneath Cinderdeep’s ash.'],
  ['knight',3,78,7,'Oathkeeper','17182e 342e55 494971 808db0 c2d9ee fffbec','ffbe47',
    'Oathkeeper crown','Aegis of the Last King','Oathkeeper platelegs','Crown Sunder','sword',
    'Seven strokes of a hammer to seal an oath. Only the king’s own sword can break it.'],
  ['gunner',1,5,1,'Soot runner','201529 38233a 5a3542 925347 cc794c ffb967','64f4ec',
    'Soot runner goggles','Soot runner jacket','Soot runner cargos','Hot Brass','gun',
    'The rounds in the bandolier are stamped with the return address of the forge.'],
  ['gunner',2,36,5,'Afterburn','1d1224 381f37 762e41 c94139 f87930 ffcb5a','9dffef',
    'Afterburn visor','Afterburn rig','Afterburn holsters','Redline','gun',
    'Veterans of Furnace Row still carry a single round from the last night of the siege.'],
  ['gunner',3,81,11,'Zero hour','141329 222240 353456 514887 866bee c4b2ff','ff5894',
    'Zero hour optics','Zero hour rig','Zero hour holsters','Midnight Rail','gun',
    'Neon Meridian’s last train runs without a driver. Its guards still report for duty.'],
  ['space',1,4,2,'Moonwalker','141931 34445c 608794 92bec7 dceadf fff7d2','ffab43',
    'Moonwalker dome','Moonwalker suit','Moonwalker seals','Crater pick','pick',
    'Tiny scorch marks on the seals record the first test flight of the mailship Moth.'],
  ['space',2,29,7,'Solar diver','201b38 41365a 695070 b97c5c f9b744 fffacb','86eeff',
    'Solar diver dome','Solar diver suit','Solar diver seals','Corona drill','pick',
    'A gold film across the visor holds back the glare of the solar mines.'],
  ['space',3,70,11,'Event horizon','110e25 202241 2c3c68 43599f 38aad7 a2fdff','ed82ff',
    'Horizon dome','Event horizon suit','Horizon seals','Singularity drill','pick',
    'The telemetry still shows a second heartbeat on the far side of the glass.']
]
export const regalia=sets.map(([style,rank,need,material,name,colors,accent,helm,coat,legs,weapon,slot,lore],index)=>{
  const [label,skill,stat]=uniforms[style]
  return {index,style,rank,need,material,name,palette:colors.split(' ').map(c=>'#'+c),accent:'#'+accent,
    pieces:[helm,coat,legs,weapon],slot,lore,label,skill,stat}
})
const types={armor:'Torso',helmet:'Helmet',legs:'Legs',wand:'Wand',staff:'Staff',bow:'Bow',crossbow:'Crossbow',sword:'Sword',gun:'Gun',pick:'Pick'}
export const regaliaGear=regalia.flatMap(set=>set.pieces.map((name,i)=>{
  const {index,style,rank,need,material,lore,skill,stat}=set
  const slot=['helmet','armor','legs',set.slot][i],tier=[1,3,4][rank-1]
  const weapon=i===3,torso=i===1
  const guard=(torso?4:1)*rank+(style==='knight'?(torso?7:3):style==='space'?2:0)
  const bonus=weapon?{[stat]:style==='space'?rank:rank*5+2}:
    {defense:guard/100,[stat]:style==='space'?1:rank+Number(torso)}
  if(style==='space'&&torso)bonus.wood=rank
  return Object.freeze({id:7228+4*index+i,uniform:index,slot,name,type:types[slot],icon:slot,
    material,tier,rune:index%8,realm:Math.floor(material/3),rarity:['Uncommon','Epic','Legendary'][rank-1],
    level:[2,10,17][rank-1],skill,need:need+(weapon?[3,8,12][rank-1]:0),bonus:Object.freeze(bonus),lore})
}))
