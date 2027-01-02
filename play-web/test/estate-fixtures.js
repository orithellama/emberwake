import assert from 'node:assert/strict'
import {charters,ratify} from '../public/charters.js'
import {skillThreshold} from '../public/progression.js'
import {monsters} from '../public/world.js'
import {retire} from '../public/respawn.js'

// These wilderness regions are outside every town's 4,500-pixel radius.
// Start after the threats have been cleared for the construction window.
export const estateRegion=[28,26] // seed 413
export const exactRegion=[-20,12] // seed 420, three adjacent open plots
export function openSite(g,x=0,y=-120){
  const ij=g.s.seed===420?exactRegion:g.s.r===1?[-28,17]:estateRegion
  g.jump(...ij,x,y)
  for(const o of g.zone.objects)if(monsters.includes(o.kind)&&!o.gone){
    retire(g,o)
    o.gone=true
  }
}

export function trainCamper(game){
  game.train('fishing',skillThreshold(5))
  game.train('construction',skillThreshold(10))
}

export function buyDeed(game){
  const deed=charters[1]
  game.train('construction',skillThreshold(deed.level))
  game.s.bag.coin+=deed.fee
  assert.equal(ratify(game),'')
}

// Dismantling the last house keeps an earned charter on that world.
// Placement and income checks begin as the courier rebuilds on an empty lot.
export function resettle(game,stage){
  const index=charters.findIndex(row=>row.name===stage)
  assert.ok(index>0&&charters[index].level)
  game.s.professions.construction=skillThreshold(charters[index].level)
  game.s.realms[game.s.r].d.charter=index
}
