import {newGame} from './game.js'
import {biomes,onFrontier} from './frontier.js'
import {campaign} from './kingdoms.js'

export function validate(s){
  const valid=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
  const obj=o=>o&&typeof o==='object'&&!Array.isArray(o)
  if(!obj(s)||!valid(s.seed,0,4294967295)||s.version!==1)throw Error()
  for(const [k,v] of Object.entries(newGame(0))){
    if((k==='continent'||k==='xpCurve'||k==='journey')&&s[k]===undefined)continue
    if(typeof s[k]!==typeof v||typeof v==='number'&&(!Number.isFinite(s[k])||Math.abs(s[k])>1e10))throw Error()
  }
  if(!valid(s.r,0,3)||!valid(s.dir,0,3)||!valid(s.slot,0,6)||!valid(s.level,1,1e5)||!valid(s.gear?.blade,0,3))throw Error()
  if(!Array.isArray(s.progress)||s.progress.length!==4||!s.progress.every(obj)||!Array.isArray(s.relics)||s.relics.some(k=>!valid(k,0,11)))throw Error()
  for(const k of ['gear','bag','skill','camps','seen','changes'])if(!obj(s[k]))throw Error()
  for(const k of ['waystones','chops','discoveries'])if(s[k]!==undefined&&!obj(s[k]))throw Error()
  if(s.journey!==undefined&&(!obj(s.journey)||!valid(s.journey.step,0,campaign.length)))throw Error()
  const tile=o=>obj(o)&&valid(o.r,0,3)&&valid(o.i,-1e7,1e7)&&valid(o.j,-1e7,1e7)
  if(s.pin&&!tile(s.pin))throw Error()
  if(s.threshold&&!tile(s.threshold))throw Error()
  for(const k of ['bag','skill'])for(const name of Object.keys(newGame(0)[k]))if(!valid(s[k][name],0,1e9))throw Error()
  const coord=o=>obj(o)&&Number.isFinite(o.x)&&Math.abs(o.x)<=280&&Number.isFinite(o.y)&&Math.abs(o.y)<=220
  const location=o=>tile(o)&&coord(o)&&valid(o.seed,0,4294967295)&&obj(o.changes)&&obj(o.seen)&&obj(o.camps)
  if(s.frontier!==undefined){
    if(!onFrontier(s)||!location(s.campaign)||!obj(s.fieldRecord)||!obj(s.space?.planets?.[s.frontier])||
      typeof s.planetName!=='string'||s.inOrbit)throw Error()
  }
  if(s.surfaces!==undefined){
    if(!obj(s.surfaces))throw Error()
    for(const [k,v] of Object.entries(s.surfaces)){
      if(!valid(Number(k),0,biomes.length-1)||!location(v)||!obj(v.fieldRecord))throw Error()
    }
  }
  for(const o of Object.values(s.waystones||{}))if(!tile(o)||!coord(o))throw Error()
  for(const o of [s.parking,s.overflight])if(o&&(!tile(o)||!coord(o)))throw Error()
  if(s.berth&&(!tile(s.berth)||!coord(s.berth)))throw Error()
  if(s.respawn&&!tile(s.respawn))throw Error()
  if(s.revival&&(!tile(s.revival)||!valid(s.revival.surface,-1,biomes.length-1)||typeof s.revival.name!=='string'))throw Error()
  for(const pos of [s,...(s.respawn?[s.respawn]:[])])if(!coord(pos)||!/^(|moon|cabin|cave|dungeon|deep[1-5]|room-(inn|forge|tower|house|bakery|library|chapel|guild|bank))$/.test(pos.inside)||!valid(pos.i,-1e7,1e7)||!valid(pos.j,-1e7,1e7))throw Error()
  if(s.threshold&&!coord(s.threshold))throw Error()
  if(!Object.values(s.camps).every(coord))throw Error()
}

// Restore only a complete voyage. Also catch failures during migrations and
// zone construction, which can reject otherwise well-formed JSON.
export const checkpointKey=key=>'emberwake:checkpoint:'+key
export function readVoyage(store,key,decode=s=>s){
  for(const backup of [false,true]){
    try{
      const source=store.getItem(backup?checkpointKey(key):key)
      if(!source)continue
      const s=JSON.parse(source)
      validate(s)
      return {value:decode(s),backup}
    }catch{}
  }
  return null
}

const checkpoints=new Map()
export function writeVoyage(store,key,s,force=false,now=Date.now(),preserve=false){
  const data=JSON.stringify(s),previous=checkpointKey(key)
  if(preserve)checkpoints.set(key,now)
  else if(force||now-(checkpoints.get(key)??-Infinity)>=60000){
    const source=store.getItem(key)
    if(source&&source!==data)try{
      validate(JSON.parse(source))
      store.setItem(previous,source)
      checkpoints.set(key,now)
    }catch{} // A damaged slot or quota limit must never prevent a fresh save.
  }
  try{store.setItem(key,data)}
  catch(error){
    if(error.name!=='QuotaExceededError'||!store.getItem(previous))throw error
    // Make room for the primary save. Keep the checkpoint if the retry fails.
    const backup=store.getItem(previous)
    store.removeItem(previous)
    try{store.setItem(key,data)}
    catch(e){store.setItem(previous,backup);throw e}
  }
}
