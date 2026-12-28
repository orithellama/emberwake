// Calendar time moves armies. Food, rent, remedies and immigration use the
// active payroll clock, so sleeping cannot manufacture families or revenue.
import {hash,distance} from './world.js'
import {culture} from './cultures.js'
import {countJob,mealsNeeded} from './household.js'
import {transfer} from './professions.js'
import {roadShipment} from './caravan.js'

const cap=(n,max=100)=>Math.max(0,Math.min(n,max))
const read=(n,max,fallback=0)=>Number.isSafeInteger(n)?cap(n,max):fallback
export function civicState(v,beat){
  const until=read(v?.siege?.until,beat+4)
  return {
    settlers:read(v?.settlers,30),welcoming:v?.welcoming!==false,
    fever:read(v?.fever,6),scarcity:read(v?.scarcity,8),
    prosperity:read(v?.prosperity,100,50),progress:read(v?.progress,3),
    births:read(v?.births,1e6),arrivals:read(v?.arrivals,1e6),
    truce:read(v?.truce,beat+24),victories:read(v?.victories,1e6),
    siege:{mode:until&&v.siege?.mode==='defend'?'defend':'',until,mask:read(v?.siege?.mask,6)}
  }
}
export const seats=t=>t?2*t.plots.length+(t.plots.some(p=>p.kind==='inn')?8:0):0
export const atSeat=(s,p)=>!s.inside&&!s.inOrbit&&!s.flight&&p&&s.i===p.i&&s.j===p.j
export const governor=(a,p,t)=>p.v.rule==='rival'?a.rival:p.v.rule==='crown'&&t?t.name:a.name
export const outposts=a=>a.sites.filter(p=>p.v.patrol).length
export const homeWatch=a=>Math.max(0,a.d.guard-outposts(a))
export const roadOpen=(a,p)=>p.health>0&&p.v.rule!=='rival'&&!p.v.mode&&p.v.road&&a.d.routes.includes(a.sites.indexOf(p))
export const civicIssue=c=>c.siege.mode?'Under siege':c.fever?'Fever · '+c.fever+' shifts':c.scarcity?'Food shortage':''
export function civicPayroll(s,r,a,announce,blockade){
  const t=s.estates[r],d=a.d,c=d.civic
  const demand=mealsNeeded(d),supply=d.pantry+countJob(d,'grower')*2
  const fed=supply>=demand
  if(c.fever&&d.infirmary&&d.storage.flower>=2){
    d.storage.flower-=2
    c.fever=0
    announce(a,a.beat,'The infirmary used two flowers from storage. The fever has lifted.')
  }
  if(c.fever){
    d.morale=cap(d.morale-4)
    if(!--c.fever)announce(a,a.beat,'The last patients in '+t.name+' have recovered.')
  }
  c.scarcity=fed?0:cap(c.scarcity+1,8)
  if(c.scarcity===1)announce(a,a.beat,'The kitchens in '+t.name+' ran short. Assign growers or bring mushrooms.')
  if(c.scarcity===3&&!c.fever){
    c.fever=6
    announce(a,a.beat,'Fever in '+t.name+'. Bring two tonics to People. Gathering teams are resting.')
  }
  const trade=blockade?0:a.sites.filter(p=>roadOpen(a,p)&&p.v.agreement).length
  c.prosperity=cap(c.prosperity+(c.fever?-6:!fed?-9:d.tax>20?-3:d.workers?2+trade:0))
  if(c.settlers>seats(t)||c.settlers&&(c.scarcity>=4||d.morale<25||c.prosperity<20)){
    c.settlers--
    announce(a,a.beat,'A resident moved away from '+t.name+'.')
  }
  const safe=fed&&!c.fever&&!c.siege.mode&&d.morale>=65&&d.tax<=15&&d.workers&&supply>demand
  const room=c.settlers<seats(t)&&t.plots.some(p=>p.kind==='well')
  if(!safe||!room||!c.welcoming)c.progress=0
  else if(++c.progress>=4){
    c.progress=0
    const birth=c.settlers>=2&&(c.settlers+1)%3===0
    c.settlers++
    if(birth)c.births++
    else c.arrivals++
    announce(a,a.beat,birth?'A child was born in '+t.name+'.':'A new resident settled in '+t.name+'.')
  }
  // Rents are paid by the households, while a protected province pays
  // tribute only when the route is open and the courier keeps its garrison.
  const tribute=blockade?0:a.sites.filter(p=>p.v.rule==='crown'&&p.v.patrol&&roadOpen(a,p)).length*5
  return tribute+Math.floor(c.settlers*d.tax*c.prosperity/1000)
}

function occupy(a,p,rule,beat,announce){
  if(p.v.rule===rule)return
  p.v.rule=rule
  if(rule==='rival'){
    p.v.agreement=false
    p.v.patrol=false
  }
  announce(a,beat,(rule==='rival'?a.rival:a.name)+' took control of '+p.name+'.')
}

export function warFront(a,beat,roll,win,announce){
  const border=a.sites.slice(3).filter(p=>p.health&&!p.v.mode&&p.v.peace<=beat&&
    (win?p.v.rule==='rival':p.v.rule!=='rival'&&!p.v.patrol))
  if(border.length)occupy(a,border[roll%border.length],win?'realm':'rival',beat,announce)
}
export function verdict(a,p,beat,announce){
  if(!p.health||!a.war||p.v.patrol||p.v.wall>0)return
  occupy(a,p,'rival',beat,announce)
}
function endSiege(c,beat){
  c.siege={mode:'',mask:0,until:0}
  c.truce=beat+12
}
export function siegeTick(s,r,a,beat,roll,strength,announce){
  const d=a.d,c=d.civic,t=s.estates[r],v=c.siege
  if(v.mode){
    if(!a.war||beat>=v.until){
      const left=[1,2,4].filter(bit=>!(v.mask&bit)).length
      const needed=left*10+4+5*a.sites.filter(p=>p.v.rule==='rival').length
      if(!a.war||strength>=needed){
        announce(a,beat,t.name+(a.war?' held the walls.':' is safe under the truce.'))
      }else{
        const loss=Math.min(d.treasury,needed-strength)
        d.treasury-=loss;d.losses+=loss;d.morale=cap(d.morale-10)
        d.pantry=cap(d.pantry-2*left,60)
        announce(a,beat,'The siege of '+t.name+' cost '+loss+' crowns and 10 happiness. Post more guards.')
      }
      endSiege(c,beat)
    }
  }else if(a.war&&beat>=c.truce&&roll%3===0){
    c.siege={mode:'defend',mask:0,until:beat+4}
    announce(a,beat,a.rival+' is besieging '+t.name+'. Defend your home within 12 game hours.')
  }
}
export function homeKill(g,o){
  const {s,zone:z}=g,a=s.realms[s.r],c=a.d.civic,v=c.siege
  if(!v.mode||!z.objects.includes(o)||v.mask&(1<<o.slot))return
  v.mask|=1<<o.slot
  if(v.mask!==7)return
  c.victories++;endSiege(c,a.beat);z.alarm=''
  a.d.morale=cap(a.d.morale+8)
  a.rep=Math.min(100,a.rep+5)
  a.balance=Math.min(80,a.balance+8)
  const line=z.estateName+' defended · +8 happiness · +5 standing'
  a.news.unshift({at:a.beat*180,line});a.news.length=Math.min(a.news.length,20)
  g.emit('toast',line)
}

export const civicOrders=new Set(['welcome','treat','road','agreement','patrol','claim'])
export function civicOrder(g,action,index){
  const {s}=g,a=s.realms[s.r],t=s.estates[s.r],d=a.d,c=d.civic
  if(!t)return 'Build a house first.'
  if(action==='welcome'){
    c.welcoming=!c.welcoming
    if(!c.welcoming)c.progress=0
    return ''
  }
  if(action==='treat'){
    if(!atSeat(s,t)||!c.fever)return 'Visit your settlement during an outbreak.'
    if(!transfer(s,{potion:2}))return 'Bring two tonics.'
    c.fever=0;c.scarcity=0
    return ''
  }
  const p=Number.isSafeInteger(index)&&a.sites[index]
  if(!p)return 'Choose a district.'
  const v=p.v
  if(action==='patrol'&&v.patrol){v.patrol=false;return ''}
  if(!p.health||v.mode)return 'Rebuild or defend the district first.'
  if(action==='road'){
    if(!d.depot||!d.routes.includes(index)||v.road)return 'Sign a timber route first.'
    if(!roadShipment(s,t,p,0))return 'No overland route nearby.'
    if(!transfer(s,{wood:8,ore:4,coin:30}))return 'Road crews need 8 timber, 4 ore and 30 crowns.'
    v.road=true
    g.train('construction',100)
  }else if(action==='agreement'){
    if(!roadOpen(a,p)||v.agreement||a.rep<10)return 'Open the road and reach 10 standing.'
    if(!transfer(s,{coin:18}))return 'Bring 18 crowns.'
    v.agreement=true
    g.train('diplomacy',32)
  }else if(action==='patrol'){
    if(!roadOpen(a,p)||!homeWatch(a))return 'Open a road and recruit a spare guard.'
    v.patrol=true
  }else if(action==='claim'){
    if(d.charter<6||!d.keep||index<3||!v.road||v.rule==='crown')return 'An independent kingdom needs a road to an unclaimed border district.'
    if(!atSeat(s,p))return 'Visit this district outdoors.'
    if(v.rule==='realm'&&(!v.agreement||a.rep<40))return 'Sign a trade agreement and reach 40 standing.'
    if(v.rule==='rival'&&!a.war)return 'A truce protects this district.'
    if(d.army<2||!transfer(s,{rations:4}))return 'Bring two soldiers and four rations.'
    d.army-=2
    if(v.rule==='rival'){
      v.mode='liberate';v.until=a.beat+4;v.mask=0
    }else v.rule='crown'
  }else return 'Unknown order.'
  return ''
}

// Moving squads use the same path planner and citizen art as townspeople.
// A pair of sentries represents a larger garrison, keeping local AI bounded.
export function syncWatch(s,z,p,spot){
  const a=s.realms[s.r],d=a.d,c=d.civic,t=s.estates[s.r]
  const home=t&&z.estateSize,watch=home?Math.min(2,homeWatch(a)+Number(d.army>0)):Number(!!(p?.health&&p.v.patrol&&t))
  if(home)z.civicCount=c.settlers
  const settlers=home?Math.min(5,Math.ceil(c.settlers/3)):0
  z.objects=z.objects.filter(o=>!o.civic||o.index<(o.patrol?watch:settlers))
  if(!watch&&!settlers)return
  const court=culture(s)
  function add(i,soldier){
    const id=z.key+'@'+(soldier?'watch':'settler')+i
    if(z.objects.some(o=>o.id===id))return
    const plot=home?t.plots[i%t.plots.length]:{x:0,y:0}
    const point=spot(plot.x+(i%2?35:-35),plot.y+40)
    const variant=hash(z.seed,i,soldier?497:498),name=court.names[variant%court.names.length]+' '+court.houses[i%court.houses.length]
    const trade=soldier?'Patrol guard':['Miller','Weaver','Baker','Teacher','Mason'][i]
    const citizen={id:court.id,variant,name,trade}
    const duty=soldier?{name:trade,work:'On patrol',sites:['fence','bank','market','house','well'],call:'Stay alert!',speed:26}:
      {name:trade,work:['Grinding grain','Weaving linen','Kneading dough','Teaching','Cutting stone'][i],sites:[['well','market'],['market','guild'],['bakery'],['library','chapel'],['forge','well']][i],call:'Good day!'}
    z.objects.push({...point,homeX:point.x,homeY:point.y,citizen,duty,v:variant%4,id,kind:'villager',resident:1+i,
      patrol:soldier,civic:true,estate:!!home,index:i,prompt:'Talk to '+name+' · '+trade})
  }
  for(let i=0;i<watch;i++)add(i,true)
  for(let i=0;i<settlers;i++)add(i,false)
}

export function guardStrike(game,e,enemy,kill){
  if(!enemy||distance(e,enemy)>86||game.time<(e.nextStrike||0))return
  e.nextStrike=game.time+1.8
  const d=game.s.realms[game.s.r].d
  const amount=Math.min(enemy.hp,12+Math.min(25,d.army+d.guard))
  enemy.hit=.18
  enemy.hp-=amount
  game.pop(enemy,'−'+amount,'#8ddffa',true)
  game.fx.push({x:enemy.x,y:enemy.y-6,nova:10,color:'#9adff0',ttl:.25,life:.25})
  if(enemy.hp<=0){
    if(enemy.warning)enemy.warning.life=0
    kill(game,enemy)
    enemy.gone=true
    game.emit('save')
  }
}
