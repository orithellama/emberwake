import {appearance} from './heraldry.js'
import {inks} from './gear.js'
import {infernalInk} from './infernal.js'
import {uniformParts,uniformCoat,uniformLegs} from './regalia.js'

// Forge swatches, then Fire of the Night and Infernal weapons.
const metal=inks.map(row=>row.map(n=>'#'+n.toString(16).padStart(6,'0')))
metal.push(['#210f2a','#542348','#952436','#ed4a2f','#ff9843','#fff19c'])
metal.push(infernalInk.map(n=>'#'+n.toString(16)))
const gems=['#ff665d','#ff9639','#f496ff','#79dbff','#fff15c','#b191ff','#63ffe4','#a3ff76',
  '#83ee91','#ffc696','#c5e9e8','#97edff','#ffde80','#fd5b9a','#f37631','#dafff9']
const piping=['#b56a52','#eeb781','#b9deff','#ffb6f4','#ffca55']

export function outfit(parts){
  const worn={}
  for(const token of parts){
    const [slot,index,rank,rune]=token.split(',')
    if(slot==='look'){worn.look=appearance(index,+rank,+rune,token.split(',')[4]);continue}
    if(slot==='pack'){worn.pack=Number(index);continue}
    if(index?.startsWith('u')){
      const i=index.slice(1)
      if(Object.hasOwn(uniformParts,i))worn[slot]=uniformParts[i]
      continue
    }
    const m=metal[index]
    if(!m)continue
    const tier=Number(rank),gem=gems[rune],trim=piping[tier]
    const tones={a:m[0],b:m[1],c:m[2],d:m[3],e:m[4],f:m[5],r:gem,y:trim}
    worn[slot]={m,tier,gem,trim,tones}
  }
  return worn
}

export function helmTint(helmet){
  if(!helmet)return {}
  const {m}=helmet
  return {W:m[5],I:m[4],S:m[3],A:m[3],M:m[2],U:m[1],L:m[2]}
}

export function crown({stamp,box,line,put},helm,x,bob,side,rear){
  const {m,tier:t,trim,gem,tones}=helm,y=2-bob
  // Keep the courier's ears and eyes exposed. The front brow, side hinge
  // and rear spine take turns as the head turns through the four views.
  const centre=x+(side?10:7)
  stamp(x-1,y+1,[
    '..fe.........ed..','.feeffffffffeedc.','.eedeeeeeeedddcc.',
    '.edddeeeeedddccb.','edccdddddddcccbba','cbbbbbbbaaabbbbba'
  ],tones)
  if(t>=1){
    for(const d of side?[-1]:[-1,1]){
      const u=x+7+d*7
      box(m[0],u-1,y+5,3,8);box(m[3],u,y+5,1,7)
      box(m[4],u-1,y+5,3,2);put(gem,u,y+6)
      if(t>=2){
        line(trim,u,y+5,u+3*d,y+2,u+3*d,y+1)
        line(m[2],u,y+6,u+3*d,y+3)
        if(t>=3)line(m[5],u,y+3,u+2*d,y)
        if(t===4)line(trim,u,y+7,u+3*d,y+5)
      }
    }
  }
  line(trim,x,y+5,centre,y+6,x+14,y+5)
  if(t>=2){
    const z=rear?12:6
    box(m[1],centre-1,y+1,3,z);box(m[4],centre,y,1,z)
    box(trim,centre-1,y,3,2)
    if(t===4){box(trim,centre-2,y+1,5);put(gem,centre,y)}
  }
  stamp(centre-1,y+3,['.y.','yfy','ara','.a.'],tones)
}

export function greaves({box,line,put},worn,x,y,k,knee,bob,far){
  const {legs,boots}=worn
  if(legs){
    const {m,tier:t,trim,gem}=legs
    for(let j=0;j<3;j++)line(m[far?1:j===0?4:2],10+k+j,21-bob,knee+j-1,y,x+j,y+1)
    if(t>0)box(trim,knee-1,y,3)
    if(t>1)put(m[4],knee-2,y)
    if(t>2)box(m[3],knee-1,y-1,3)
    put(gem,knee,y)
  }
  if(boots){
    const {m,tier:t,trim,gem}=boots
    box(m[far?2:4],x+1,y+1,3);box(m[far?1:3],x+1,y+2,3)
    if(t>0)put(trim,x+3,y+1)
    if(t>1)box(m[4],x+3,y+2,2)
    if(t>2)box(trim,x,y+1,2)
    if(t===4)put(m[5],x,y)
    if(t>0)put(trim,x+1,y+2)
    put(gem,x+2,y+2)
  }
}

export function tunic(body,worn,bob,side,rear,phase){
  const {stamp,box,line,put}=body,y=17-bob
  if(worn.armor?.style)uniformCoat(body,worn.armor,y-2,side,rear,phase)
  else if(worn.armor){
    const {m,tier:t,trim,gem,tones}=worn.armor
    stamp(5,y,[
      '.fedeeeeeddd.','feedddeeddcccb','ecccdddeedccba',
      'dbbddeeedcccba','bccdddcccbbbaa','.bcbaayyaabca.','..aaayryaaa..'
    ],tones)
    for(const d of [-1,1]){
      const x=11+d*6
      if(t>=1){
        box(m[0],x-2,y,5,5);box(m[2],x-2,y+1,5,2)
        box(m[4],x-2,y,4);box(trim,x-1,y+3,3)
      }
      if(t>=2){box(m[3],x-1,y-1,3);put(gem,x,y+1)}
      if(t>=3)line(trim,x+d,y,x+3*d,y-2,x+3*d,y)
      if(t===4)box(m[5],x+2*d,y+1,2)
    }
    if(t>0)line(trim,8,y+2,11,y+4,14,y+2)
    put(gem,side?14:11,y+3)
  }
  if(worn.legs?.style)uniformLegs(body,worn.legs,y+4,side,rear,phase)
  else if(worn.legs){
    const {m,trim,gem,tier}=worn.legs
    for(const x of [7,12]){
      box(m[2],x,y+6,4,2);box(m[4],x,y+6,3)
      put(gem,x+2,y+7)
      if(tier>0)box(trim,x,y+7,tier>=2?2:1)
    }
  }
  if(worn.pack){
    const t=worn.pack,x=side?4:11
    const c=[null,metal[7],metal[6],metal[8],metal[11],metal[4],metal[2]][t]
    if(!c)return
    if(!rear&&!side){
      // The satchel sits behind the body. Only the straps and top of a
      // rolled blanket can be seen from the front.
      for(const d of [-1,1]){
        line(c[1],x+d*5,y+1,x+d*4,y+5)
        box(c[4],x+d*5,y+1,1,2)
        put('I',x+d*4,y+4)
        if(t>2)box(c[3],x+d*8,y+1,1,3)
        if(t>4)box(c[5],x+d*8,y,1,2)
      }
      return
    }
    box('D',x-4,y,9,8);box(c[2],x-3,y+1,7,6);box(c[4],x-3,y+1,7,2)
    box(c[5],x-2,y+1,4);box(c[0],x-3,y+4,7)
    box('Y',x-1,y+3,3,2);put('I',x,y+3)
    if(t>1)for(const d of [-1,1])box(c[3],x+4*d,y+4,1,3)
    if(t>2)box(c[5],x-3,y,7)
    if(t>=4)line('T',x-2,y+5,x,y+6,x+2,y+5)
    if(t>=5)box(c[5],x-3,y+6,7)
    if(t===6)box('T',x-1,y,3)
  }
}

export function necklace({line,box,put},w,bob,side,rear){
  const {m,tier:t,gem,trim}=w,x=side?15:11,y=19-bob
  if(rear){box(trim,10,y-2,3);put(gem,11,y-1);return}
  line(m[0],x-4,y-2,x,y+1,x+3,y-2)
  line(m[4],x-4,y-3,x,y,x+3,y-3)
  box(m[1],x-1,y-1,3,4);box(m[4],x-1,y,3,2)
  if(t>0)put(trim,x,y+2)
  if(t>1)box(m[5],x-1,y-1,3)
  if(t>2)for(const d of [-1,1])put(trim,x+2*d,y)
  if(t===4)put(gem,x,y+2)
  put(gem,x,y);put(m[2],x,y+1)
}

export function jewelry({box,put},worn,x,y){
  if(worn.band){
    const {m,gem,tier:t,trim}=worn.band
    box(m[0],x-5,y-2,3,4);box(m[3],x-5,y-2,2,3)
    if(t>0)put(trim,x-4,y-2)
    if(t>1)box(m[4],x-6,y-1,1,2)
    if(t>2)box(trim,x-5,y+1,2)
    if(t===4)put(m[5],x-5,y-3)
    put(gem,x-4,y)
  }
  if(worn.ring){
    const {m,tier:t,gem,trim}=worn.ring
    box(m[1],x-1,y-2,3,3);box(m[4],x-1,y-2,3,1)
    if(t>0)put(trim,x+1,y-1)
    if(t>1)put(m[5],x-1,y-1)
    if(t>2)put(trim,x,y-3)
    if(t===4)put(m[5],x-1,y-3)
    put(gem,x,y-1)
  }
}

// The weapon is drawn in grip coordinates. Keep reach and attack timing
// fixed while changing the guard, fuller, sights, crown and tool fittings.
export function weaponTint(piece){
  if(!piece)return {}
  const {m,gem,trim}=piece
  return {
    P:m[0],h:m[1],t:m[3],i:m[4],V:m[2],L:m[3],U:m[1],J:m[3],S:m[4],
    K:m[0],G:m[2],T:m[4],g:m[1],s:m[3],m:m[4],q:m[1],p:m[3],
    C:m[5],W:m[5],Y:trim,F:m[5],O:m[2],R:gem
  }
}

export function fittings({box,line,poly},xy,weapon,type,piece,f){
  if(!piece)return
  const {m,tier:t,gem,trim}=piece
  const bar=(c,a,b,d,e)=>line(c,...xy(a,b),...xy(d,e))
  const stone=(a,b)=>box(gem,...xy(a,b))
  const point=(a,b,c,d,e,h)=>poly(m[4],...xy(a,b),...xy(c,d),...xy(e,h))
  if(type==='sword'){
    const end=weapon==='dagger'?8:weapon==='saber'?12:13
    if(t>0)bar(m[2],4,0,end-2,0)
    if(t>=2)for(const k of [-1,1]){
      bar(trim,3,k*3,4,k*4)
      if(t>=3)point(5,k,7,k*3,9,k)
      if(t===4)bar(m[5],4,k*4,6,k*4)
    }
    if(t===4)bar(gem,5,0,end-1,0)
    stone(3,0)
  }else if(type==='gun'){
    const end=weapon==='gun'?7:weapon==='rifle'?13:10
    bar(m[4],3,-2,end,-2)
    bar(m[1],4,-1,end,-1)
    if(t>0)bar(trim,end,-3,end,0)
    if(t>=2)bar(m[3],end-3,-4,end,-4)
    if(t>=3)bar(m[5],end-3,-4,end-2,-4)
    if(t===4)bar(gem,3,-2,end-1,-2)
    stone(3,-2)
  }else if(type==='bow'){
    const u=weapon==='crossbow'?9:2
    for(const k of [-1,1]){
      if(t>0)bar(trim,u,k*3,u+1,k*3)
      if(t>=2)bar(m[3],u,k*4,u+1,k*6)
      if(t>=3)bar(m[5],u,k*5,u+2,k*5)
      if(t===4)bar(trim,u+2,k*5,u+3,k*4)
      stone(u,k*3)
    }
  }else if(type==='staff'){
    const u=weapon==='wand'?10:13
    for(const k of [-1,1]){
      if(t>0)bar(m[4],u-2,k*2,u,k*3)
      if(t>=2)bar(trim,u,k*3,u+2,k*3)
      if(t>=3)point(u-1,k*3,u+1,k*5,u+2,k*3)
      if(t===4)stone(u+1,k*5)
    }
    bar(gem,u-1,0,u+1,0)
    box('C',...xy(u,-1))
  }else if(type==='axe'||type==='pick'){
    if(t>0)bar(trim,8,-1,9,1)
    if(t>=2)bar(m[3],9,-2,11,-3)
    if(t>=3)point(7,-1,8,-4,10,-2)
    if(t===4)bar(m[5],7,-4,10,-4)
    stone(10,0)
  }
  if(m===metal[13]){
    const staff=type==='staff',u=staff?13:weapon==='gun'?6:9,v=staff?0:-2
    for(const d of [-1,1]){
      bar(m[1],u-4,v+d,u,v+d*4)
      bar(m[3],u,v+d*4,u+3,v+d*3)
      bar(m[5],u+3,v+d*3,u+4,v+d*2)
    }
    box(m[4],...xy(u-1,v-1),3,3)
    bar(m[0],u,v-1,u,v+1)
    box(m[5],...xy(u+(f%4),v-2))
  }else if(m===metal[12]){
    const u=type==='bow'?3:type==='gun'?5:8
    for(let j=0;j<3;j++){
      const [x,y]=xy(u+j*2,0)
      const size=2+(f+2*j)%4
      box('#fa4a37',x,y-size,2,size)
      box('#ffb042',x,y-size+1,1,size-1)
    }
  }
}
