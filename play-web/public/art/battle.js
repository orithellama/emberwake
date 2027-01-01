import {castSeal,spellImpact} from './spellcraft.js'

// Transient effects use the simulation clock, including during slow frames.
// Keep silhouettes and timing cues at low detail, scale secondary particles.
const {sin,cos,PI,round}=Math
const tau=PI*2
const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)')
const light='#fffbdc'
const cross=(pixel,x,y,r,c)=>{
  pixel(x-r,y,2*r+1,1,c);pixel(x,y-r,1,2*r+1,c);pixel(x,y,1,1,light)
}
function halo(pixel,x,y,w,h,tint,phase,n){
  for(let i=0;i<n;i++){
    const a=tau*i/n+phase
    pixel(x+w*cos(a)-1,y+h*sin(a),2,1,i%5?tint:light)
  }
}

function travel(pixel,glow,item,game,q){
  const {s,motion:m}=game,{footX:x,footY:y,travel:p}=item
  const ax=x+m.x-s.x,ay=y+m.y-s.y
  if(m.id==='teleport'){
    // Paired gates contract behind the traveller and open at the destination.
    // A few motes mark the instantaneous path without moving the hitbox.
    const span=sin(PI*p)
    for(const end of [0,1]){
      const h=end?span:1-p,u=end?x:ax,v=(end?y:ay)-13
      if(q>1)glow(u,v,24*h+1,'#956aff92')
      halo(pixel,u,v,12*h,18*h,end?'#99ffff':'#d19cff',p,14+6*q)
    }
    for(let i=0;i<5*q;i++){
      const t=(i*.62+p*1.8)%1
      const u=ax+(x-ax)*t,v=ay+(y-ay)*t-12+sin(i*8+t*4)*5
      if(i%3)pixel(u,v,2,2,i%2?'#c581ff':'#85fff5')
      else cross(pixel,u,v,round(2*span),'#e1deff')
    }
  }else if(m.id==='jump'){
    // Two separate dust pulses at take-off and landing. The contact shadow
    // stays on the deck while the courier tucks both feet above it.
    const landing=p>.75,k=landing?(p-.75)*4:p*3
    if(k>1)return
    const u=landing?x:ax,v=landing?y:ay
    const tint=game.ground==='water'?'#a4ffff':'#ffe0a1'
    for(let i=0;i<4+q*3;i++){
      const a=i*2.4,r=4+k*(6+i)
      pixel(u+cos(a)*r,v+sin(a)*r*.35-14*k*(1-k),2,1+i%2,tint)
    }
  }else if(m.id==='roll'){
    for(let i=0;i<3+q;i++){
      const shift=(p*23+i*7)%12+8,side=i%2?7:-7
      for(let j=0;j<5;j++){
        const d=shift+j
        pixel(x-d*m.dx+side*m.dy,item.y-12-d*m.dy-side*m.dx,1,1,i%2?'#fbbd62':light)
      }
    }
  }
}

export function courierFX(pixel,glow,item,game,colors,detail){
  if(!item)return
  const q=reduced?.matches?1:detail
  if(item.travel!==undefined)return travel(pixel,glow,item,game,q)
  const {swing:a,time}=game
  if(!a||time<a.start||time>=a.start+a.ttl)return
  const {tool,weapon,dx,dy,special}=a,p=(time-a.start)/a.ttl
  const x=item.x,y=item.y-11
  if(tool==='staff'){
    const tint=colors[a.element]||'#a3fffa',r=(special?21:14)*(1-p*.58)
    if(q>1)glow(x,y,r*1.8,tint+'48')
    halo(pixel,x,item.footY-2,r,r*.34,tint,p*2,10+q*5)
    if(a.art?.school)castSeal(pixel,a,x,y,p,tint)
    for(let i=0;i<(special?6:3)+q;i++){
      const angle=i*2.4+p*4,k=(p+i*.21)%1
      const u=x+cos(angle)*r,v=y+10-k*(special?38:24)
      if(Math.abs(u-x)<8&&v>y-14&&v<y)continue
      cross(pixel,u,v,k<.62?1:0,tint)
    }
  }else if(tool==='gun'){
    const rail=weapon==='rifle'
    const kick=(special&&weapon==='gun'&&p<.75?p*4%1:p)
    const reach=rail?24:weapon==='scattergun'?20:17
    const muzzle=rail?'#81ffff':'#ffc169'
    if(kick<.32){
      const age=kick/.32
      if(q>1)glow(x+dx*reach,y+dy*reach,21-age*12,muzzle+'a8')
      // A pressure cone and incandescent powder, opening away from the gun.
      const length=round((rail?19:weapon==='scattergun'?14:11)*(1-age))
      for(let j=0;j<length;j++){
        const width=round((1-j/length)*(weapon==='scattergun'?5:2))
        const d=reach+j
        for(let k=-width;k<=width;k++)pixel(x+dx*d-dy*k,y+dy*d+dx*k,2,2,k?muzzle:light)
      }
    }
    if(q>1&&!reduced?.matches&&kick<.76)for(let i=0;i<q*2;i++){
      const side=(i%2?1:-1)*(i+2)*kick,d=reach+kick*(22+6*i)
      pixel(x+dx*d-dy*side,y+dy*d+dx*side-kick*7,2,1,i%2?muzzle:light)
    }
    if(q>1){
      // A spent casing arcs away from the ejection port.
      const u=x-13*dx*kick-5*dy,v=y-9*kick+20*kick*kick
      pixel(u,v,2,2,rail?'#62ceff':'#efa64b');pixel(u,v,2,1,light)
    }
  }else if(tool==='bow'&&p<.45){
    const r=2+10*p
    for(const k of [-1,1]){
      const u=x+dx*(13+p*24)-dy*r*k,v=y+dy*(13+p*24)+dx*r*k
      cross(pixel,u,v,1,weapon==='crossbow'?'#ff987d':'#9afff5')
    }
  }else if(tool==='sword'&&special&&weapon!=='dagger'){
    const saber=weapon==='saber'
    // The special has one rotating edge, regardless of target count.
    const aim=Math.atan2(dy,dx),tint=saber?'#62fff0':'#ffba4d'
    const angle=aim+(saber?1.7:2.2)-p*(saber?4.7:tau)
    const r=(saber?38:28)+9*sin(p*PI)
    crescent(pixel,x,y,angle,1,r,2.25,tint,q,true)
    if(q>1)glow(x+cos(angle)*r,y+sin(angle)*r*.8,13,tint+'84')

  }
}

export function burnFX(pixel,glow,item,time,q){
  const {o,x,y}=item
  const size=o.boss?18:o.crawler?13:8
  const t=reduced?.matches?0:time*2.4
  const fade=Math.min(1,o.burn.remaining*3)
  if(q>1)glow(x,y-size,12+size*fade,'#ff622175')
  // Ember tongues build from the ground up on both flanks. Leave eyes,
  // hit numbers and attack cues legible even on the smallest creature.
  for(let i=0;i<3+q*2;i++){
    const p=(t+i*.61)%1,side=i%2===0?-1:1
    const u=x+side*(size*(.5+(i%3)*.24)+sin(p*4+i)*2)
    const v=y-2-p*(7+i%4)*fade
    const h=round((1-p)*fade*7)+1
    pixel(u-1,v-h,3,h,'#db2440')
    pixel(u+side,v-h-2,1,3,'#ff6847')
    pixel(u,v-h+1,2,h,'#ff911c')
    if(h>2)pixel(u,v-2,1,3,'#fff793')
    if(q>1)pixel(u+side*2,v-6-p*14,1,2,p>.6?'#ff583d':'#ffdd67')
  }
}

function slamWarning(pixel,x,y,r,p,q){
  // The bright outer boundary always marks the full damage radius.
  // A second ring contracts to the fixed target at the moment of impact.
  for(let j=-r;j<=r;j+=2){
    const half=Math.floor(Math.sqrt(r*r-j*j))
    if(half)pixel(x-half,y+j,half*2,2,p>.76?'#ee214451':'#eb20442e')
  }
  const n=44+12*q
  for(let i=0;i<n;i++){
    const a=i*tau/n,u=cos(a)*r,v=sin(a)*r
    pixel(x+u-2,y+v-2,4,4,'#401334')
    pixel(x+u-1,y+v-1,3,3,i/n<p?'#ffcf69':'#ff3658')
  }
  halo(pixel,x,y,r*(1-p),r*(1-p),'#ff9566',p,16+q*6)
  for(let i=0;i<4;i++){
    const d=r-8
    const u=round(cos(i*PI/2)),v=round(sin(i*PI/2))
    for(let k=-4;k<=4;k++){
      const length=d+Math.abs(k)
      pixel(x+length*u-v*k-1,y+length*v+u*k-1,2,2,light)
    }
  }
  cross(pixel,x,y,3,'#ff6949')
}

// Night charges damage a full lane around the dotted aim line. Mark
// both edges and the rounded ends, even at the lowest detail setting.
function chargeWarning(pixel,x,y,a,r,p){
  function marker(d,w){
    const u=x+d*a.x-w*a.y,v=y+d*a.y+w*a.x
    pixel(u-1,v-1,4,4,'#35142ec0')
    pixel(u,v,2,2,d<=a.length*p?'#ffdc80':'#ff546b')
  }
  for(const side of [-1,1]){
    for(let j=0;j<a.length;j+=5)marker(j,side*r)
    for(let j=0;j<=12;j++){
      const angle=j*PI/12
      marker((side<0?0:a.length)+side*r*sin(angle),r*cos(angle))
    }
  }
}

export function enemyFX(pixel,item,time,q){
  const {o,footX:x,footY:y}=item
  if(o.chilledUntil>time){
    for(let i=0;i<3;i++)cross(pixel,x+cos(i*2.4+time)*10,y-4-(i*8+time*10)%18,1,'#86eaff')
  }
  if(o.stunned>0||!o.aim)return
  const a=o.aim,tint=o.kind==='wraith'?'#de8aff':a.second?'#ff4c91':'#ff7254'
  if(o.state==='rush'){
    if(a.radius){
      const remaining=Math.max(0,a.length-o.traveled)
      slamWarning(pixel,x+a.x*remaining,y+a.y*remaining,a.radius,.85,q)
    }
    for(let i=0;i<q*2;i++){
      const side=i%2?7:-7
      const r=8+(i*6+time*64)%12
      pixel(x-a.x*r+side*a.y,item.y-9-a.y*r-side*a.x,2,1,light)
    }
    return
  }
  if(o.state!=='windup')return
  // Never follow the player after the enemy has committed to an aim.
  const length=a.length
  const p=Math.min(1,Math.max(0,(time-o.windup)/(o.until-o.windup)))
  if(a.radius){
    if(a.flanks)for(const f of a.flanks)slamWarning(pixel,x+f.x,y+f.y,f.radius,p,q)
    return slamWarning(pixel,x+a.x*length,y+a.y*length,a.radius,p,q)
  }
  if(a.rays){
    for(const ray of a.rays){
      for(let j=7;j<length;j+=6){
        const u=x+ray.x*j,v=y+ray.y*j
        pixel(u-1,v-1,4,3,'#341532bc')
        pixel(u,v,2,1,j<length*p?light:tint)
      }
      cross(pixel,x+ray.x*length*p,y+ray.y*length*p,2,light)
    }
    return
  }
  if(o.nightborn&&o.native?.hitRadius)chargeWarning(pixel,x,y,a,o.native.hitRadius,p)
  for(let j=7;j<length;j+=5){
    const u=x+a.x*j,v=y+a.y*j
    pixel(u-1,v-1,4,3,'#421d47bc')
    pixel(u,v,2,1,j<length*p?light:tint)
  }
  const u=x+a.x*length,v=y+a.y*length
  halo(pixel,u,v,13-6*p,6-3*p,tint,0,16)
  for(const k of [-1,1])for(let i=0;i<6;i++){
    const d=length*p-i
    pixel(x+d*a.x-k*i*a.y,y+d*a.y+k*i*a.x,2,2,p>.8?light:tint)
  }
}

// Short lines of hot metal turn into tumbling fragments. Farther from
// the contact point each spark cools and bends under its own weight.
function spray(pixel,x,y,aim,tint,p,q,power){
  const n=(power?7:4)+q*2
  const t=Math.sqrt(p)
  for(let i=0;i<n;i++){
    const a=aim+sin(i*7.8+5)*(power?2.4:1.7)
    const dx=cos(a),dy=sin(a),d=t*(9+i*1.8)*(power?1.28:1)
    const length=1+round((1-p)*(i%3+2))
    for(let j=0;j<length;j++){
      const k=d-j
      pixel(x+k*dx,y+k*dy+12*p*p-4*t,2,j?1:2,j||p>.5?tint:light)
    }
  }
  if(p<.42){
    const r=round((1-p/.42)*(power?9:6))
    cross(pixel,x,y,r,tint)
    if(r>1)cross(pixel,x,y,r-2,light)
  }
}

export function impactFX(pixel,o,x,y,p,q,cx,cy){
  if(o.art?.school)return spellImpact(pixel,o,x,y,p,q,cx,cy)
  const angle=Math.atan2(o.dy||0,o.dx??1)
  const rail=o.weapon==='rifle',bolt=o.weapon==='crossbow'
  const tint=rail?'#81edff':bolt?'#ff886a':o.color
  spray(pixel,x,y,angle,tint,p,reduced?.matches?1:q,rail||o.special)
  if(o.special||rail||bolt){
    const a=rail?angle+PI/2:angle
    const radius=(1-p)*(rail?23:13)
    for(let j=-radius;j<=radius;j++){
      const d=radius-Math.abs(j)
      pixel(x+j*cos(a),y+j*sin(a),d>6?2:1,d>6?2:1,d<4?tint:light)
    }
  }
}

// Keep the hit number tied to the point of contact. Reserve space for the
// health bar and the attack tell, even if its owner is already recoiling.
export function damageLabels(effects,list,zone,ox,oy){
  const labels=[]
  if(!effects.some(o=>o.text&&o.damage))return labels
  const bars=[]
  for(const {o,x,y,image,offscreen} of list){
    if(o.hp&&!offscreen&&(o.hp<o.max||o.state==='windup'||o.warning)){
      const top=y-image.height
      bars.push({x,bottom:top+5,top:top-(o.state==='windup'||o.native?31:15)})
    }
  }
  bars.sort((a,b)=>b.bottom-a.bottom)
  for(let i=effects.length-1;i>=0;i--){
    const o=effects[i]
    if(!o.text||!o.damage||o.life<=0)continue
    const item=o.victim==null?null:list.find(a=>a.cell===zone&&a.o.id===o.victim)
    const f=Math.max(0,1-o.life/o.ttl),travel=Math.sqrt(f)
    const height=item?.image.height??(o.large?62:30)
    const clearance=o.large?Math.max(94,height+30):height+(item?.o.native||item?.o.guardPost?32:24)
    const x=ox+o.x+o.side*(4+travel*14)
    let y=oy+o.y+22-clearance-travel*25+f*f*6
    // Walk upwards past nearby warnings and newer hit numbers.
    for(const b of bars)if(Math.abs(b.x-x)<30&&y<=b.bottom&&y>b.top)y=b.top
    const next=bars.findIndex(b=>b.bottom<y+13)
    bars.splice(next<0?bars.length:next,0,{x,bottom:y+13,top:y-13})
    labels.push({x,y,text:o.text,color:o.color,alpha:Math.min(1,o.life*6),size:14+round(3*Math.max(0,1-f*4))})
  }
  return labels
}

// Build a tapered blade from overlapping radial segments. Each of the
// three bands has its own length and the bright cutting edge leads.
function crescent(pixel,x,y,angle,turn,r,span,tint,q,special=false){
  const steps=Math.ceil(r*span),height=special?.8:1
  for(let i=0;i<=steps;i++){
    const k=i/steps,a=angle+turn*span*k
    const dx=cos(a),dy=sin(a)*height
    const edge=r-(special?9:5)*k*k
    const width=round((special?7:5)*sin(PI*Math.pow(k,.72)))
    const u=x+edge*dx,v=y+edge*dy
    if(width){
      pixel(u-width*dx,v-width*dy,2,2,tint+'79')
      for(let j=1;j<width;j+=2)pixel(u-j*dx,v-j*dy,2,2,tint)
    }
    pixel(u,v,k<.62?2:1,k<.62?2:1,k<.65?light:tint)
    if(q>1&&i%3===0&&k>.1&&k<.76)pixel(u+dx*3,v+dy*3,2,1,tint)
    if(q===3&&i%5===0&&width>2)pixel(u-dx*(width+3),v-dy*(width+3),1,1,light)
  }
}

export function bladeFX(pixel,o,x,y,sx,sy,p,q){
  const dagger=o.blade==='dagger',saber=o.blade==='saber'
  const tint=o.nightfire?'#ff603c':dagger?'#ff82b2':saber?'#5fffe9':'#ffc04b'
  const aim=Math.atan2(y-sy,x-sx),dx=cos(aim),dy=sin(aim)
  const reverse=(o.combo===1?-1:1)*(dx<-.01?-1:1)
  const contact=o.hitTime?o.hitTime/o.ttl:.3
  const reach=Math.min(saber?51:dagger?28:39,Math.max(17,Math.hypot(y-sy,x-sx)))
  if(reduced?.matches)q=1
  if(dagger||o.combo===2&&!o.special){
    // Knives stab along the aim, even when striking straight up or down.
    for(let side=-1;side<=(o.special?1:-1);side+=2){
      const head=reach+Math.min(10,(p-contact)*36)
      const length=Math.max(2,round((.9-p)*reach))
      for(let j=0;j<length;j++){
        const d=head-j,k=j/length,offset=side*(reach-d)*(o.special?.58:.1)
        const u=sx+dx*d-dy*offset,v=sy+dy*d+dx*offset
        const w=1+round(sin(k*PI)*2)
        pixel(u-1,v-1,w,w,tint)
        if(k<.8)pixel(u,v,2,1,light)
      }
    }
  }else if(!o.special){
    const turn=(p-contact)*3.2
    crescent(pixel,sx,sy,aim+reverse*turn,-reverse,reach+2,saber?2.2:1.83,tint,q)
  }
  if(o.contact!==false&&p>=contact*.56){
    spray(pixel,x,y,aim,tint,(p-contact*.56)/(1-contact*.56),q,o.special||saber)
  }
}

// The two bright tips close as the perfect parry window expires. Keep
// the outer line until the guard really ends, including at low detail.
export function guardFX(pixel,game,x,y){
  const aim=Math.atan2(game.face[1],game.face[0]),perfect=game.parryUntil>game.time
  const tint=perfect?'#ffdd68':'#7deaff'
  const left=reduced?.matches?1:Math.min(1,(game.guardUntil-game.time)/.9)
  for(let i=-32;i<=32;i++){
    const a=aim+i*.044,dx=cos(a),dy=sin(a)
    pixel(x+dx*16-1,y+dy*16-1,3,3,'#1b244caa')
    pixel(x+dx*14-1,y+dy*14-1,3,3,tint+'77')
    pixel(x+dx*17,y+dy*17,2,2,Math.abs(i)<=32*left?tint:'#65a3cf')
  }
  if(perfect){
    const p=reduced?.matches?1:Math.max(0,(game.parryUntil-game.time)/.24)
    for(const side of [-1,1]){
      const a=aim+side*p*1.4
      cross(pixel,x+cos(a)*18,y+sin(a)*18,2,light)
    }
  }
}

export function deflectFX(pixel,glow,o,x,y,p,q){
  const aim=Math.atan2(o.dy,o.dx),tint=o.perfect?'#ffcf54':'#79deff'
  const r=17+Math.sqrt(p)*(o.perfect?12:6)
  const px=x+o.dx*16,py=y+o.dy*16
  if(q>1&&!reduced?.matches)glow(px,py,r,tint+'8a')
  for(let i=-28;i<=28;i++){
    const a=aim+i*.045,dx=cos(a),dy=sin(a)
    pixel(x+dx*r,y+dy*r,2,2,tint)
    if(i%7)pixel(x+dx*(r-2),y+dy*(r-2),2,1,light)
  }
  spray(pixel,px,py,aim,tint,p,q,o.perfect)
  if(o.perfect){
    const d=round(3+p*15)
    for(let j=0;j<4;j++)cross(pixel,px+cos(j*PI/2)*d,py+sin(j*PI/2)*d,round(3-3*p),light)
  }
}

export function shockFX(pixel,o,x,y,p,q){
  const r=o.nova*Math.sqrt(p)
  const n=round((o.slam?52:32)+q*12)
  for(let i=0;i<n;i++){
    const a=i/n*tau+p*.23,dx=cos(a),dy=sin(a)
    const u=x+dx*r,v=y+dy*r
    pixel(u,v,3,2,i%3?o.color:light)
    if(o.slam){
      pixel(u-dx*3,v-dy*3,3,2,o.color+'98')
      if(i%5===0){
        const lift=4*p*(1-p)*(8+i%13)
        pixel(u-1,v-lift,3,3,'#642e44')
        pixel(u,v-lift,2,1,light)
      }
    }else if(o.release&&i%4===0){
      for(let j=1;j<6;j++)pixel(u-dx*j,v-dy*j,2,1,o.color+'8e')
    }
  }
}
