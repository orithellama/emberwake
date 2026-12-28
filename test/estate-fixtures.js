import assert from 'node:assert/strict'
import {charters,ratify} from '../public/charters.js'
import {skillThreshold} from '../public/progression.js'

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
