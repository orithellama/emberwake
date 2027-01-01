import {spellTrail} from './spellcraft.js'

const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)')

// Keep a dark silhouette on snow and a white centre in shadow. The sparkling
// tail points back at the caster and never extends ahead of the hitbox.
export function hostileBolt(rect,glow,o,x,y,t,q){
  const {dx,dy}=o,tint=o.color||'#c68eff'
  const time=reduced?.matches?0:t*17
  const species=o.caster?.native
  const silk=species?.shape==='spider',ice=species?.element==='frost'
  const dart=ice||o.caster?.kind==='thornling'&&!silk
  glow(x,y,16,tint+'ab')
  for(let i=14;i>=0;i--){
    const u=x-dx*i,v=y-dy*i
    const d=dart?0:Math.sin(time-i*.49)*i*.23
    rect(u-dy*d-1,v+dx*d-1,3,3,i>9?tint+'87':tint)
    if(silk)rect(u+dy*d,v-dx*d,2,1,'#fffaf0')
    if(species?.element==='fire'&&i%2)rect(u-1,v-1-i*.41,2,2,i>7?'#ff5b35':'#ffde79')
    if(i%3===0&&q>1)rect(u+dy*d*2,v-dx*d*2,1,1,'#ffdfb6')
  }
  if(silk){
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3+time*.06
      for(let j=2;j<=6;j++)rect(x+j*Math.cos(a),y+j*Math.sin(a),2,1,'#fffaf0')
    }
  }else if(!dart)for(let i=-4;i<=4;i++){
    const r=4-Math.abs(i)
    rect(x-r-1,y+i,2*r+3,1,'#3b183b')
    rect(x-r,y+i,2*r+1,1,tint)
    if(r>1)rect(x-r+2,y+i,2*r-3,1,'#fffbea')
  }
  if(dart)for(let j=0;j<=5;j++){
    for(const side of [-1,1]){
      const spread=side*(ice?Math.min(j,6-j):j*.7)
      rect(x+dx*(3-j)-dy*spread,y+dy*(3-j)+dx*spread,2,2,ice?'#acffff':'#fff9c1')
    }
  }
}

// Draw at the simulation's actual impact point. Keep the trail short so
// the moving head of a shot stays readable on the phone-sized canvas.
export function projectile(rect,glow,f,x,y,t,q=2){
  const {tool,element,color,special,art}=f.shot
  const {dx,dy}=f,light='#fffadc'
  const dot=(u,v,n,c)=>rect(x+dx*u-dy*v-n/2,y+dy*u+dx*v-n/2,n,n,c)
  if(reduced?.matches){q=1;t=0}
  const pulse=t*28
  const travelled=Math.max(0,(f.ttl-f.life)*(f.shot.speed||0))
  // Keep the spell school's centre intact between two ember trails.
  if(f.shot.burn==='infernal'){
    for(let i=2;i<Math.min(travelled,q>1?24:10);i+=2){
      const spread=4+Math.sin(i*.35-pulse*.25)*1.5
      for(const d of [-1,1])dot(-i,d*spread,i<9?2:1,i<7?'#ffed9a':i<15?'#ff982d':'#f44339')
    }
  }
  if(tool==='gun'){
    const rail=art.id==='rifle'
    const tint=rail?'#b8faff':color
    if(q>1){
      const tail=Math.min(rail?57:28,travelled)
      for(let i=1;i<tail;i++)dot(-i,0,rail?3:1,i<tail*.54?tint+'94':tint+'4e')
    }
    glow(x,y,rail?16:10,tint+'ac')
    for(let i=rail?19:8;i>=0;i--)dot(-i,0,i<4?3:2,i<4?light:tint)
    if(art.id==='scattergun')for(const side of [-1,1]){
      const spread=Math.min(6,2+(f.ttl-f.life)*44)
      dot(-4,side*spread,2,light);dot(-6,side*spread,2,tint)
    }
    if(q>1&&rail)for(let i=4;i<20;i+=2){
      const arc=Math.sin(pulse+i*.5)*3
      dot(-i,arc,1,light);dot(-i,-arc,1,'#6bcbff')
    }
    if(special||rail)for(const side of [-1,1])dot(-10,side*2,2,tint)
    return
  }
  if(tool==='bow'){
    const bolt=art.id==='crossbow',long=art.id==='longbow'
    const length=bolt?10:long?17:13,tail=bolt?'#fd654b':long?'#93ffd1':color
    if(q>1){
      for(let i=length;i<Math.min(length+24,travelled);i++){
        const side=Math.sin(i*.23+pulse*.25)*(i-length)*.15
        dot(-i,side,1,tail+'cf')
        if(i%3===0)dot(-i,-side,1,light)
      }
    }
    for(let i=0;i<length;i++)dot(-i,0,3,'#362340')
    for(let i=0;i<length;i++)dot(-i,0,2,i<4?light:bolt?'#6e7090':'#905769')
    for(const side of [-1,1]){
      dot(-2,side,2,light)
      dot(1-length,side*2,2,tail)
      if(bolt){
        // Broad steel head and paired red vanes on a short metal quarrel.
        dot(-3,side*2,2,'#b3bcde');dot(-1,side,1,'#f8fbff')
        dot(3-length,side,2,'#ffac58')
      }
      if(long)dot(3-length,side,2,light)
      if(special)for(let j=0;j<q*2;j++)dot(-length-j*2,side*(1+j*.33),1,tail)
    }
    if(!bolt||special)glow(x,y,12,color+'ad')
    return
  }

  const rank=art?.rank||1
  glow(x,y,(special?21:15)+rank-1,color+'bc')
  const wave=element==='firewave'||element==='air'
  const flame=['hell','fire','firewave'].includes(element)
  const shard=element==='ice'||element==='frost'
  if(q>1&&art?.school!=='lightning'){
    const tail=Math.min(travelled,21+rank*2)
    for(let i=4;i<tail;i++){
      const k=(tail-i)/tail,drift=Math.sin(pulse*.4-i*.37)*i*.16
      dot(-i,drift,1+Math.round(k*4),color+(k>.4?'aa':'65'))
      if(i%3===0)dot(-i,-drift*1.6,1,flame?'#ffcd59':light)
    }
  }
  for(let i=q===1?9:12;i>0;i--){
    const drift=Math.sin(pulse+i*.85)*i*.27
    if(shard)dot(-i,0,i<7?3:2,i%2?light:color)
    else if(element==='earth')dot(-i,i%3-1,i<6?4:2,i%2?'#a56b51':color)
    else if(element==='spark')dot(-i*1.6,Math.round(drift),2,i%3?color:light)
    else if(element==='water'){
      dot(-i*1.2,drift,3,color);dot(-i*1.2,-drift,2,'#8aeaff')
    }
    else dot(-i,drift,i<6?4:2,flame&&i%3?'#ffc04e':color)
    if(wave)for(const side of [-1,1])dot(-i*i*.06,side*i,3,i%4?color:light)
  }
  // An orbit of satellites echoes the rank lights in the spell book.
  if(art?.school)for(let i=0;i<rank;i++){
    const a=pulse*.19+i*2*Math.PI/rank,r=6+rank*.7
    dot(-3+r*Math.cos(a),r*Math.sin(a),3,art.school==='arc'?'#d98dff':color)
    dot(-3+r*Math.cos(a),r*Math.sin(a),1,light)
  }
  if(art?.school)spellTrail(rect,f,x,y,t,q,dot)
  if(element==='heaven'||element==='death'||special){
    for(let i=0;i<6;i++)dot(6*Math.cos(pulse/3+i),6*Math.sin(pulse/3+i),2,i%2?color:light)
  }
  dot(0,0,special?8:6,color)
  dot(1,0,3,light)
  if(shard){
    // A bright spine and forked fins preserve the lance's heading at speed.
    for(let i=0;i<7;i++)dot(i,0,2,light)
    for(const side of [-1,1])for(let j=1;j<5;j++)dot(-j,j*side,2,color)
  }else if(element==='heaven'){
    rect(x-1,y-7,2,14,light);rect(x-5,y-2,10,2,light)
  }else if(element==='death'){
    for(const k of [-1,1])dot(1,k*2,2,'#40194e')
  }else if(flame&&q>1){
    for(let i=0;i<q+1;i++){
      const d=(pulse+i*3)%10
      dot(-d,Math.sin(i*12+pulse*.3)*5,2,element==='hell'?'#ff4569':'#ffc64e')
    }
  }
}
