// IDs append after the first 15 outfits. The forging tier sets the sprite
// geometry and salvage yield only. None of these relics have a forge recipe.
const relics=[
  ['Crown of the Forgotten King','helmet','Helmet',7,'Defense',48,{defense:.08,magic:9},'Keen eye · +8% critical chance.'],
  ['Veilstep Boots','boots','Boots',9,'Defense',52,{defense:.04,bow:9},'Shadow walk · +8% dodge.'],
  ['Seal of the Last Judge','ring','Ring',2,'Defense',56,{magic:13,gun:10},'True aim · +8% accuracy.'],
  ['Serpent of the East','charm','Necklace',0,'Defense',60,{attack:10,gun:8,magic:8},'Venom · Critical strikes poison for five seconds.'],
  ['Eclipse Greatsword','sword','Sword',9,'Swordsmanship',86,{attack:57},'Sundering edge · Cut a bleeding wound on every hit.'],
  ['Perihelion','gun','Gun',6,'Marksmanship',89,{gun:60},'Overdrive · Reduce time between shots by 18%.'],
  ['Horizon String','bow','Bow',8,'Archery',92,{bow:61},'Briar tip · Every arrow poisons for five seconds.'],
  ['Axis of Winter','staff','Staff',10,'Magic',95,{magic:63},'Winter lock · Critical strikes freeze ordinary foes for two seconds.']
]
export const eliteHeirlooms=relics.map(([name,slot,type,material,skill,need,bonus,passive],i)=>{
  const ancient=i<4
  return Object.freeze({id:7288+i,heirloom:true,slot,name,type,material,skill,need,bonus:Object.freeze(bonus),passive,
    rarity:ancient?'Ancient':'Celestial',level:ancient?18:35,tier:4,rune:8+i%4,
    color:ancient?'#ff9a72':'#75ffef',realm:Math.floor(material/3),icon:slot,
    source:ancient?'Elites, lair keepers and bosses · 1 in 240 for an Ancient piece.':
      'Celestial weapon · 1 in 1,200 from elites, 1 in 300 from lair keepers and bosses, 1 in 100 from Thrones.'})
})
// Append after Axis of Winter. These have their own drop rolls and never
// enter the two four-piece elite tables.
export const hellWeapons=[
  ['Staff of Hell','Staff','Magic',{magic:72},'#ff745e'],
  ['Hellgun','Gun','Marksmanship',{gun:77},'#ff9f48']
].map(([name,type,skill,bonus,color],i)=>{
  const slot=type.toLowerCase()
  return Object.freeze({id:7296+i,heirloom:true,infernal:true,slot,name,type,material:5,skill,need:95,
    bonus:Object.freeze(bonus),color,rarity:'Infernal',level:35,tier:4,rune:13+i,realm:1,icon:slot,
    passive:'Each hit adds 10 burn damage per second, up to 50, and refreshes the burn for 4 seconds.',
    source:'Defeat a Hell Beast at night. Each weapon has its own 1 in 1,000 chance to drop.'})
})
export const heirlooms=[...eliteHeirlooms,...hellWeapons]
export const heirloomFor=id=>heirlooms[id-7288]
export const rarityOrder=['Common','Uncommon','Rare','Epic','Legendary','Mythic','Ancient','Celestial','Infernal']

export function rollHeirloom(e,random=Math.random){
  if(!(e.elite||e.native?.lair||e.boss||e.profile))return
  const chance=e.throne!=null?100:e.boss||e.native?.lair||e.profile?300:1200
  const roll=random(),group=roll<1/chance?4:roll<1/chance+1/240?0:-1
  if(group!==-1)return eliteHeirlooms[group+Math.floor(random()*4)]
}

// Remember acquisition, not generation of a ground drop. Store the IDs only,
// including designs already held in the vault on first loading an older save.
export function recordDesign(armory,id){
  const log=armory.collection??=[]
  if(!log.includes(id))log.push(id)
}
