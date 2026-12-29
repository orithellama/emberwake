import {culture} from './cultures.js'
import {localIngredient} from './harvests.js'
import {describe,transfer} from './professions.js'
import {fitsPack} from './pack.js'

// Each culture marks the same four turns in a different way. The courts of
// two planets sharing a terrain palette still keep separate records.
const rites=[
  'Orchard lanterns','Hearth procession','Seventh chorus','Supper for strangers',
  'Shell blessing','Last snow','Cairn march','Still wheel','Seven colors',
  'Singing grove','First graft','Unmasking','Flight of paper birds','Oak recital',
  'Mirror dance','Opening of the locks','Candle relay','Riders’ return',
  'Pearl vigil','Radio silence'
]
const turns=[
  ['Sowing','flower','Weaving garlands',['market','shrine'],{potion:2}],
  ['High sun','ore','Hanging bells',['tower','chapel'],{crystal:3}],
  ['Harvest','shroom','Setting tables',['inn','fire'],{manaPotion:2}],
  ['Long night','crystal','Lighting lamps',['fire','market'],{potion:1,manaPotion:1}]
]
export const termLength=3*1440
export function fair(s){
  const court=culture(s),a=s.realms[s.r],term=Math.floor(s.minutes/termLength)
  const [season,base,activity,sites,goods]=turns[(term+court.id)%4]
  const name=rites[court.id],host=a.sites[(1+term+court.id)%2]
  const day=Math.floor(s.minutes/1440)%3+1
  const here=!s.inside&&s.i===host.i&&s.j===host.j
  const vendor=court.names[(term+court.id)%court.names.length]
  const voted=a.fairTerm===term
  return {term,name,season,host,here,day,vendor,activity,sites,goods,
    festive:here&&day===3&&host.health>0&&!host.v.mode,
    pledge:{[localIngredient(s,base)]:3},sold:a.crateTerm===term,
    vote:voted?a.fairChoice:'',until:(term+1)*termLength}
}

export function holdFair(game,choice){
  const s=game.s,a=s.realms[s.r],event=fair(s)
  const {host,pledge,term,vote}=event
  if(!['watch','feast'].includes(choice))return 'Choose a feast or a night watch.'
  if(!event.here)return 'Visit '+host.name+' outdoors.'
  if(vote)return 'The council already accepted your pledge.'
  if(!host.health||host.v.mode||host.v.rule==='rival')return 'Free the host town first.'
  if(!game.canRest())return 'Leave combat first.'
  // Named donations are exact. A different planet's ore cannot be substituted.
  if(!(s.bag[Object.keys(pledge)[0]]>=3)||!transfer(s,pledge))return 'Bring '+describe(pledge)+'.'
  a.fairTerm=term
  a.fairChoice=choice
  a.fairUntil=s.minutes+termLength
  const feast=choice==='feast'
  a.rep=Math.min(100,a.rep+(feast?5:3))
  for(const p of a.sites){
    if(!p.health||p.v.rule==='rival')continue
    if(feast)p.v.food=Math.min(80,p.v.food+12)
    else p.health=Math.min(100,p.health+10)
  }
  const line=host.name+(feast?' opened the royal granaries. Kitchens receive extra food for three days.':
    ' lit the watch fires. Patrols will guard the roads for three days.')
  a.news.unshift({at:Math.floor(s.minutes),line})
  a.news.length=Math.min(20,a.news.length)
  game.train('diplomacy',30)
  game.emit('toast',line)
  game.sound('level')
  game.emit('save')
  return ''
}

export const hamperCost=18
export function buyHamper(game,coach,term){
  const s=game.s,event=fair(s)
  if(!coach?.caravan||coach.gone||!game.zone.objects.includes(coach)||
     Math.hypot(s.x-coach.x,s.y-coach.y)>48||event.term!==term)return 'Catch the coach again.'
  if(event.sold)return 'Sold out this season.'
  if(!fitsPack(s,event.goods))return 'Make room in your backpack.'
  if(!transfer(s,{coin:hamperCost},event.goods))return 'Need '+hamperCost+' crowns.'
  s.realms[s.r].crateTerm=term
  game.sound('loot')
  game.emit('toast',event.vendor+' sold you '+describe(event.goods))
  game.emit('save')
  return ''
}
