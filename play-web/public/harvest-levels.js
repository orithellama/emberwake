import {planetIndex,raw} from './harvests.js'
import {skillLevel} from './progression.js'

const groveLevels={
  wood:1,riverbirch:3,honeyoak:6,copperbeech:10,tidepalm:5,marshwillow:12,
  ironbark:15,duneacacia:18,rainvine:22,ridgefir:28,frostsap:35,gloamwood:40,cloudfir:64
}
// Main crop, companion, rare companion. The survey chart is ordered by
// location, so opening routes have lower gates than later expeditions.
const nativeLevels=[
  [],[4,16,38],[23],[32,63,92],[9,26,48],[21,52,81],[5,19,33],
  [11,25,46],[10,29,56],[20,41,72],[24,47,76],[13,34,58],[8,31,50],
  [17,37,68],[19,45,74],[3,14,32],[30,60,90],[7,21,36],[12,39,66],
  [16,42,78],[1]
]
export function woodLevel(id){
  if(Object.hasOwn(groveLevels,id))return groveLevels[id]
  const m=raw[id]
  if(m?.node!=='tree')return 1
  const slot=id.slice(('raw'+m.index+'tree').length)
  return nativeLevels[m.index][Number(slot)]
}
export const cuttingBonus=id=>Math.round((woodLevel(id)-1)**1.45)
export function woodBlock(s,id){
  const level=woodLevel(id)
  return skillLevel(s.skill.wood)<level?'Requires Woodcutting '+level:''
}
// Town stock controls staple prices. Specialty wood is appraised separately
// and imported species fetch a freight premium in timber-hungry towns.
export const timberValue=id=>2+Math.ceil((woodLevel(id)-1)*.75)
export function timberOffer(s,id,site){
  const imported=planetIndex(s)!==(raw[id]?.index??0)
  const demand=Math.max(.75,Math.min(1.4,1+(24-site.stock.wood)/80))
  return Math.max(1,Math.round(timberValue(id)*demand*(imported?1.35:1)))
}

// Holding interact advances one cut per tool swing, on both Gullwake and
// the mainland. Releasing or moving away never awards the remaining cuts.
export function strikeNode(actor,node){
  if(actor.cd>0)return false
  actor.cd=.39
  node.cuts++
  return true
}
