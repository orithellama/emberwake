// Read only live attack records. No clocks or particle pools to reset on a
// room change, a pause or a save. Everything is anchored in world pixels.
const {sin,cos,round,PI,min,max,sqrt}=Math
const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)')
const tau=PI*2,ivory='#fffbd2'
const still=Object.freeze([0,0])

// Round the screen anchor and world position separately so fractional steps
// cannot wobble the courier by a pixel on odd-sized viewports.
export function cameraOrigin(game,w,h,hold=false){
  const {s,zone}=game
  if(zone.shop)return [round(w/2),round(h*.53)]
  if(zone.cabin)return [round(w/2-s.x*max(0,1-w/575)),round(h/2-s.y*max(0,1-h/425))]
  const focus=game.buildCamera||s
  const [dx,dy]=hold?still:recoil(game)
  return [round(w/2)-round(focus.x)+dx,round(h*.53)-round(focus.y)+dy]
}

export function recoil(game){
  if(reduced?.matches||game.buildCamera)return still
  let force=0,dx=0,dy=0
  for(const f of game.fx){
    if(!f.perfect&&!f.slam&&!f.incoming&&!(f.special&&f.weapon)&&!(f.contact&&f.blade==='saber'))continue
    const elapsed=f.ttl-f.life-(f.hitTime||0)
    if(elapsed<0||elapsed>.17)continue
    const d=Math.hypot(game.s.x-f.x,game.s.y-f.y)
    if(f.slam&&d>f.nova+36)continue
    // A single damped impulse, even when a volley lands on twelve targets.
    const power=f.perfect?3:f.incoming?2.5:f.slam?2:1.3
    const impulse=power*sin(elapsed*51)*(1-elapsed/.17)
    if(Math.abs(impulse)<=Math.abs(force))continue
    force=impulse
    dx=f.slam?0:f.dx??(f.x-game.s.x)/(d||1)
    dy=f.slam?1:f.dy??(f.y-game.s.y)/(d||1)
  }
  return force?[round(force*dx),round(force*dy)]:still
}

// A rotating broken dial, set into the ground beneath the caster. Unlike a
// screen-space halo, the back half passes behind boots and foreground props.
function seal(g,x,y,p,art,special,color,q){
  const rank=art.rank||1,k=reduced?.matches?0:p
  const r=(special?25:15)+rank+sin(k*PI)*3
  const n=72+12*q
  const rays=art.school==='ice'||art.school==='water'?6:art.school==='earth'?4:5
  g.globalAlpha=min(1,(1-p)*3)*(reduced?.matches?.57:.92)
  g.fillStyle='#21163888'
  for(let j=-Math.floor(r*.4);j<=r*.4;j++){
    const w=round(sqrt(max(0,r*r-j*j*6.25)))
    g.fillRect(x-w,y+j,2*w,1)
  }
  for(let i=0;i<n;i++){
    const a=tau*i/n+k*1.1,dx=cos(a),dy=sin(a)*.4
    g.fillStyle=i%6?color:ivory
    g.fillRect(x+round(dx*r),y+round(dy*r),2,1)
    if(i%12>=9)continue
    g.fillRect(x+round(dx*(r-4)),y+round(dy*(r-4)),1,1)
  }
  for(let i=0;i<rays;i++){
    const a=tau*i/rays-k*1.8,u=x+round(cos(a)*r),v=y+round(sin(a)*r*.4)
    g.fillStyle='#312044';g.fillRect(u-2,v-2,5,5)
    g.fillStyle=color;g.fillRect(u-3,v,7,1);g.fillRect(u-1,v-1,3,3);g.fillRect(u,v-3,1,7)
    g.fillStyle=ivory;g.fillRect(u,v-1,1,3)
  }
}

function fracture(g,x,y,r,p,tint){
  // Branches grow out from the hit, then cool from the centre outwards.
  const size=r*min(1,p*4)
  g.globalAlpha=.9*(1-p*p)
  for(let i=0;i<7;i++){
    const a=i*2.4,xs=cos(a),ys=sin(a)*.67
    let u=x,v=y
    for(let j=2;j<size;j+=2){
      const drift=sin(j*.76+i)*2
      u=round(x+xs*j-ys*drift);v=round(y+ys*j+xs*drift)
      g.fillStyle='#301933c0';g.fillRect(u-1,v,3,2)
      if(j<r*p*.87)continue
      g.fillStyle=j>size-5?ivory:tint;g.fillRect(u,v,2,1)
    }
  }
}

export function battleGround(g,game,item,ox,oy,colors,q){
  const a=game.swing
  g.save()
  if(item&&item.travel===undefined&&a?.art?.school&&game.time>=a.start&&game.time<a.start+a.ttl){
    seal(g,item.footX,item.footY,(game.time-a.start)/a.ttl,a.art,a.special,colors[a.element]||'#b795ff',q)
  }
  if(q>1&&!reduced?.matches)for(const f of game.fx){
    if(f.life<=0)continue
    const x=round(ox+f.x),y=round(oy+f.y),p=1-f.life/f.ttl
    if(f.slam)fracture(g,x,y,f.nova,p,f.color)
    else if(f.weapon&&['earth','ice','hell','lightning'].includes(f.art?.school)){
      fracture(g,x,y+8,11+f.art.rank*1.7,p,f.color)
    }else if(f.shot){
      // A cast shadow grounds the projectile and keeps its path legible
      // over snow and water, where a pale trail alone almost disappears.
      g.fillStyle='#20173569'
      g.globalAlpha=.75
      for(let j=0;j<9;j+=2)g.fillRect(round(x-f.dx*j)-1,round(y-f.dy*j),3,j<4?2:1)
    }
  }
  g.restore()
}

export function battleLight(g,game,ox,oy,glow,q){
  if(q===1||reduced?.matches)return
  let n=0
  g.save()
  for(const f of game.fx){
    if(n>=8)break
    const p=1-f.life/f.ttl
    if(p<0||p>=1)continue
    let tint=f.color,r,power
    if(f.weapon){
      r=(f.special?55:34)+(f.art?.rank||0)*3;power=1-p
    }else if(f.shot?.tool==='staff'||f.bolt){
      tint=f.shot?.color||tint||'#c686ff';r=26;power=.58
    }else if(f.slam){
      r=f.nova+20;power=(1-p)*.7
    }else if(f.deflect||f.contact){
      tint=f.perfect?'#ffde64':f.deflect?'#66eeff':f.color
      r=f.perfect?41:26;power=1-p
    }else continue
    const x=round(ox+f.x),y=round(oy+f.y)-(f.shot||f.contact?10:0)
    if(x< -r||x>g.canvas.width+r||y< -r||y>g.canvas.height+r)continue
    // First part the darkness locally, then tint the lit patch. Both
    // layers expire with the effect. Neither touches the day/night clock.
    g.globalCompositeOperation='destination-out'
    g.globalAlpha=power*.81
    glow(x,y,r,'#ffffff')
    g.globalCompositeOperation='source-over'
    g.globalAlpha=power*.38
    glow(x,y,r,tint)
    n++
  }
  g.restore()
}
