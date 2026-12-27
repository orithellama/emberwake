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
    if(kick<.32&&q>1)glow(x+dx*reach,y+dy*reach,17-kick*30,rail?'#81ffffb8':'#ffab4abb')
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
    // A single sweep per attack, regardless of the number of enemies hit.
    const aim=Math.atan2(dy,dx),n=22+q*12
    const span=saber?3.8:tau
    for(let i=0;i<n;i++){
      const k=i/n,angle=aim+span*(.5-p+.24*k)
      const r=(saber?37:28)+5*sin(p*PI)-k*6
      const u=x+cos(angle)*r,v=y+sin(angle)*r*.76
      pixel(u,v,k<.6?3:2,k<.6?3:2,k<.28?light:saber?'#75ffec':'#ffc05a')
    }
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

// Project a point of contact into short, tapering splinters. The element
// comes from the fired shot, never from a later weapon selection.
export function impactFX(pixel,o,x,y,p,q){
  const {element,special}=o,tint=o.color||'#ffce73'
  const ice=element==='ice'||element==='frost',fire=['fire','hell','firewave'].includes(element)
  const stone=element==='earth',holy=element==='heaven',dark=element==='death'
  const radius=(special?25:ice?16:13)*Math.sqrt(p)
  const n=(special?7:4)+q*2
  for(let i=0;i<n;i++){
    const angle=i*tau/n+(dark?p*2:0),dx=cos(angle),dy=sin(angle)
    const r=radius*(.75+.15*(i%3)),u=x+dx*r,v=y+dy*r
    if(holy||dark)cross(pixel,u,v-8*p,1,tint)
    else if(stone||fire){
      const lift=stone?28*p*(1-p):p*14
      pixel(u,v-lift,3,3,stone?'#8f624e':tint)
      pixel(u,v-lift,2,1,i%2?light:stone?tint:'#ffb242')
    }else{
      for(let j=0;j<(ice?6:3);j++)pixel(u-j*dx,v-j*dy,2,2,j? tint:light)
    }
  }
  if(p<.4)cross(pixel,x,y,round((.4-p)*15),light)
}

export function bladeFX(pixel,o,x,y,sx,sy,p,q){
  const dagger=o.blade==='dagger',saber=o.blade==='saber'
  const tint=dagger?'#ff87af':saber?'#69faed':'#ffcb60'
  if(dagger){
    for(let side=-1;side<=(o.special?1:-1);side+=2){
      for(let j=0;j<22;j++){
        const k=.24+p*.54+j*.028,offset=(1-2*k)*side*(o.special?9:4)
        pixel(sx+(x-sx)*k,sy+(y-sy)*k+offset,2,2,j<9?tint:light)
      }
    }
  }else if(!o.special){
    const aim=Math.atan2(y-sy,x-sx),n=16+6*q
    const reach=Math.min(saber?44:34,Math.max(18,Math.hypot(y-sy,x-sx)))
    for(let j=0;j<n;j++){
      const k=j/n,angle=aim+(p-.5)*1.4+(k-.5)*(saber?2:1.5)
      const r=reach-4*k+4*p
      pixel(sx+cos(angle)*r,sy+sin(angle)*r,2,2,k<.5?tint:light)
    }
  }
  const r=p*(o.special?22:15)
  for(let i=0;i<4+2*q;i++){
    const u=x+cos(i*2.4)*r,v=y+sin(i*2.4)*r
    pixel(u,v,2,2,i%2?light:tint)
  }
}
