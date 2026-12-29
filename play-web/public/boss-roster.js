import {biomes} from './frontier.js'

// In addition to setting the animation, the form determines the full attack
// cycle. Each chapter teaches a different way to create a damage window.
const court=[
  ['bandit','The Bandit King',1200,22,'fire','#ffb740','#8e3844','Powder kegs',
    'Run between the bombs. Knock down his reinforcements before they flank you.'],
  ['brood','The Broodmother',2400,27,'spark','#deff78','#81428a','Nursery web',
    'Escape the silk cross before it closes. Kill the hatchlings before the poison falls.'],
  ['mammoth','The Frozen Mammoth',3800,37,'frost','#9afaff','#5277ad','Tusk charge',
    'Step out of the charge lane. Attack while the mammoth recovers, then watch for falling ice.'],
  ['stag','The Briar Stag',5500,41,'spark','#a9ec76','#387761','Thorn burst',
    'Escape the roots. Strike the glowing heart during Green spring to stop regeneration.'],
  ['knight','The Forgotten Knight',7500,49,'frost','#c9edff','#566499','Mirror guard',
    'Stop attacking the raised shield. Parry or break it with fire and frost, then punish the opening.'],
  ['maw','The Iron Maw',12000,57,'fire','#ffad40','#95344e','Furnace cross',
    'Stand diagonally from the furnace. Leave the lava lanes and strike the white-hot core after Overheat.'],
  ['leviathan','The Leviathan',18000,64,'frost','#64fff4','#335093','Undertow',
    'Move away from the vortex as it pulls you in. A submarine stabilizes you against the current.'],
  ['executioner','The Neon Executioner',24000,69,'spark','#61faff','#b233bc','Cutting grid',
    'Dodge the grid and its mirror image. The red pulse briefly jams your special if it hits.'],
  ['dragon','The Ancient Dragon',35000,77,'fire','#ffdb7e','#c34d42','Dragonfire',
    'Move across the fan. Arrows and spells reach the dragon in flight. Counter after its dive.'],
  ['heron','The Gilded Heron',45000,82,'frost','#fff4a3','#8c79c5','Featherfall',
    'Step between the falling stars. Run against the crosswind or dodge through the lightning.'],
  ['sable','Regent Sable',65000,91,'spark','#fc9aff','#654782','Stolen technique',
    'Sable copies your weapon and guards against its next hit. Change styles or wait out his counter.'],
  ['eater','The Lantern Eater',100000,100,'spark','#7bffec','#562e75','Black tide',
    'Hide inside the tide or beyond its edge. Keep moving as the next bell strikes your previous positions.']
]
const followups={
  bandit:['Pistol volley','Sabre lunge'],
  brood:['Venom pools','Fang drop'],
  mammoth:['Avalanche','Ice shelf'],
  stag:['Root snare','Green spring · Strike!'],
  knight:['Twin lances','Greatsword'],
  maw:['Lava flood','Overheat'],
  leviathan:['Tentacles','High water'],
  executioner:['Hologram','EMP pulse'],
  dragon:['Cracking ground','Sky dive'],
  heron:['Crosswind','Fork lightning'],
  sable:['Reversal','Royal decree'],
  eater:['Borrowed hours','Final bell']
}
export const storyBosses=Object.fromEntries(court.map(([id,name,hp,damage,element,color,shade,attack,cue])=>
  [id,{id,form:id,name,hp,damage,element,color,shade,attack,cue,moves:[attack,...followups[id]]}]))
export const realmBosses=['stag','maw','heron','eater'].map(id=>storyBosses[id])

// Survey vaults share combat families with their campaign counterparts. The
// deeper, unmarked expedition on each planet has a second family, a staggered
// attack cycle and a unique secret champion.
const planets=[
  ['leviathan',9400,'The Pearl Widow','brood'],
  ['stag',10500,'The Icebound Marshal','knight'],
  ['bandit',13000,'Blisterwing','dragon'],
  ['maw',8800,'Saint Copper','executioner'],
  ['mammoth',12600,'The Prism Thief','sable'],
  ['stag',8400,'Vineheart','brood'],
  ['heron',14300,'The Hollow Monsoon','leviathan'],
  ['leviathan',16400,'The Gaslight Bride','eater'],
  ['knight',11600,'Buried Sun','maw'],
  ['sable',18700,'The Unlit Bell','eater'],
  ['brood',14000,'Caustic Dawn','heron'],
  ['executioner',15800,'Admiral Flint','bandit'],
  ['eater',22500,'The Last Keeper','stag'],
  ['bandit',16800,'The Battle Tusk','mammoth'],
  ['dragon',18900,'The Unmoored','leviathan'],
  ['executioner',21400,'The Glass Regent','sable']
]

function surveyProfile(row,i,hidden){
  const [form,hp,secret,other]=row
  const template=storyBosses[hidden?other:form]
  return {...template,id:(hidden?'deep-':'survey-')+i,name:hidden?secret:biomes[i].boss,
    hp:hidden?2*hp:hp,damage:Math.ceil(hp/640)+(hidden?57:34),hidden,
    color:hidden?'#fff2b0':template.color,shade:biomes[i].tint,offset:(i+(hidden?1:0))%3}
}
export const surveyBosses=planets.map((row,i)=>surveyProfile(row,i,false))
export const hiddenBosses=planets.map((row,i)=>surveyProfile(row,i,true))
export const sentinels=['brood','knight','dragon','sable'].map((id,i)=>({
  ...storyBosses[id],id:'sentinel-'+i,name:['Orchard','Furnace','Sky','Ash'][i]+' Sentinel',
  hp:[1700,4500,11600,18000][i],damage:[24,38,55,71][i]
}))

export function guardianStats(r,frontier,deep=false){
  return (deep?hiddenBosses:surveyBosses)[frontier]??(deep?sentinels:realmBosses)[r]
}

export function storyEnemy(id,key,x,y,guardPost){
  const profile=storyBosses[id]
  return {id:key,kind:'guardian',x,y,homeX:x,homeY:y,phase:0,v:0,champion:true,
    guardPost,profile,element:profile.element,hp:profile.hp,max:profile.hp}
}
