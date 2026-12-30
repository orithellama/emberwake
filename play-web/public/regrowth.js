import {raw,harvestStack} from './harvests.js'
import {campaign,firstVisit} from './kingdoms.js'

// Use the act that opens the route, never the gatherer's level or story
// progress. Survey IDs and terrain palettes do not follow difficulty order.
const worldMinutes=Array.from({length:20},(_,world)=>{
  const act=campaign[firstVisit(world)]?.act??0
  return [2,3,4,5,5,6][act]
})
const species={
  // Petal meadow timber, Star ore and copper use the two-minute base.
  ironbark:3,marshwillow:3,tidepalm:3,ironOre:3,seaglass:3,
  rainvine:4,ridgefir:4,duneacacia:4,skyflint:4,sunglass:4,coalheart:4,
  frostsap:5,gloamwood:5,ventsalt:5,riftstone:5,
  rosehoney:4,mirecap:4,nightlace:6,
  emberplum:3,frostaloe:3,cloudberry:5,nightcurrant:6,dusknectar:6,
  // Trench cobalt also supplies the deep Night Reef dive.
  raw18ore:5
}
const interval=(kind,minutes)=>kind==='tree'||kind==='ore'?minutes:Math.floor(minutes/2)
export const harvestRange=kind=>interval(kind,2)+'–'+interval(kind,6)

export function harvestMinutes(kind,id){
  const item=raw[id]
  let minutes=species[id]??worldMinutes[item?.index??0]??6
  // Companion trees among off-world groves are less common than the
  // main local species. Vesper has only loose logs and lunar ore.
  if(item?.index&&item.node==='tree'&&id!=='raw'+item.index+'tree')minutes=Math.min(6,minutes+1)
  return interval(kind,minutes)
}

export const harvestSeconds=(s,o)=>60*harvestMinutes(o.kind,harvestStack(s,o))
