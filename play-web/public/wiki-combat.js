import {eliteKinds} from './bloodsteel.js'
import {disciplines,schools,wandPower} from './disciplines.js'
import {attackInterval} from './gear.js'
import {eliteHeirlooms} from './heirlooms.js'
import {paths,sets} from './hero.js'
import {actions,defaults} from './hotbar.js'
import {manaGrowth,skillThreshold} from './progression.js'
import {regalia,regaliaGear,uniforms} from './regalia.js'
import {familyNames,hunts,masterPosts,slayerRanks,slayerShop,slayerTrophies} from './slayer-data.js'
import {describe} from './professions.js'

const title=name=>name[0].toUpperCase()+name.slice(1)
const percent=value=>Math.round(value*100)+'%'
const techniques=arts=>arts.map(a=>['Lv. '+a.level+' · '+a.name+' → '+a.special,'art-'+a.id])
const perks={power:' damage',resist:'% resistance',critical:'% critical chance',accuracy:'% accuracy',dodge:'% dodge'}
export const outfitBonus=style=>Object.entries(sets[style]).map(([id,n])=>'+'+n+perks[id]).join(' · ')

// Link each technique to its own illustrated page, including its special
// and timing on each world. Keep the order used by the Fighting book.
const chapters={
  Melee:techniques(disciplines.sword),
  Ranging:techniques(disciplines.bow),
  Shooting:techniques(disciplines.gun),
  ...Object.fromEntries(schools.map(school=>[title(school),techniques(disciplines.staff.filter(a=>a.school===school))]))
}

export function combatPages(){
  const pages=[]
  function add(id,name,art,description,stats,source,related,refs){
    pages.push({id:'guide-'+id,name,category:'Guides',art,description,stats,source,related,refs})
  }
  add('combat','Combat · weapons & special powers',['icon','sword'],
    'Press Y for the Fighting book. Start in Setup to choose your weapon, a quick spell, a special and a movement skill. Tap a foe to approach and keep attacking, or face it and hold Space.',
    {'G · Equipment':'Save one weapon per style. Q cycles through them.',
      'F · Special':'20 stamina or 24 mana. Recharges in 5 s, or 2.5 s with a tier 3 warp core.',
      'R · Guard':'Face the attacker. Parry in the first 0.24 s, then counter within 2 s for ×1.65 damage.',
      'Shift · Dodge':'16 stamina. Low gravity extends the dash.',
      'T · Teleport':'Blink to clear ground. Recharges in 4 s, or 2 s after the Highmere guardian.',
      'T · Roll':'20 stamina · 2.5 s cooldown · at least 0.55 s of protection',
      'T · Jump':'24 stamina · 4 s cooldown · landing stuns nearby ordinary enemies'},
    'Choose Follow weapon to use the special of each weapon you draw, including a Mythic’s unique power. Assigning a specific special keeps F on that move through weapon switches.',
    ['guide-loadout','guide-techniques','guide-hotbar','guide-training','guide-reach','guide-casting','guide-elites','adventure-guard','adventure-guardian','guide-powers'])

  add('techniques','Fighting book · attacks & spells',['icon','grimoire'],
    'Each row pairs a normal attack with its F special. Select one to compare reach, cost, damage and attack timing. Expand a school to see every spell rank.',
    {Melee:'Swordsmanship',Ranging:'Archery · bow or crossbow',Shooting:'Marksmanship · gun',
      Magic:disciplines.staff.length+' spells in '+schools.length+' schools · staff or wand'},
    'Open Y and select a chapter to equip a technique. A forged crossbow grants its own technique immediately. Once you reach Archery 6 you can use it with a bow too.',
    ['guide-combat','guide-training','guide-casting','guide-reach','recipe-bow','guide-thrones'],chapters)

  add('loadout','Four weapon slots & switching',['icon','shield'],
    'In G → Equipped, select Melee, Gun, Magic or Ranged and equip a weapon. The mint diamond marks the active one. Q cycles in that order, skipping Ranged until you have a bow or crossbow.',
    {Melee:'Sword',Gun:'Gun',Magic:'Staff or wand',Ranged:'Bow or crossbow',
      'Active bonuses':'Only the drawn weapon adds stats. Armor, accessories, tools and the left-hand shield stay equipped.',
      'Quick cast':'A spell fired while holding a gun gets neither weapon’s damage bonus.',
      'Mana cap':'A lower limit trims excess mana. Switching back does not refill it.'},
    'The first three styles have starter weapons. Equipping an upgrade keeps it out of your backpack and puts the old piece back in the pack. In Y, choose the technique to use each time you draw that style.',
    ['guide-gear','guide-outfits','guide-hotbar','guide-combat','guide-techniques','guide-casting','guide-courier'])

  const outfits={}
  for(const set of regalia){
    const torso=regaliaGear.find(item=>item.uniform===set.index&&item.slot==='armor')
    const list=outfits[set.label]??=[]
    list.push([set.name+' · Courier '+torso.level+' · '+set.skill+' '+set.need,'gear-'+torso.id])
  }
  add('outfits','Outfits & set bonuses',['gear',regaliaGear[1].id],
    'Wearing two armor pieces of one role improves a perfect roll, even across ranks. Wear the helmet, torso and legs from the same named outfit for the extra set bonus below. You can change weapons and keep both bonuses.',
    Object.fromEntries(Object.entries(uniforms).map(([style,[label]])=>[label,outfitBonus(style)])),
    'In G → Forge → Outfits, choose your style and forge each piece separately. The levels below are for wearing the armor. The matching weapon or tool has its own skill requirement.',
    ['adventure-counter','guide-gear','guide-loadout','guide-courier','guide-refining'],outfits)

  add('training','Combat training & mastery XP',['icon','star'],
    'Land direct hits to train Swordsmanship, Magic, Archery or Marksmanship. Bows and crossbows use Archery. Firearms use Marksmanship. Each hit gives 3 XP, plus a bonus for whole groups of HP removed. Overkill, bleeding, poison and burns add no mastery XP.',
    {'Elite':'+1 XP per 4 damage','Boss, lair keeper or veteran':'+1 XP per 5 damage',
      'Other native with 100+ max HP':'+1 XP per 12 damage',
      Example:'Removing 60 HP earns 18 XP on an elite, 15 on a veteran or 8 on a large native.',
      'Skill level 2':skillThreshold(2)+' XP','Combat level 10':'Open My courier → Paths while safe. Draw the matching weapon to activate its bonus.'},
    'Kills train Combat separately. A critical strike multiplies base damage by 1.5. Sword criticals also cause three seconds of bleeding. Check My courier → Stats for accuracy, critical chance and dodge.',
    ['skill-combat','skill-sword','skill-bow','skill-gun','skill-staff','guide-elites','guide-slayer','guide-skills','guide-courier','adventure-sneak','adventure-edge'],
    {Paths:paths.slice(1).map(path=>[path.name+' · '+path.label+' · '+path.detail])})

  const assignments={}
  for(const [id,h] of Object.entries(hunts)){
    const post=masterPosts[h.master]
    const title=post?post.location+' · '+post.title:'Field contracts'
    const gate=post?' · '+slayerRanks[h.rank].name:''
    const targets=h.families?' '+h.families.map(f=>familyNames[f]).join(' / ')+'.':''
    const trophy=slayerTrophies[id]
    ;(assignments[title]??=[]).push(['Lv. '+h.level+gate+' · '+h.name+' · '+h.detail+targets+' '+h.pay+' crowns and '+h.marks+' marks.'+
      (trophy?' First completion · '+trophy.name+'. '+trophy.effect:'')])
  }
  assignments['Mark shop']=slayerShop.map(r=>[r.name+' · '+r.marks+' marks · '+describe(r.gain)])
  add('slayer','Slayer masters & contracts',['icon','skull'],
    'Open Skills → Slayer → Activities. Take one field contract anywhere or choose Masters and track a post. Speak to the master near the central road. The endless horde counts any combination of 500 zombies, wolf zombies and dragon zombies. Skeletons count toward undead assignments.',
    Object.fromEntries(slayerRanks.map(r=>[r.name,r.marks+' lifetime marks · +'+r.bonus+' Slayer XP per assigned kill'])),
    'Track a matching hunting ground under Contract. Kills count across planets. Return to any post of the issuing guild to collect pay. Every fifth hand-in adds 50% to the crown reward and every tenth doubles it. Abandoning a contract resets the streak. Spend marks in Rewards without losing rank.',
    ['profession-slayer','profession-necromancy','guide-training','guide-maps'],assignments)
  add('elites','Elite enemies & rare drops',['gear',7288],
    'A glowing diamond marks an elite. A red ! warns of an enemy at least eight combat levels above you. Dodge Bloodfang, use a special against Fleetfoot and draw a Warden away from its allies.',
    {...Object.fromEntries(eliteKinds.map(e=>[e.name,e.trait])),
      Ancient:'1 in 240 from elites, lair keepers or bosses',
      Celestial:'1 in 1,200 from elites, 1 in 300 from lair keepers or bosses, 1 in 100 from the Twelve Thrones'},
    'Each rarity has four equally likely designs. Inspect a drop on the ground, then pick it up to record it in My courier → Collection.',
    ['guide-training','guide-thrones','guide-loot','guide-gear',...eliteHeirlooms.map(item=>'gear-'+item.id)])

  const ranged=[...disciplines.bow,...disciplines.gun,disciplines.staff[0]]
  add('reach','Training at range',['icon','bow'],
    'Face your target and hold Space, or tap a foe to close the gap. Moving narrows your aim. In caves, step clear of pillars before firing. Low gravity slows projectiles.',
    Object.fromEntries(ranged.map(art=>[art.name,art.range+' px'])),
    'These are normal attack ranges. F uses its own radius and starts with the nearest enemy. Specials skip the evasion roll. A projectile keeps its attack and element if you change weapons before it lands.',
    ['guide-combat','guide-training','guide-techniques','guide-casting',...ranged.map(art=>'art-'+art.id)])

  add('casting','Magic · staff or wand?',['icon','wand'],
    'At equal Magic, a wand casts sooner and hits for less. Both weapons use the same spells and mana costs. Set a main spell in Y → Magic and a second one in Setup → Quick spell.',
    {'Staff interval':'100%','Wand interval':percent(attackInterval({slot:'wand'})),'Staff damage':'100%','Wand damage':percent(wandPower),
      'Starting mana':manaGrowth.base,'Each Courier level':'+'+manaGrowth.courier+' MP','Each Magic level':'+'+manaGrowth.magic+' MP',
      'Each gear Magic point':'+'+manaGrowth.gear+' MP','Mana per second':'6 + 0.08 per Magic level, up to 9. High hunger, thirst or exhaustion slows recovery.'},
    'For a quick combo, cast Water lash to slow a foe and follow with Spark within four seconds to stun it. Cast Fire bolt after Water lash instead to break guardian armor.',
    ['guide-reactions','guide-techniques','guide-hotbar','guide-potions','guide-loadout','skill-staff','art-water','art-spark','art-fire','adventure-spells','adventure-stamina','guide-gear'])

  add('reactions','Elemental weaknesses & reactions',['icon','firewave'],
    'Draw a staff or wand to see nearby enemies’ weaknesses. A matching weakness adds 40% damage. Hitting a foe with its own element reduces damage by 28%. Follow up on the same foe within four seconds to trigger a reaction.',
    {'Fire foe':'Use Frost. Both water and ice spells count.', 'Frost foe':'Use Spark.', 'Spark foe':'Use Fire.',
      'Steam break':'Fire + Frost · ×1.42 damage and shatters armor',
      'Flash freeze':'Frost + Spark · ×1.42 damage and a 1.1 s stun',
      Plasma:'Fire + Spark · ×1.9 damage'},
    'Either order works. To trigger reactions with one button, choose Arc staff and set Survival → Spells to Cycle. Its casts rotate through Frost, Spark and Fire.',
    ['guide-casting','guide-techniques','art-staff','art-water','art-fire','art-spark','adventure-guardian','adventure-spells'])

  add('hotbar','Custom hotbar',['icon','editBar'],
    'Open Menus → Hotbar and choose a slot. You can also right-click a slot or press and hold it on a touchscreen to edit it directly. Pick an action. Choosing one already on the bar swaps the two slots. Each courier saves separate shortcuts.',
    {'Defaults 1–4':defaults.slice(0,4).map(id=>actions.get(id).name).join(' · '),
      'Defaults 5–8':defaults.slice(4).map(id=>actions.get(id).name).join(' · '),
      Items:'Show the remaining supply. Try Mana potion or Ion fizz.',
      Gear:'Draw a saved weapon directly. Main weapon returns to your last sword, gun or magic weapon.',
      Actions:'Pin guard, dodge, a special, movement, refill flask or other actions.',
      Spells:'Quick spell follows the Fighting book. Pin a named spell to keep it fixed. Both share the normal attack cooldown.',
      Menus:'Jump straight to a page such as Skills or the map.'},
    'Clear slot leaves one space empty. Reset restores all eight defaults. If you clear Quick spell, open Spells to put it back or pin the spell you want to cast.',
    ['guide-menus','guide-combat','guide-loadout','guide-techniques','guide-potions','item-manaPotion','recipe-manaPotion','adventure-ionFizz'])
  return pages
}
