import {skillLevel} from './progression.js'
import {rank,trades} from './professions.js'
import {skillName} from './score-skills.js'
import {regalia,regaliaGear} from './regalia.js'
import {validName as validPilotName} from './pilot-name.js'

// Only choices are saved. Skill levels, titles and bonuses are derived again on load.
export const paths=[
  ['Courier','compass','Any weapon','Adapt to any style. No special bonuses.',{}],
  ['Necromancer','staff','Magic','Recover 4% of direct damage as health.',{leech:4}],
  ['Paladin','shield','Melee','Gain 6% resistance while wielding a sword.',{resist:6}],
  ['Assassin','sword','Melee','Gain 5% critical chance and 3% dodge.',{critical:5,dodge:3}],
  ['Gunslinger','gun','Gun','Gain 6% accuracy and 4 damage.',{accuracy:6,power:4}],
  ['Hawkeye','bow','Ranged','Gain 4% accuracy and 5% critical chance.',{accuracy:4,critical:5}]
].map(([name,art,label,detail,effect],i)=>({name,art,label,detail,effect,tool:i?art==='shield'?'sword':art:''}))
export const sets={
  mage:{power:6},knight:{resist:5},gunner:{critical:5},ranger:{accuracy:5,dodge:2},space:{resist:3,dodge:3}
}
export const combatLevel=s=>{
  const training=['sword','gun','staff'].map(k=>skillLevel(s.mastery?.[k]||0))
  return Math.floor((skillLevel(s.skill?.combat||0)*2+Math.max(...training)+rank(s,'defense'))/4)
}
export function titles(s){
  return [
    ['Wayfarer','Begin a journey',true],
    ['Wolfbane','Defeat 50 enemies',s.kills>=50],
    ['Stargazer','Repair the warp drive',!!s.gear?.warp],
    ['Landholder','Found a settlement',Object.values(s.estates||{}).some(t=>t?.plots?.length)],
    ['Sigil keeper','Recover all four sigils',s.progress?.filter(p=>p.boss).length===4],
    ['The Undying','Defeat 1,000 enemies',s.kills>=1000],
    ['Grandmaster','Master a skill',masteries(s).some(m=>m.level===99)]
  ]
}
export function masteries(s){
  // The order is part of the saved cape selection.
  return [...trades.map(t=>t.id),'combat','craft','fire'].map(id=>({name:skillName(id),level:rank(s,id)}))
}
export const validCourierName=name=>typeof name==='string'&&/^[\p{L}\p{N}][\p{L}\p{N} '’-]{0,17}$/u.test(name)
export function normalizeHero(s,raw=s.hero){
  const pick=(n,size)=>Number.isInteger(n)&&n>=0&&n<size?n:0
  const name=typeof raw?.name==='string'?raw.name.trim():''
  const title=pick(raw?.title,7),cape=pick(raw?.cape,trades.length+4)
  return {name:validCourierName(name)||validPilotName(name)?name:'Courier',
    title:title&&titles(s)[title][2]?title:0,cape:cape&&masteries(s)[cape-1]?.level===99?cape:0,
    dye:pick(raw?.dye,6),mask:pick(raw?.mask,5),eyes:pick(raw?.eyes,6),
    path:combatLevel(s)>=10?pick(raw?.path,paths.length):0}
}
export function suitBonus(s){
  const e=s.armory?.equipped
  if(!e||e.helmet==null)return null
  const i=(e.helmet-regaliaGear[0].id)/4
  return Number.isInteger(i)&&e.armor===e.helmet+1&&e.legs===e.helmet+2?regalia[i]||null:null
}
export function combatPerks(s){
  const b={power:0,resist:0,accuracy:0,dodge:0,critical:0,leech:0}
  const path=paths[s.hero?.path],set=suitBonus(s)
  if(path?.tool&&s.slot!==1&&s.slot!==2&&(s.slot===6?'bow':s.style)===path.tool)Object.assign(b,path.effect)
  if(set)for(const [k,n] of Object.entries(sets[set.style]))b[k]+=n
  return b
}
