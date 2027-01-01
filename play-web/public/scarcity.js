import {hash} from './world.js'
export const rares={
  resin:{name:'Amberheart resin',source:'Select timber in Backpack → Refine → Refine one. You get resin within 16 pieces of timber refined.',chance:7,limit:16,art:'wood'},
  starheart:{name:'Starheart',source:'Select ordinary ore in Backpack → Refine → Refine one. You get a Starheart within 24 pieces of ore refined or in a fifth-floor vault.',chance:4,limit:24,art:'crystal'},
  pearl:{name:'Eclipse pearl',source:'Defeat night demons. Guaranteed within 12 kills or from a story guardian. A Hell Beast always drops an extra pearl.',chance:10,limit:12,art:'moon'}
}
const integer=n=>Number.isSafeInteger(n)&&n>=0?Math.min(n,1e6):0
export function initScarcity(s){
  const read=k=>integer(s.drops?.[k])
  const data={harvest:read('harvest'),raidDay:Number.isSafeInteger(s.drops?.raidDay)?s.drops.raidDay:-1}
  for(const id of Object.keys(rares)){
    data[id]=read(id);data[id+'Dry']=Math.min(rares[id].limit-1,read(id+'Dry'))
  }
  s.drops=data
}
export function findRare(g,source,drop){
  const {s}=g,d=s.drops
  const id={tree:'resin',ore:'starheart',night:'pearl',guardian:'pearl',vault:'starheart'}[source]
  if(!id)return ''
  const spec=rares[id],key=id+'Dry'
  if(source!=='guardian'&&source!=='vault'&&++d[key]<spec.limit&&hash(s.seed,s.r,d.harvest,s.kills,d[key],source.length)%100>=spec.chance)return ''
  d[key]=0
  if(drop)drop(id,1)
  else d[id]++
  g.sound('level')
  return '+1 '+spec.name
}
export function rareCost(tier){
  return tier===4?{resin:5,starheart:3,pearl:3}:tier===3?{resin:2,starheart:1}:{}
}
export const missingRare=(s,cost)=>Object.keys(cost).find(k=>(s.drops?.[k]||0)<cost[k])
export function consumeRare(s,cost){
  if(missingRare(s,cost))return false
  for(const id of Object.keys(cost))s.drops[id]-=cost[id]
  return true
}
export const rarePages=()=>Object.entries(rares).map(([id,t])=>({id:'rare-'+id,name:t.name,category:'Materials',art:['entity','rare-'+id],
  description:'A scarce component kept in the backpack. '+(id==='resin'?'Required for Epic or Legendary forging and a fully upgraded salvage scanner.':id==='pearl'?'Required for Legendary forging and the third warp core tier.':'Required for Legendary forging, the last engine tier and a spaceport.'),
  source:t.source,stats:{Chance:t.chance+'%','Guaranteed by':t.limit+' attempts',Trade:id==='starheart'?'Cannot be purchased':(id==='resin'?2:3)+' stormglass at the lantern broker after dusk'}}))

export function rareArt(id){
  const image=document.createElement('canvas')
  image.width=image.height=24
  const g=image.getContext('2d')
  const rows=id==='resin'?['      a','     aba','    abca','   abcca','  abcddba','  abcddca',' abcccddba',' abccbcbba','  abbbbba','   aaaaa']:
    id==='pearl'?['   aaaaa','  abddcba',' abdcccbba',' abdccbbba',' abccbbbba',' abbbbcbba','  abcccba','   aaaaa']:
    ['     a','    aba','   abcba','  abdccba',' abddcccba','aabccdcbbaa',' abcdddcca','  abcddca','   abbba','    aba','     a']
  const colors=['#170d27',...(id==='resin'?['#be531f','#ffac28','#fff495']:id==='pearl'?['#6c2d92','#e16baa','#fff3ff']:['#2075ac','#39edcf','#ffffda'])]
  rows.forEach((row,y)=>[...row].forEach((ch,x)=>{
    if(ch===' ')return
    g.fillStyle=colors[ch.charCodeAt(0)-97];g.fillRect(1+x*2,12-rows.length+y*2,2,2)
  }))
  g.fillStyle=colors[3];g.fillRect(17,4,5,1);g.fillRect(19,2,1,5)
  return image
}
