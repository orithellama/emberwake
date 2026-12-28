// Pixel masks sit in a casting seal just past the tip of a wand or staff.
// Bright cores stay readable against the sky as well as cavern stone.
const sigils={
  arc:['...#...','...#...','..###..','###+###','..###..','...#...','...#...'],
  air:['..###..','.....#.','..####.','.......','######.','.....#.','...##..'],
  water:['...#...','..##...','..###..','.#####.','.#.###.','.##+##.','..###..'],
  earth:['...#...','..#.#..','..#.#..','#######','.#...#.','#.....#','#######'],
  lightning:['...###.','..###..','.###...','######.','...##..','..##...','..#....'],
  fire:['..#....','..##...','.###.#.','.#####.','###.###','###+###','.#####.'],
  ice:['...#...','.#.#.#.','..###..','###+###','..###..','.#.#.#.','...#...'],
  death:['..###..','.#####.','#######','#..#..#','#..#..#','.#####.','..#.#..'],
  hell:['#.....#','#..#..#','.#.#.#.','..###..','...#...','..#.#..','.#...#.'],
  heaven:['..###..','.#...#.','..###..','...#...','...#...','.#####.','...#...']
}
const {cos,sin,PI,round,sqrt,abs}=Math,tau=PI*2
const bright='#fffce4'
const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)')

function rune(pixel,school,x,y,color){
  const mask=sigils[school]
  for(let i=0;i<7;i++)for(let j=0;j<7;j++){
    const c=mask[i][j]
    if(c!=='.')pixel(x+j-3,y+i-3,1,1,c==='+'?bright:color)
  }
}

export function castSeal(pixel,a,x,y,p,tint){
  const {rank,school}=a.art
  const phase=reduced?.matches?0:p
  const d=22+sin(phase*PI)*3
  const u=x+a.dx*d,v=y+a.dy*d
  const r=7+rank*.4+(a.special?2:0)
  // Retract the seal before the end of the follow-through.
  if(p>.79)return
  for(let j=-6;j<=6;j++){
    const w=round(sqrt(39-j*j))
    pixel(u-w,v+j,2*w+1,1,'#261837d8')
  }
  rune(pixel,school,u,v,tint)
  for(let j=0;j<36;j++){
    const k=j*tau/36+phase*2
    if(j%9<7)pixel(u+r*cos(k),v+r*sin(k),2,1,j%9?tint:bright)
  }
  for(let j=0;j<rank;j++){
    const k=tau*j/rank-phase*3
    const px=u+(r+2)*cos(k),py=v+(r+2)*sin(k)
    pixel(px-1,py-1,3,3,tint)
    pixel(px,py,1,1,bright)
  }
}

// Join short jagged segments. Their endpoints track the original release
// point and the moving projectile, including on a chain's second hop.
function fork(pixel,x,y,u,v,phase,tint,weight){
  const d=Math.hypot(u-x,v-y)
  if(!d)return
  const n=Math.ceil(d/8),nx=(y-v)/d,ny=(u-x)/d
  let ax=x,ay=y
  for(let j=1;j<=n;j++){
    const step=j/n,jitter=j===n?0:sin(j*4.2+phase)*4
    const bx=x+(u-x)*step+nx*jitter,by=y+(v-y)*step+ny*jitter
    const span=Math.ceil(Math.max(abs(bx-ax),abs(by-ay)))
    for(let w=weight?3:1;w>=1;w-=2){
      const offset=(w-1)/2
      for(let i=1;i<=span;i++){
        const px=ax+(bx-ax)*i/span,py=ay+(by-ay)*i/span
        pixel(px-offset,py-offset,w,w,w===1?bright:tint)
      }
    }
    ax=bx;ay=by
  }
}

export function spellTrail(pixel,f,x,y,t,q,dot){
  const {art:{school,rank},special,color}=f.shot
  const wave=reduced?.matches?0:t*15
  const strong=special||rank>=4
  if(school==='lightning'&&Number.isFinite(f.ox)&&Number.isFinite(f.oy)){
    // Clear the casting seal. Bounces begin at the previous target.
    const gap=f.bounce?0:32
    const dx=f.x-f.ox,dy=f.y-f.oy,d=Math.hypot(dx,dy)
    if(d<=gap)return
    const ox=x-dx*(1-gap/d),oy=y-dy*(1-gap/d)
    fork(pixel,ox,oy,x,y,wave,'#9676ff',true)
    if(strong&&q>1)fork(pixel,(ox+x)*.5,(oy+y)*.5,x,y,-wave,color,false)
  }else if(school==='death'){
    rune(pixel,'death',x,y,color)
  }else if(school==='arc'||school==='water'){
    for(let j=1;j<=10+rank;j++){
      const bend=sin(j*.41+wave)*(2+j*.23)
      dot(-j*1.5,bend,2,school==='water'?'#76faff':'#c686ff')
      if(strong)dot(-j*1.5,-bend,1,bright)
    }
  }else if(school==='hell'||(school==='fire'&&strong)){
    // Curved, burning wings for the higher fire ranks.
    for(const side of [-1,1])for(let j=1;j<9+rank;j++){
      const k=j*.7+sin(j*.25+wave)*j*.23
      dot(-j,side*k,3,school==='hell'?'#a12368':'#ff5a27')
      dot(-j,side*(k+1),1,school==='hell'?color:'#ffeb71')
    }
  }
}

function crystal(pixel,x,y,h,slant,ice){
  const size=Math.max(1,round(h))
  for(let j=0;j<size;j++){
    const k=j/size,w=1+Math.floor((1-k)*4)
    const u=x+slant*k
    pixel(u-w,y-j,w*2,1,ice?'#426df2':'#6d4351')
    pixel(u,y-j,w,1,ice?'#85f5ff':'#ca9262')
    pixel(u+w-1,y-j,1,1,ice?bright:'#f4eb97')
  }
}

// Each feather unfolds from a moving joint. The last few frames separate
// the bright tips from the darker base, leaving a shower of sparks.
function wings(pixel,x,y,size,p,holy){
  const lift=sin(PI*sqrt(p)),spread=size*lift
  const rim=holy?'#ffd156':'#fa491d',inside=holy?bright:'#ffcc46'
  for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      const length=spread*(1.3-i*.14)
      const height=spread*(1.28-i*.32)
      for(let j=0;j<=length;j++){
        const k=j/(length||1)
        const u=x+side*(4+j),v=y-5-height*k+size*.23*sin(PI*k)-p*10
        pixel(u,v,2,3,rim)
        if(k<.75)pixel(u,v,2,1,inside)
      }
      if(p>.25)pixel(x+side*(6+length+6*p),y-height-p*22,2,2,inside)
    }
  }
}

export function spellImpact(pixel,o,x,y,p,q,cx,cy){
  const {art:{school,rank},color,special}=o
  if(reduced?.matches)q=1
  const power=rank+(special?3:0)
  const size=11+power*1.6,pulse=sin(sqrt(p)*PI)
  const r=size*sqrt(p),step=3+q+Math.floor(power/2)
  if(school==='arc'){
    // A star collapses through two counter-rotating rings.
    for(const turn of [-1,1]){
      const spin=turn*(.67+p*.69),c=cos(spin),s=sin(spin)
      const span=size*pulse
      for(let j=0;j<36;j++){
        const a=tau*j/36+turn*p*3,u=cos(a)*span,v=sin(a)*span*.42
        pixel(x+u*c-v*s,y+u*s+v*c,2,1,j%9?color:bright)
      }
    }
    const h=round(size*pulse*.64)
    pixel(x-1,y-h,3,2*h+1,bright);pixel(x-h,y,2*h+1,1,bright)
  }else if(school==='lightning'){
    const phase=reduced?.matches?0:p*9
    fork(pixel,x+5,y-10-size*1.25,x,y,phase,'#9877f2',true)
    if(power>=4)fork(pixel,x+2,y-size*.6,x-10,y-2,phase+4,color,false)
  }else if(school==='earth'||school==='ice'){
    const n=1+Math.floor(power/4)
    for(let j=-n;j<=n;j++){
      const h=pulse*size*(1.25-.24*abs(j))
      crystal(pixel,x+6*j,y+8,h,j*4,school==='ice')
    }
  }else if(school==='water'||school==='air'){
    const water=school==='water'
    if(water)for(let j=0;j<step;j++){
      const a=j*tau/step,d=r*(1+.17*cos(j*2.7))
      const u=x+cos(a)*d,v=y+5+sin(a)*d*.36-4*p*(1-p)*size*(.7+.41*sin(j*4))
      pixel(u-1,v,3,4,'#2788ec');pixel(u,v-1,2,3,'#79faff');pixel(u,v,1,1,bright)
      if(q>1)pixel(u,v-4,1,1,bright)
    }
    for(let layer=0;layer<(power>=4?3:2);layer++){
      const span=r*(1-layer*.19)
      for(let j=0;j<30;j++){
        const a=j*tau/30+layer+p*5
        if(!water&&j>20)continue
        pixel(x+cos(a)*span,y+7+sin(a)*span*.34-layer*(water?4:8)-p*(water?0:13),2,1,j<7?bright:color)
      }
    }
  }else if(school==='fire'||school==='hell'){
    if(school==='fire'&&rank===6&&q>1)wings(pixel,x,y,size,p,false)
    for(let j=0;j<step;j++){
      const x0=x+cos(j*2.4)*r*.85,y0=y+5+sin(j*2.4)*r*.36
      const h=round(size*(.6+.32*cos(j*4+p*8))*pulse)+1
      for(let k=0;k<h;k+=2){
        const w=round((1-k/h)*4)+1,v=x0+sin(k*.34+p*9+j)*2
        pixel(v-w/2,y0-k,w,2,school==='hell'?'#b61f68':'#f04322')
        pixel(v,y0-k,1,2,k<h*.62?bright:color)
      }
    }
  }else if(school==='death'){
    const v=y-4-p*size
    for(const side of [-1,1])for(let j=0;j<24;j++){
      const k=j/24,dx=(1-k)*cos(k*4-p*5)*size
      const u=x+side*dx,h=y+6+k*(v-y-6)
      pixel(u-1,h,3,2,'#331740')
      pixel(u+side,h,1,2,j<14?'#8943be':color)
    }
    pixel(x-4,v-4,9,8,'#31153fdc')
    rune(pixel,school,x,v,color)
  }else if(school==='heaven'){
    if(power>=4&&q>1)wings(pixel,x,y,size,p,true)
    for(let j=-1;j<=1;j++){
      const h=round(size*pulse*(j?1:1.8))+1
      pixel(x+j*6-1,y+4-h,3,h,'#ffb844')
      pixel(x+j*6,y+4-h,1,h,bright)
    }
  }
  // Only the hit that actually restored health sends wisps to the
  // player. If they moved since impact, the motes follow their feet.
  if(o.restored>0&&Number.isFinite(cx)&&Number.isFinite(cy)){
    for(let j=0;j<=q;j++){
      const f=Math.min(1,Math.max(0,(p-j*.08)*1.6))
      const u=x+(cx-x)*f,v=y+(cy-y-10)*f-sin(f*PI)*(8+4*j)
      pixel(u-2,v-1,5,3,color)
      pixel(u,v-2,1,5,bright)
      pixel(u-2,v,5,1,bright)
    }
  }
  // The silhouettes above are fixed per school. The outer halo shows
  // increasing rank and breaks into fewer particles on low detail.
  for(let j=0;j<step;j++){
    const a=j*tau/step+(school==='death'?p*3:0)
    const d=school==='death'?size-r:r
    const u=x+cos(a)*d,v=y+sin(a)*d
    if(school==='arc'||school==='heaven'){
      const k=school==='arc'?3:1
      pixel(u-k,v,1+2*k,1,color);pixel(u,v-k,1,1+2*k,color)
      pixel(u,v,1,1,bright)
    }else{
      const lift=school==='water'||school==='earth'?32*p*(1-p):0
      pixel(u,v-lift,2,3,color)
      pixel(u,v-lift,1,1,bright)
    }
  }
}
