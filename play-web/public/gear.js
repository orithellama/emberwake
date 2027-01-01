import {counterTraits} from './counterplay.js'
import {heirlooms,hellWeapons,recordDesign} from './heirlooms.js'
import {mythicGear} from './mythics.js'
import {guildGear} from './guild-gear.js'
import {regalia,regaliaGear} from './regalia.js'
import {courierPortrait} from './art/courier.js'
import {rank} from './professions.js'
import {skillLevel,manaGrowth} from './progression.js'
import {capacity,fitsPack,packFull,stacks} from './pack.js'
import {rares,rareCost,missingRare,consumeRare} from './scarcity.js'
import { gearArt } from './art/gear.js'
import { hash, random } from './world.js'
import { worlds } from './lore.js'

// Each realm supplies a timber, a metal and a rare stone. The catalogue order
// is part of the save format. A save holds only design IDs and quantities.
export const materials = [
  { name: 'Plumwood', trait: 'magic', lore: 'Sawn across the grain, the growth rings spell out next spring’s first song.' },
  { name: 'Rose iron', trait: 'attack', lore: 'Petalport smiths hammer this iron between layers of fallen blossom.' },
  { name: 'Honeyglass', trait: 'defense', lore: 'The orchard bees seal their oldest hives in panes of golden sugar.' },
  { name: 'Coalheart', trait: 'defense', lore: 'The old trees of Sootbank grow an inch deeper into the fire each year.' },
  { name: 'Cindersteel', trait: 'gun', lore: 'The smiths of Furnace Row cool their steel under a rain of sparks.' },
  { name: 'Pyrestone', trait: 'attack', lore: 'A coal from the Iron Maw. Hold it to your ear and hear a forge at work.' },
  { name: 'Kitewood', trait: 'gun', lore: 'In Kite End, each branch is tethered to the trunk with a silver thread.' },
  { name: 'Bell bronze', trait: 'defense', lore: 'Every casting bears the pitch of the bell that gave up its metal.' },
  { name: 'Sky opal', trait: 'magic', lore: 'Clouds trapped beneath the surface cast tiny shadows on your palm.' },
  { name: 'Lampthorn', trait: 'attack', lore: 'An orchard in the dark. Thorn by thorn, it drinks the lanterns dry.' },
  { name: 'Quiet silver', trait: 'magic', lore: 'The locksmiths of Last Watch use this silver to make keys that turn in silence.' },
  { name: 'Nightglass', trait: 'gun', lore: 'Inside each shard, a single yellow window burns at the end of Lantern Lane.' },
]

const originalSlots = [
  { id: 'sword', label: 'Sword', stat: 'attack', forms: ['Sabre', 'Cutlass', 'Longsword', 'Claymore', 'Sunblade'] },
  { id: 'gun', label: 'Gun', stat: 'gun', forms: ['Pistol', 'Carbine', 'Rifle', 'Repeater', 'Railgun'] },
  { id: 'staff', label: 'Staff', stat: 'magic', forms: ['Rod', 'Channeling Staff', 'Staff', 'Sceptre', 'Crozier'] },
  { id: 'armor', label: 'Torso', stat: 'defense', forms: ['Vest', 'Jerkin', 'Cuirass', 'Hauberk', 'Aegis'] },
  { id: 'charm', label: 'Necklace', forms: ['Token', 'Brooch', 'Pendant', 'Locket', 'Talisman'] },
  { id: 'pick', label: 'Pick', stat: 'ore', forms: ['Pick', 'Ice Pick', 'Pickaxe', 'Mattock', 'Drill'] },
  { id: 'axe', label: 'Axe', stat: 'wood', forms: ['Hatchet', 'Axe', 'Splitter', 'Broad Axe', 'Labrys'] },
]
const bodySlots = [
  { id: 'helmet', label: 'Helmet', stat: 'defense', forms: ['Cap', 'Coif', 'Helm', 'Sallet', 'Greathelm'] },
  { id: 'legs', label: 'Legs', stat: 'defense', forms: ['Trousers', 'Leggings', 'Chausses', 'Greaves', 'Platelegs'] },
  { id: 'boots', label: 'Boots', stat: 'defense', forms: ['Shoes', 'Boots', 'Gaiters', 'Sabatons', 'Starstriders'] },
  { id: 'ring', label: 'Ring', stat: 'magic', forms: ['Ring', 'Signet', 'Seal Ring', 'Glimmer Ring', 'Eclipse Ring'] },
  { id: 'band', label: 'Band', stat: 'attack', forms: ['Wristband', 'Cuff', 'Bracer', 'Armlet', 'Vambrace'] },
  { id: 'shield', label: 'Shield', stat: 'defense', forms: ['Buckler', 'Targe', 'Kite Shield', 'Tower Shield', 'Bulwark'] },
]
const newWeapons = [
  { id: 'wand', label: 'Wand', stat: 'magic', forms: ['Wand', 'Spark Wand', 'Rune Wand', 'Spire Wand', 'Astral Wand'] },
  { id: 'crossbow', label: 'Crossbow', stat: 'bow', forms: ['Hand Crossbow', 'Crossbow', 'Cranequin', 'Arbalest', 'Starbreaker'] },
]
export const slots = [...originalSlots, ...bodySlots, ...newWeapons]
export const weaponStyles = ['sword','gun','staff','bow']
export const rightHand = [...weaponStyles,'wand','crossbow']
export const weaponTool = slot => slot === 'wand' ? 'staff' : slot === 'crossbow' ? 'bow' : slot
export const handNotes = {
  wand:'Casts in 20% less time. Each hit deals 15% less damage than a staff with equal Magic.',
  staff:'Full spell damage. Shares your spell choices with wands.',
  crossbow:'Grants Iron crossbow and Pinning shot in the Ranged slot. Use Q or the Ranged shortcut (7 by default).',
  shield:'Reduces incoming damage and cuts the cost of guarding from 14 to 10 stamina.'
}

export const tiers = [
  { name: 'Common', color: '#ffedca', level: 1, cost: 1, coin: 8, crystal: 0 },
  { name: 'Uncommon', color: '#9cf3b0', level: 2, cost: 3, coin: 35, crystal: 0 },
  { name: 'Rare', color: '#86dbff', level: 3, cost: 7, coin: 98, crystal: 3, smith:2, craft:2, courier:5 },
  { name: 'Epic', color: '#efacff', level: 5, cost: 15, coin: 260, crystal: 7, smith:3, craft:4, courier:10 },
  { name: 'Legendary', color: '#ffca61', level: 8, cost: 34, coin: 880, crystal: 16, smith:4, craft:5, courier:17 },
]

const runes = [
  ['Fangs', 'attack'], ['Sparks', 'gun'], ['Echoes', 'magic'], ['Shelter', 'defense'],
  ['Dawn', 'attack', 'magic'], ['Dusk', 'magic', 'gun'],
  ['Thunder', 'gun', 'attack'], ['Roots', 'attack', 'defense'],
]

export const statNames = { attack: 'Melee', defense: 'Guard', gun: 'Gun', bow:'Bow', magic: 'Magic', wood: 'Wood', ore: 'Ore' }
// Preserve the original seven-slot designs (0–3359) and the four night
// weapons (3360–3363). New gear occupies a separate range after both.
export const wearable=[...slots,{id:'bow',label:'Bow'}]
const designsPerSlot = materials.length * tiers.length * runes.length
const nightStart = originalSlots.length * designsPerSlot
export const nightWeapons=['Staff','Gun','Sword','Bow'].map((type,index)=>{
  const slot=type.toLowerCase(), bonus=[{magic:19},{gun:21},{attack:18},{bow:19}][index]
  return Object.freeze({id:nightStart+index,name:'Fire of the Night '+type,slot,type,icon:slot,
    tier:4,rune:1,realm:3,level:8,material:11,rarity:'Legendary',bonus:Object.freeze(bonus),nightfire:true})
})
const bodyStart = nightStart + nightWeapons.length
const weaponStart = bodyStart + bodySlots.length * designsPerSlot
const uniqueStart = weaponStart + newWeapons.length * designsPerSlot
const unique = [...mythicGear, ...guildGear, ...regaliaGear, ...heirlooms]
export const gearCount = uniqueStart + unique.length
export const weaponSkills={sword:'swordsmanship',staff:'magic',bow:'archery',gun:'marksmanship'}
export const weaponRanks=[1,10,25,40,60]
export function gearSkill(item){
  if(item.skill)return {id:item.skill.toLowerCase(),name:item.skill,level:item.need}
  const id=weaponSkills[weaponTool(item.slot)]
  if(id){
    const level=item.nightfire?65:weaponRanks[item.tier]+item.realm*3
    return {id,name:id[0].toUpperCase()+id.slice(1),level}
  }
}
export function equipLabel(item){
  const req=gearSkill(item)
  return 'Lv. '+item.level+(req?' · '+req.name+' '+req.level:'')
}
export function matchedSet(s,tool=drawnStyle(s)){
  const worn=s.armory.equipped
  if(worn.armor==null||worn.helmet==null||worn.legs==null)return
  const id=gearInfo(worn.armor).uniform,set=regalia[id]
  if(set&&weaponTool(set.slot)===tool&&[worn.helmet,worn.legs].every(n=>gearInfo(n).uniform===id))return set
}
export function gearRequirement(s,item){
  const req=gearSkill(item)
  if(req&&rank(s,req.id)<req.level)return 'Requires '+req.name+' '+req.level
  if(s.level<item.level)return 'Requires Lv. '+item.level
  return ''
}
export function spaceSuit(s){
  const armor=s.armory?.equipped?.armor
  if(armor==null)return false
  return regalia[gearInfo(armor).uniform]?.style==='space'
}
const validId = id => Number.isInteger(id) && id >= 0 && id < gearCount
const catalogue = new Map()
export function design(material, slot, tier, rune) {
  // Each released range has a fixed row width. Appending a column to an
  // older range would silently transform pieces in the bank and backpack.
  const group = slot >= originalSlots.length + bodySlots.length ? newWeapons :
    slot >= originalSlots.length ? bodySlots : originalSlots
  const start = group === newWeapons ? weaponStart : group === bodySlots ? bodyStart : 0
  const column = group.indexOf(slots[slot])
  return start + ((material * group.length + column) * tiers.length + tier) * runes.length + rune
}

// The weapon, material and engraving each contribute separate bonuses.
// Defense is calculated in percentage points before conversion to a fraction.
export function gearInfo(id) {
  if (!validId(id)) throw new RangeError('Unknown gear design')
  if (id>=uniqueStart) return unique[id-uniqueStart]
  if (id>=nightStart && id<bodyStart) return nightWeapons[id-nightStart]
  if (catalogue.has(id)) return catalogue.get(id)
  const group = id >= weaponStart ? newWeapons : id >= bodyStart ? bodySlots : originalSlots
  let index = id >= weaponStart ? id - weaponStart : id >= bodyStart ? id - bodyStart : id
  function digit(size) {
    const n = index % size
    index = Math.floor(index / size)
    return n
  }
  const rune = digit(runes.length), tier = digit(tiers.length), slot = group[digit(group.length)]
  const material = index, realm = Math.floor(material / 3), metal = materials[material]
  const [engraving, first, second] = runes[rune]
  const bonus = {}
  const add = (stat, n) => { bonus[stat] = (bonus[stat] || 0) + n }
  if (slot.id === 'armor') add('defense', 6 + 4 * tier + realm)
  else if (slot.id === 'charm') {
    for (const stat of ['attack', 'gun', 'magic']) add(stat, 1 + Math.floor((tier + realm) / 3))
  } else if (slot.id === 'shield') add('defense', 3 + 2 * tier + realm)
  else if (slot.id === 'helmet' || slot.id === 'legs') add('defense', (slot.id === 'legs' ? 2 : 1) + tier + Math.floor(realm / 2))
  else if (rightHand.includes(slot.id)) add(slot.stat, 2 + 2 * tier + realm)
  else add(slot.stat, 1 + Math.floor((tier + realm) / 3))
  add(metal.trait, 1)
  const strength = 1 + Math.floor(tier / 2)
  add(first, second ? strength : strength + 1)
  if (second) add(second, 1)
  if (bonus.defense) bonus.defense /= 100
  const info = Object.freeze({
    id, material, tier, rune, realm, slot: slot.id, type: slot.label, icon: slot.id,
    level: tiers[tier].level + realm, rarity: tiers[tier].name, bonus: Object.freeze(bonus),
    name: `${metal.name} ${slot.forms[tier]} of ${engraving}`,
  })
  catalogue.set(id, info)
  return info
}

export const weaponStyle = s => s.slot === 6 ? 'bow' : weaponStyles.includes(s.style) ? s.style : 'sword'
// The quick bar remembers the selected style while an axe or pick is drawn.
// Readied weapons stay assigned but contribute nothing until drawn.
export const drawnStyle = s => s.slot===1||s.slot===2?'':weaponStyle(s)
export const wieldingWand = s => drawnStyle(s)==='staff'&&s.armory?.equipped?.wand!=null
export function attackInterval(item){
  if(!item)return 1
  if(item.slot==='wand')return .8
  if(item.id===7293)return .82
  if(item.slot==='crossbow')return 1.1
  if(item.slot==='sword'||item.slot==='gun'||item.slot==='bow')return 1-item.tier*.02
  return 1
}
export function equippedWeapon(s,tool=weaponStyle(s)) {
  const equipped = s.armory?.equipped
  if (!equipped) return
  const slot = rightHand.find(key => weaponTool(key) === tool && equipped[key] != null)
  if (slot) return gearInfo(equipped[slot])
}

// The comparison and equip actions must agree about which piece is replaced.
export function conflict(s, item) {
  return rightHand.includes(item.slot) ? equippedWeapon(s,weaponTool(item.slot))?.id : s.armory.equipped[item.slot]
}

// Rebuild the saved inventory using only known catalogue IDs. Older saves have
// no armory, and imported files never get to supply their own combat bonuses.
export function initGear(s) {
  const saved = s.armory || {}
  const count = n => Number.isSafeInteger(n) && n > 0 ? Math.min(n, 1e9) : 0
  const stock = materials.map((_, i) => count(saved.stock?.[i]))
  const owned = [], equipped = {}, seen = new Set()
  if (Array.isArray(saved.owned)) {
    for (const record of saved.owned) {
      if (!validId(record?.id) || !count(record.count) || seen.has(record.id)) continue
      seen.add(record.id)
      owned.push({ id: record.id, count: count(record.count) })
    }
  }
  for (const { id } of wearable) {
    const code = saved.equipped?.[id]
    if (seen.has(code) && gearInfo(code).slot === id && !gearRequirement(s,gearInfo(code))) equipped[id] = code
  }
  // Keep every valid assignment, resolving old same-family duplicates
  // without removing their owned copies from the pack.
  if (equipped.staff != null) delete equipped.wand
  if (equipped.bow != null && equipped.crossbow != null) {
    delete equipped[s.arts?.bow === 'crossbow' ? 'bow' : 'crossbow']
  }
  if (equipped.bow != null && s.gear) s.gear.bow = 1
  const collection=new Set(Array.isArray(saved.collection)?saved.collection.filter(validId):[])
  for(const id of seen)collection.add(id)
  s.armory = { turn: count(saved.turn), stock, owned, equipped, collection:[...collection] }
  return s.armory
}

function receive(a, id) {
  recordDesign(a,id)
  const index = a.owned.findIndex(item => item.id === id)
  const record = index < 0 ? { id, count: 0 } : a.owned.splice(index, 1)[0]
  record.count++
  a.owned.unshift(record)
}

const sources = { tree: .018, ore: .026, monster: .085, chest: 1, guardian: 1 }
// Exactly one lottery per crawler. The weapon selection is a second draw.
export function crawlerLoot(s,roll=Math.random,drop){
  if(roll()>=1/1000)return
  const weapon=nightWeapons[Math.floor(roll()*nightWeapons.length)]
  if(drop)drop('gear:'+weapon.id,1)
  else receive(s.armory,weapon.id)
  return weapon
}
export function nightDemonLoot(game,enemy,drop,roll=Math.random){
  if(enemy.kind!=='demon'||!enemy.nightborn||enemy.crawler)return
  const beast=enemy.hellBeast,supplies=[]
  function award(id,n){
    drop(id,n)
    supplies.push(n+' '+game.itemName(id))
  }
  if(beast||roll()<1/8)award('manaPotion',1)
  if(beast||roll()<1/8)award('metal:5',beast?3:1)
  if(!beast){
    if(supplies.length)game.pop({...enemy,y:enemy.y-42},supplies.join(' · '),'#ffac72')
    return
  }
  award('pearl',1)
  game.emit('toast','Hell Beast · '+supplies.join(' · '))
  // Two independent rolls. Even a double win goes through ground pickups
  // so pack capacity and discovery tracking still apply.
  const weapons=hellWeapons.filter(()=>roll()<1/1000)
  if(!weapons.length)return
  for(const weapon of weapons)drop('gear:'+weapon.id,1)
  game.sound('level')
  game.fx.push({x:enemy.x,y:enemy.y-8,nova:72,color:weapons[0].color,life:.8,ttl:.8})
  game.dialog('Infernal · '+weapons.map(w=>w.name).join(' & '),
    'Pick up the glowing loot beside the Hell Beast. '+weapons[0].passive+'\n\n'+
    weapons.map(w=>w.name+' · '+equipLabel(w)).join('\n'))
}
export function ignites(s,tool){
  if(tool!==drawnStyle(s))return false
  const id=s.armory.equipped[tool]
  const item=validId(id)&&gearInfo(id)
  if(!item||s.level<item.level)return false
  return item.infernal?'infernal':item.nightfire===true
}
export function dropGear(s, source, drop) {
  if (!Object.hasOwn(sources, source)) return ''
  const a = s.armory ?? initGear(s)
  const rng = random(hash(s.seed, s.r, s.i, s.j, ++a.turn, Object.keys(sources).indexOf(source)))
  const harvest = source === 'tree' || source === 'ore'
  const material = 3 * s.r + (source === 'tree' ? 0 : source === 'ore' ? 1 :
    source === 'guardian' || source === 'monster' ? 2 : Math.floor(rng() * 3))
  const quantity = source === 'guardian' ? 3 : source === 'chest' ? 2 : source === 'monster' && rng() > .18 ? 0 : 1
  if (drop && quantity) drop('metal:'+material,quantity)
  else a.stock[material] += quantity
  const loot = quantity ? [`+${quantity} ${materials[material].name}`] : []
  if (rng() < sources[source]) {
    const roll = rng()
    const tier = source === 'guardian' ? (roll < .006 ? 4 : roll < .12 ? 3 : 2) :
      roll < .0002 ? 4 : roll < .0035 ? 3 : roll < .07 ? 2 : roll < .30 ? 1 : 0
    const slot = harvest ? slots.findIndex(o => o.id === (source === 'tree' ? 'axe' : 'pick')) : Math.floor(rng() * slots.length)
    const id = design(material, slot, tier, Math.floor(rng() * runes.length))
    if(drop)drop('gear:'+id,1)
    else receive(a, id)
    const item = gearInfo(id)
    loot.push(`${item.rarity} ${item.name}`)
  }
  return loot.join(' · ')
}

// Match the combat sheet. Callers may preview a different style, without
// touching the actual selection or granting the previewed bonus.
export function gearMana(s,tool=drawnStyle(s)){
  let magic=0
  const worn=s.armory?.equipped
  for(const slot in worn){
    if(rightHand.includes(slot)&&weaponTool(slot)!==tool)continue
    const item=gearInfo(worn[slot])
    if(item.level<=s.level)magic+=item.bonus.magic||0
  }
  return magic*manaGrowth.gear
}
export function maxMana(s,tool){
  const magic=skillLevel(s.mastery?.staff||0)
  return manaGrowth.base+((s.level||1)-1)*manaGrowth.courier+(magic-1)*manaGrowth.magic+gearMana(s,tool)
}
// A larger reserve is not a refill. Clamp on every switch, even when a
// menu or a second input prevents the normal regeneration tick running.
export function capMana(s){
  if(s.adventure)s.adventure.mana=Math.min(s.adventure.mana,maxMana(s))
}
export function drawStyle(s,tool){
  s.slot=tool==='bow'?6:0
  if(tool!=='bow')s.style=tool
  capMana(s)
}
export const guardStamina=s=>s.armory?.equipped?.shield!=null?10:14

export function stats(s, tool = drawnStyle(s)) {
  const result = { attack: 0, defense: 0, magic: 0, gun: 0, bow: 0, wood: 0, ore: 0 }
  for (const id of Object.values(s.armory?.equipped ?? {})) {
    const item = gearInfo(id)
    if (rightHand.includes(item.slot) && weaponTool(item.slot) !== tool) continue
    if (item.level <= s.level) for (const [k, n] of Object.entries(item.bonus)) result[k] += n
  }
  result.defense = Math.min(45, Math.round(result.defense * 100)) / 100
  return result
}

export function forgeSkills(t){
  return t.smith?'Courier '+t.courier+' · Crafting '+t.craft+' · Smithing '+t.smith:''
}
function forgeBlock(s, item) {
  if (item.mythic || item.guild || item.heirloom) return 'Unique equipment cannot be forged here'
  if (item.nightfire) return 'Only night crawlers carry this weapon'
  if (s.level < item.level) return `Requires level ${item.level}`
  const price = tiers[item.tier]
  if(s.level<price.courier)return 'Requires Courier Lv. '+price.courier
  if(skillLevel(s.skill.craft)<price.craft)return 'Requires Crafting Lv. '+price.craft
  if(skillLevel(s.professions.smithing)<price.smith)return 'Requires Smithing Lv. '+price.smith
  if (s.armory.stock[item.material] < price.cost) return `Need more ${materials[item.material].name}`
  const missing=missingRare(s,rareCost(item.tier))
  if(missing)return 'Need '+rares[missing].name
  if (s.bag.coin < price.coin) return 'Need more crowns'
  if (s.bag.crystal < price.crystal) return 'Need more aether'
  if (!fitsPack(s, {['gear:'+item.id]:1}, {
    ['metal:'+item.material]:price.cost, crystal:price.crystal, ...rareCost(item.tier)
  })) return packFull
  return ''
}

function commit(game, message) {
  game.emit('save')
  game.emit('toast', message)
  return true
}

export function forge(game, id) {
  const s = game.s, item = gearInfo(id)
  if (forgeBlock(s, item)) return false
  const price = tiers[item.tier]
  consumeRare(s,rareCost(item.tier))
  s.armory.stock[item.material] -= price.cost
  game.gain('coin', -price.coin)
  game.gain('crystal', -price.crystal)
  receive(s.armory, id)
  game.train?.('smithing',16+item.tier*8)
  game.xp(12 + item.tier * 6, 'craft')
  game.sound('mine')
  return commit(game, 'Forged · ' + item.name)
}

// A full pack can still make a one-for-one swap. Removing a piece needs
// a new slot only when there is no existing stack for it to join.
export function canEquip(s,id){
  if(!validId(id))return false
  const item=gearInfo(id), incoming=s.armory.owned.find(o=>o.id===id)
  if(!incoming||gearRequirement(s,item))return false
  const outgoing=conflict(s,item)
  if(outgoing==null||outgoing!==id&&incoming.count===1)return true
  return s.armory.owned.some(o=>o.id===outgoing&&o.count>1)||stacks(s).length<capacity(s)
}

// A preview uses the same hand conflicts, attack style and technique as an
// actual swap. It never moves items, spends mana or touches the live save.
function changeLoadout(s,item,wearing){
  const a = s.armory
  if (wearing) {
    delete a.equipped[item.slot]
    if(item.slot==='crossbow'&&!s.gear.bow&&s.slot===6)s.slot=0
  } else {
    if (rightHand.includes(item.slot)) {
      const tool = weaponTool(item.slot)
      for (const key of rightHand) if (weaponTool(key) === tool) delete a.equipped[key]
      if (tool === 'bow') {
        s.slot = 6
        if(item.slot === 'crossbow')s.arts.bow='crossbow'
        else s.gear.bow=1
      } else {
        s.style = tool
        s.slot = 0
      }
    }
    a.equipped[item.slot] = item.id
  }
}
export function previewGear(s,item){
  const next={
    level:Math.max(s.level,item.level),style:s.style,slot:s.slot,adventure:{outfit:s.adventure?.outfit},
    armory:{equipped:{...s.armory.equipped}},gear:{...s.gear},arts:{...s.arts}
  }
  changeLoadout(next,item,false)
  return next
}
export function equip(game, id) {
  if(!canEquip(game.s,id))return false
  const s = game.s, item = gearInfo(id)
  const wearing = s.armory.equipped[item.slot] === id
  changeLoadout(s,item,wearing)
  // Apply the final loadout once. Swapping gear never restores spent mana.
  capMana(s)
  game.sound('loot')
  return commit(game, (wearing ? 'Removed · ' : 'Equipped · ') + item.name)
}

// Recovery is fixed independently of the cost to forge new equipment.
export const salvageYield = item => [1,1,2,4,8][item.tier]
export function canSalvage(s, id) {
  const a = s.armory, item = a.owned.find(o => o.id === id)
  if (!item || item.count <= (a.equipped[gearInfo(id).slot] === id ? 1 : 0)) return false
  const gear=gearInfo(id)
  return fitsPack(s, {['metal:'+gear.material]:salvageYield(gear)}, {['gear:'+id]:1})
}
export function salvage(game, id) {
  if (!canSalvage(game.s, id)) return false
  const a = game.s.armory, item = gearInfo(id)
  const index = a.owned.findIndex(o => o.id === id)
  if (--a.owned[index].count === 0) a.owned.splice(index, 1)
  a.stock[item.material] += salvageYield(item)
  game.sound('mine')
  return commit(game, 'Salvaged · +'+salvageYield(item)+' '+materials[item.material].name)
}

const ui = new WeakMap()
export function bonuses(values, mana=(values.magic||0)*manaGrowth.gear) {
  const lines=Object.entries(values).filter(([, n]) => n).map(([k, n]) =>
    `${statNames[k]} +${k === 'defense' ? Math.round(n * 100) + '%' : n}`)
  if(mana)lines.push('Max mana +'+mana)
  return lines.join(' · ')
}
function el(tag, cls, text = '') {
  const node = document.createElement(tag)
  node.className = cls
  node.textContent = text
  return node
}
function button(text, fn, cls = 'action') {
  const b = el('button', cls, text)
  b.onclick = fn
  return b
}
function picker(label, values, index, change, preview) {
  const field = el('label', 'desc', label)
  field.style.minWidth = '0'
  const select = el('select', 'action')
  Object.assign(select.style, { display: 'block', width: '100%', marginTop: '3px', backgroundColor: '#281832' })
  for (const [i,text] of values.entries()) {
    const option = el('option', '', text)
    option.dataset.preview = preview(i)
    select.append(option)
  }
  select.selectedIndex = index
  select.onchange = () => change(select.selectedIndex)
  field.append(select)
  return field
}
export function card(item, count = 1, equipped = false) {
  const row = el('div', 'row')
  const info = el('div', 'info', item.name + (count > 1 ? ` ×${count}` : ''))
  info.style.color = item.color||tiers[item.tier].color
  info.append(el('div', 'desc', `${equipped ? 'Equipped · ' : ''}${item.rarity} · ${item.type} · ${equipLabel(item)}`))
  info.append(el('div', 'price', bonuses(item.bonus)))
  if(item.mythic)info.append(el('div','desc',item.skill+' '+item.need+' · '+item.passive+' F · '+item.special+' · '+item.effect))
  if(item.uniform!=null){
    info.append(el('div','desc',item.lore))
    if(regalia[item.uniform].style!=='space')info.append(el('div','desc','Match helm, torso and legs for +10% damage with '+item.skill+'.'))
  }
  if(handNotes[item.slot])info.append(el('div','desc',handNotes[item.slot]))
  row.append(gearArt(item), info)
  return row
}

function outfitPicker(body,s,view,update){
  const {uniform,piece}=view,set=regalia[uniform]
  const pieces=regaliaGear.slice(uniform*4,uniform*4+4)
  function choice(label,active,fn){
    const b=button(label,fn,'outfitChoice')
    b.setAttribute('aria-pressed',active)
    return b
  }
  const roles=el('div','outfitRoles')
  for(const option of regalia.filter(o=>o.rank===set.rank)){
    const b=choice(option.label,set===option,()=>update({uniform:option.index}))
    const kit=regaliaGear.slice(4*option.index,4*option.index+4)
    const equipped=Object.fromEntries(kit.map(g=>[g.slot,g.id]))
    const preview={...s,gear:{...s.gear,bow:1},slot:option.slot==='pick'?2:option.style==='ranger'?6:0,
      style:weaponTool(option.slot),armory:{equipped},arts:{bow:option.slot}}
    b.prepend(courierPortrait(preview))
    b.style.setProperty('--shine',option.accent)
    roles.append(b)
  }
  const ranks=el('div','outfitRanks')
  for(const o of regalia.filter(o=>o.style===set.style)){
    ranks.append(choice(o.name,set===o,()=>update({uniform:o.index})))
  }
  const parts=el('div','outfitParts')
  for(const [i,g] of pieces.entries()){
    const b=choice(g.type,piece===i,()=>update({piece:i}))
    b.prepend(gearArt(g))
    b.title=g.name
    parts.append(b)
  }
  body.append(roles,ranks,parts)
  return pieces[piece]
}

function forgeView(game){
  const s=game.s,a=s.armory
  if (!ui.has(game)) {
    const first = s.r * 3
    const material = [first,first+1,first+2].find(i => a.stock[i]) ?? first
    ui.set(game, { material, slot:0, tier:0, rune:0, outfits:false, uniform:0, piece:1 })
  }
  return ui.get(game)
}
export function selectOutfit(game,item){
  const set=regalia[item.uniform]
  if(set)Object.assign(forgeView(game),{outfits:true,uniform:set.index,piece:set.pieces.indexOf(item.name)})
}

export function forgePanel(game, body, show, onForged, compareGear) {
  const s = game.s, a = s.armory
  const view = forgeView(game)
  function update(patch) {
    Object.assign(view, patch)
    show()
  }
  const modes=el('div','forgeModes')
  for(const [outfits,title] of [[false,'Custom gear'],[true,'Outfits']]){
    const b=button(title,()=>update({outfits}),'outfitChoice')
    b.setAttribute('aria-pressed',outfits===view.outfits)
    modes.append(b)
  }
  const controls=el('div','smithControls'),result=el('div','smithResult')
  body.append(controls,result)
  controls.append(modes)
  const item=view.outfits?outfitPicker(controls,s,view,update):customPicker(controls,view,a,update)
  const material = materials[item.material], price = tiers[item.tier]
  const origin = worlds[item.realm].name
  const source = ['Refine timber in Backpack', 'Refine ore in Backpack', 'Defeat monsters'][item.material % 3]
  result.append(card(item),compareGear(s,item))
  const cost = [`${material.name} ${a.stock[item.material]}/${price.cost}`, `Crowns ${s.bag.coin}/${price.coin}`]
  if(price.smith)cost.unshift(forgeSkills(price))
  if (price.crystal) cost.push(`Aether ${s.bag.crystal}/${price.crystal}`)
  for(const [k,n] of Object.entries(rareCost(item.tier)))cost.push(rares[k].name+' '+s.drops[k]+'/'+n)
  const blocked = forgeBlock(s, item)
  const make = button(blocked || 'Forge · +' + (12 + item.tier * 6) + ' craft XP', () => {
    if (forge(game, item.id)) onForged(item.id)
  }, 'action primary')
  make.disabled = Boolean(blocked)
  const actions = el('div', 'actions')
  actions.append(make)
  result.append(el('div', 'price', cost.join(' · ')), actions, el('div', 'desc', source + ' in ' + origin + '.'))
  if(item.slot==='armor'&&regalia[item.uniform]?.style==='space')result.append(el('div','desc','Sealed torso · Uses less oxygen on Vesper and on floors B3–B5.'))
  if(item.uniform!=null&&['armor','helmet','legs'].includes(item.slot)){
    const set=regalia[item.uniform]
    result.append(el('div','desc','Perfect roll · Wear two '+set.label+' armor pieces. '+counterTraits[set.style]))
  }
  if(!view.outfits)result.append(el('p', 'desc', material.lore))
}

function customPicker(body,view,a,update){
  const fields = el('div', 'grid')
  const preview = ({slot=view.slot,tier=view.tier,rune=view.rune}) => 'gear:'+design(view.material,slot,tier,rune)
  fields.append(
    picker('Material · owned', materials.map((m, i) => m.name + ' ×' + a.stock[i]), view.material, material => update({ material }), i=>'metal:'+i),
    picker('Equipment', slots.map(o => o.label), view.slot, slot => update({ slot }), slot=>preview({slot})),
    picker('Quality', tiers.map(t => t.name), view.tier, tier => update({ tier }), tier=>preview({tier})),
    picker('Engraving', runes.map(([name]) => name), view.rune, rune => update({ rune }), rune=>preview({rune})),
  )
  body.append(fields)
  return gearInfo(design(view.material, view.slot, view.tier, view.rune))
}
