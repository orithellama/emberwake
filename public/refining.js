import {raw} from './harvests.js'
import {localCargo} from './cargo.js'
import {surveys} from './starfields.js'
import {dropGear,materials} from './gear.js'
import {findRare} from './scarcity.js'
import {adjustStack,placeLoot,fitsPack} from './pack.js'
import {hash} from './world.js'

// Processing is separate from a harvest. Recipes and field jobs can use
// untouched lumber, and a cutter never needs space for incidental drops.
export function refinement(id){
  const item=raw[id],node=item?.node||({wood:'tree',ore:'ore'})[id]
  if(node!=='tree'&&node!=='ore')return
  const index=item?.index||0,frontier=index-4
  const r=index===20?0:index<4?index:surveys[frontier].palette
  const metal=r*3+(node==='tree'?0:1)
  const cargo=index===20?null:localCargo(index<4?{r}:{frontier})
  return {node,r,metal:'metal:'+metal,name:materials[metal].name,
    cargo:cargo?.node===node?cargo:null,chance:[3,4,8].includes(frontier)?66:27}
}
export function canRefine(s,id){
  const plan=refinement(id)
  return !!plan&&s.bag[id]>0&&fitsPack(s,{[plan.metal]:1},{[id]:1})
}
export function refine(game,id){
  const {s}=game
  if(!canRefine(s,id))return
  const {node,r,cargo,chance}=refinement(id)
  const rewards=[]
  function credit(key,n){
    const held=adjustStack(s,key,n)
    if(!held)placeLoot(game,key,n)
    rewards.push('+'+n+' '+game.itemName(key)+(held?'':' (on ground)'))
  }
  // Roll forge stock and any tool in the material's original realm.
  // Share the saved roll counter without moving the player.
  s.bag[id]--
  dropGear({...s,r},node,credit)
  findRare(game,node,credit)
  const turn=s.armory.turn
  if(node==='ore'&&hash(s.seed,turn,r,735)%4===0){
    credit('crystal',1)
    game.train('enchanting',12)
  }
  if(cargo&&hash(s.seed,turn,cargo.index,792)%100<chance)credit(cargo.id,1)
  game.sound('craft')
  game.emit('save')
  return rewards.join(' · ')
}
