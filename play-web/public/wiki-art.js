import {fishSprite} from './art/fish.js'
import {grid,inks,ink,ivory,gold,steel,teal,glyphs} from './art/gear.js'
export {gearArt} from './art/gear.js'
import {companionArt} from './companions.js'
import {rareArt} from './scarcity.js'
import {actor} from './art/actors.js'
import {heraldry} from './art/citizens.js'
import {portrait} from './art/portraits.js'
import {culture} from './cultures.js'
import {bloomActors} from './art/bloomreach.js'
import {scenery} from './art/scenery.js'
import {peak} from './art/mountains.js'
import {facades} from './districts.js'
import {townscape} from './art/townscape.js'
import {royal} from './art/royal.js'
import {vessel,corsair,raider,meteor,sentry} from './flight.js'
import {icon} from './art/icons.js'
import {siteArt} from './art/ocean.js'
import {cavernGate} from './art/caverns.js'
import {frontierPacks,seams,cavePacks} from './frontier-ecology.js'
import {bestiary} from './wildlife.js'
import {raiders} from './raider-roster.js'
import {champions} from './lairs.js'
import {frontierSprite} from './art/frontier-fauna.js'
import {guardianSprite} from './art/guardians.js'
import {storyBosses,surveyBosses,hiddenBosses,realmBosses,sentinels} from './boss-roster.js'
import {thrones} from './mythics.js'
import {fieldMaterials,mints} from './regions.js'
import {raw} from './harvests.js'
import {cargoArt} from './cargo.js'

const terrain='tree bush rock ore shroom flower log stump cactus house market tower cave dungeon'.split(' ')
const court='palace king spire relay shuttle guard lunar'.split(' ')
const cast='hero fire chest sign letter shrine villager angel slime bat wraith demon crawler guardian cow'.split(' ')
const bosses={chief:Object.values(storyBosses),'survey-guardian':surveyBosses,'hidden-guardian':hiddenBosses,guardian:realmBosses,sentinel:sentinels,
  throne:thrones.map(q=>({...storyBosses[q.form],hidden:true,color:q.color}))}
const aliases={
  player:'hero',courier:'hero',merchant:'villager',smith:'villager',resident:'villager',npc:'villager',
  keeper:'angel',waystone:'shrine',camp:'fire',campfire:'fire',boss:'guardian',champion:'guardian',
  archive:'library',door:'gate',display:'book',caravan:'wagon',observatory:'tower',shipwreck:'ship',
  sanctuary:'angel',graveyard:'shrine',oasis:'well',watchpost:'tower',fair:'market',oona:'lunar',
  sunleaf:'flower',glowshroom:'shroom',tonic:'potion'
}
export function wikiArt(kind,variant=0,realm=0){
  const k=String(kind).toLowerCase()
  if(k==='hellbeast')return actor('hellBeast',0,1,1)
  if(k==='culture'){
    const c=culture(variant<4?{r:variant}:{frontier:variant-4})
    const citizen={id:c.id,variant:c.id*29093,name:c.names[0]}
    const bust=portrait({name:citizen.name,citizen},false)
    const plate=document.createElement('canvas')
    plate.width=60;plate.height=42
    const ctx=plate.getContext('2d')
    ctx.drawImage(bust.firstChild,0,0)
    ctx.drawImage(heraldry(c.id),35,11)
    return plate
  }
  if(k==='cargo')return cargoArt(variant)
  if(k==='submerged'||k==='echo'){
    const frame=k==='echo'?cavernGate({echo:true},{r:0},0):siteArt({kind:['wreck','home','home','city'][variant]},false,variant===2)
    const img=document.createElement('canvas')
    img.width=frame.width;img.height=frame.height
    img.getContext('2d').drawImage(frame,0,0)
    return img
  }
  const boss=Object.hasOwn(bosses,k)&&bosses[k][variant]
  if(boss||k==='raider'||k==='cavern'||k==='native'||k==='seam'||k==='wild'||k==='lair'){
    const native=boss?null:k==='raider'?Object.values(raiders)[variant]:k==='cavern'?cavePacks[variant]:k==='lair'?champions[realm][variant]:k==='wild'?bestiary[realm][variant]:k==='seam'?seams[variant]:frontierPacks[variant][realm]
    // A card and its open article coexist. Keep the shared sprite in the
    // renderer cache and give each DOM container an independent canvas.
    const frame=boss?guardianSprite(boss,2):frontierSprite(native,2),image=document.createElement('canvas')
    image.width=frame.width;image.height=frame.height
    image.getContext('2d').drawImage(frame,0,0)
    return image
  }
  if(k.startsWith('companion-'))return companionArt(k.slice(10))
  if(k.startsWith('rare-'))return rareArt(k.slice(5))
  if(Object.hasOwn(currencies,kind))return specimen('currency',kind)
  if(['moth','kestrel','sunbell'].includes(k))return vessel(['moth','kestrel','sunbell'].indexOf(k),1)
  const id=aliases[k]||k,v=variant&3,r=realm&3
  if(id==='corsair')return corsair(1)
  if(id==='raider')return raider()
  if(id==='drone')return sentry(1)
  if(id==='comet')return meteor()
  if(id==='ship')return vessel(v,1)
  if(court.includes(id))return royal(id,r,v,1)
  if(facades.includes(id))return townscape(id,r,v,1)
  if(id==='peak')return peak(r,v)
  if(terrain.includes(id))return scenery(id,v,r,1)
  if(cast.includes(id)||Object.hasOwn(bloomActors,id))return actor(id,v,1,0)
  return icon(id)
}

const mintStyles=mints.map((_,i)=>({tone:[8,10,5,7,11,6,8,6,10,9,2,5,9,4,11][i],glyph:[1,4,0,6,2,7,3,2,1,0,1,5,5,2,3][i]}))
const currencies={bloom:1,hellfire:4,halo:8,darkGold:7,darkMatter:11,coin:2}
const {sin,cos,abs,round,floor,sqrt}=Math
// Fieldbook specimens are drawn at a uniform scale independent of world art.
export function specimen(type,id){
  if(type==='raw')return cargoArt(id,raw)
  if(type==='field')return cargoArt(id,fieldMaterials)
  if(type==='fish')return fishSprite(Number(id))
  const {p,b,l,o,star,jewel,disc,rune,finish}=grid()
  const n=Number(id)||0
  if(type==='meal'){
    const m=inks[7]
    o(24,30,19,9,steel[2]);o(24,28,19,8,ivory);o(24,28,15,6,steel[4])
    if(n===4){
      o(24,27,16,11,teal[1]);o(24,24,16,7,teal[4]);o(24,24,14,5,inks[11][3])
      for(let i=0;i<6;i++)o(13+i*4,23+i%3,2,1,i%2?gold[4]:inks[6][4])
    }else if(n===1){
      for(const y of [20,28]){
        l(6,y+5,41,y-3,m[2])
        for(let i=0;i<5;i++)disc(12+i*6,y+4-i*2,4,inks[[4,6,7,1,2][i]])
      }
    }else{
      o(22,25,14,7,m[1]);o(22,23,14,7,m[4]);o(22,22,13,6,n===2?steel[5]:inks[4][3])
      for(let i=0;i<4;i++)l(14+i*5,19,11+i*5,25,m[2],1)
      if(n===3){disc(33,26,6,gold);o(11,28,5,3,inks[6][3]);o(25,29,3,3,inks[1][3])}
    }
    for(const x of [15,25,32])for(let i=0;i<7;i++)p(x+round(sin(i)),7+i,ivory)
  }else if(type==='material'){
    const m=inks[n]
    if(n%3===0){
      for(let j=0;j<21;j++)o(32-j,15+j,9,7,m[j===0?4:2])
      for(let i=-5;i<7;i+=3)l(32+i,12+i,10+i,34+i,m[i%2?4:1])
      disc(12,34,8,m);o(12,34,4,4,m[1]);o(12,34,2,2,m[4])
      l(25,20,20,10,m[2],2);p(20,8,m[5])
    }else if(n%3===1){
      for(const [x,y] of [[5,25],[13,13]]){
        for(let i=0;i<13;i++){
          const a=floor(i*.45)
          b(x+6-a,y+i,20+a*2,1,m[i<4?4:i<7?3:2]);b(x+8-a,y+i,4,1,m[5])
        }
        b(x+1,y+13,30,2,m[1])
      }
      star(35,13,3,ivory)
    }else{
      jewel(14,27,9,13,m);jewel(33,27,10,14,m);jewel(23,21,12,19,m);star(20,11,3,ivory)
    }
  }else if(type==='currency'){
    const mint=String(id).startsWith('mint')?mintStyles[Number(id.slice(4))]:null
    const m=inks[mint?.tone??currencies[id]??2]
    if(id==='darkMatter'){
      for(let i=0;i<100;i++){
        const a=i/16
        o(24+round(18*cos(a)),24+round(12*sin(a)-6*cos(a)),1,1,m[2+i%4])
      }
      jewel(24,23,12,18,m);rune(24,23,5,ivory)
    }else{
      disc(24,25,17,m);disc(24,23,17,m)
      o(24,23,12,12,m[1]);o(24,24,11,11,m[2])
      const symbol=mint?.glyph??{bloom:7,hellfire:6,halo:4,darkGold:5,coin:3}[id]??4
      for(let j=0;j<7;j++)for(let i=0;i<5;i++)if(glyphs[symbol][j]&(16>>i))b(17+3*i,14+3*j,3,3,m[5])
      star(13,11,3,ivory)
    }
  }else if(type==='relic'){
    const m=inks[[7,6,11,8,3,10,10,8,2,11,7,7][n]]
    if(n===0){
      o(24,15,10,8,m[4])
      for(let j=0;j<21;j++){
        const a=10+floor(j/6)
        b(24-a,15+j,a*2,1,m[3]);b(26-a,15+j,4,1,m[5])
        if(j%4===0)for(let x=22-a;x<33;x+=5)p(x,15+j,m[1])
      }
      b(10,35,28,4,m[2])
    }else if(n===1){disc(24,24,16,m);o(24,25,7,7,inks[1][3]);l(24,20,29,14,m[1],1)}
    else if(n===2||n===8){
      b(8,10,32,28,m[2]);b(9,11,30,25,ivory)
      if(n===2)for(let i=0;i<100;i++)p(24+round(cos(i)*i*.12),23+round(sin(i)*i*.1),m[2+i%3])
      else{for(let i=0;i<5;i++)b(13,15+4*i,15,2,m[2]);b(32,13,4,19,m[3])}
    }else if(n===3||n===6){
      l(10,39,33,14,m[2],3);l(9,38,32,13,m[5],1);disc(33,14,9,m)
      if(n===3)jewel(33,12,6,10,inks[4])
    }else if(n===4){
      for(let j=0;j<30;j++){const a=10-floor(j/3);b(24-a,10+j,2*a+1,1,steel[3]);b(24-a,10+j,3,1,steel[5])}
      rune(24,17,0,gold[4])
    }else if(n===5){disc(24,24,15,m);o(22,22,9,9,m[4]);star(18,16,4,ivory)}
    else if(n===7){
      l(24,10,24,37,m[3],2);l(14,16,34,16,m[4],2)
      for(const d of [-1,1]){l(24,38,24+d*13,28,m[3],2);jewel(24+d*13,26,4,6,m)}
      disc(24,9,5,m)
    }else if(n===9){disc(24,24,17,gold);o(24,24,12,12,ink);l(16,33,32,15,m[4],2);star(24,24,3,ivory)}
    else if(n===10){for(const x of [15,33]){o(x,24,7,11,m[4]);o(x,18,8,5,m[3]);o(x,17,5,3,m[5])}}
    else{l(9,39,32,14,m[3],2);l(14,35,19,40,m[3],2);disc(32,14,10,m);o(32,14,5,5,0)}
  }else if(type==='trophy'){
    const m=inks[[6,4,8,11][n]]
    if(n===0){
      o(16,17,10,10,m[3]);o(32,17,10,10,m[3])
      for(let j=0;j<21;j++){const a=20-j;b(24-a,21+j,2*a+1,1,m[j<12?3:2])}
      rune(24,22,7,gold[4])
    }else if(n===1){
      for(let i=0;i<4;i++){o(24,15+6*i,15,6,m[2]);o(24,13+6*i,14,4,m[4]);o(24,13+6*i,10,2,m[0])}
      jewel(24,12,6,10,gold)
    }else if(n===2){
      for(let j=0;j<26;j++){const a=round(sin(Math.PI*j/26)*10);l(13+j-a,33-j-a,13+j+a,33-j+a,m[j%4?3:4])}
      l(6,42,38,7,m[5],1)
    }else{
      disc(24,35,5,gold);o(24,20,12,14,m[3]);b(12,20,25,12,m[3]);b(8,31,33,5,gold[3]);rune(24,21,2,ivory)
    }
    star(37,8,3,gold[4])
  }else return wikiArt(String(id))
  return finish()
}
