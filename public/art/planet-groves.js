import {synthTree} from './neon.js'

// Keep the harvest silhouettes readable at a distance. Glowing gills mark
// mushrooms, berries mark bushes, and flowers keep a single open blossom.
export function groundcover(g,w,h,kind,style,rand,frame){
  const {ink,shade,wall,trim,glass,glow,tree}=style
  const {box:b,poly:p,line:l,oval:a}=g
  const m=w>>1,y=h-3,wind=[0,1,0,-1][frame]
  const reef=tree==='coral'||tree==='abyss'
  const hard=['metal','copper','ivory','opal','mirror','frost','salt','synth'].includes(tree)
  const dark=['hollow','ghost','lantern'].includes(tree)
  a(ink,m,y,m-2,1)
  if(kind==='flower'){
    const x=m+wind
    l(wall,m,y,x,5)
    for(const d of [-1,1]){
      p(shade,m,y,m+5*d,y-5,m+4*d,y-1)
      l(wall,m,y,m+5*d,y-5)
      if(hard)p(trim,x,6,x+d*4,3,x+d*3,7)
      else a(glass,x+d*3,5,2,2)
    }
    if(reef)for(const dx of [-2,0,2])b(trim,x+dx,2,1,4)
    else a(glass,x,4,2,3)
    a(trim,x,5,2,2);b(glow,x-1,4,2,2)
  }else if(kind==='bush'){
    for(let i=-3;i<=3;i++){
      const x=m+i*3+wind,top=3+Math.abs(i)*2+rand(3)
      if(hard){
        p(ink,m,y,x-3,top+4,x,top,x+3,top+4,x,y)
        p(wall,m,y-1,x-2,top+4,x,top+1,x+2,top+4,x,y-1)
        l(trim,x-2,top+5,x,top+1,x+2,top+4)
      }else if(reef||dark){
        l(shade,m,y,x,top+5,x,top)
        l(wall,m+1,y,x+1,top+6,x+1,top)
        a(wall,x,top+2,3,4);a(glass,x,top+1,2,3);b(trim,x-1,top,2)
      }else{
        a(shade,x,top+4,4,4);a(wall,x,top+3,4,3)
        b(trim,x-1,top,3)
      }
      if(i%2===0){
        const v=y-3-rand(2)
        a(ink,x,v,3,3);a(glass,x,v,2,2);b(trim,x-1,v-1,2)
        if((frame+i)%4===0)b(glow,x-1,v-2)
      }
    }
  }else{
    for(const d of reef?[-1,1,0]:[0]){
      const x=m+6*d+wind,top=d?9:2,r=d?3:7
      b(ink,x-3,top+5,6,y-top-4)
      b(wall,x-2,top+5,4,y-top-5);b(trim,x-2,top+5,1,y-top-6)
      if(hard)p(ink,x-r,top+8,x-r,top+5,x,top-1,x+r,top+5,x+r,top+8)
      else a(ink,x,top+5,r,5)
      if(hard)p(glass,x-r+1,top+7,x-r+1,top+5,x,top,x+r-1,top+5,x+r-1,top+7)
      else a(glass,x,top+5,r-1,4)
      a(shade,x,top+8,r,2);a(trim,x,top+8,r-1,1)
      b(glow,x-1,top+2,2)
      if(!d){
        for(let i=-1;i<=1;i++)b(frame===i+1?glow:trim,x+i*4,top+4,2,2)
        if(dark)b(glow,x-3+frame*2,top+8,2)
      }
    }
  }
}

// The caller supplies the seeded tree painter, shared trunk and wind anchor.
// Branching fans, pendant lanterns and erupting crystal growths have separate
// silhouettes even when the survey uses the same terrain palette.
export function grove(g,w,h,style,rand,trunk){
  if(style.tree==='synth')return synthTree(g,w,h,style,rand)
  const {box:b,oval:a,poly:p,line:l}=g
  const {ink,shade,wall,glass,trim,glow,tree}=style
  const {round,floor,sin,cos,PI}=Math
  const m=w>>1,r=m-4,y=floor(h*.42),sides=[-1,1]
  trunk(shade,wall)
  function bead(x,y,r,c){
    a(ink,x,y,r+1,r+1);a(c,x,y,r,r)
    b(trim,x-1,y-1,2);b(glow,x-1,y-2)
  }
  function branch(x,y,u,v,d){
    for(const [offset,c] of [[2,ink],[1,shade],[0,wall],[-1,trim]]){
      l(c,x+offset,y,x+d*4+offset,y-7,u+offset,v+6,u+offset,v)
    }
  }
  if(['ghost','hollow','coral','abyss'].includes(tree)){
    const reef=tree==='coral'||tree==='abyss'
    for(const i of [-2,2,-1,1,0]){
      const d=i<0?-1:1,x=m+i*floor(r*.4),top=7+Math.abs(i)*5+rand(7)
      const foot=h-17-rand(6)
      branch(m,foot,x,top,d)
      for(const side of sides){
        const tip=x+side*floor(r*.21),v=top+rand(8)
        branch(x,top+15,tip,v,side)
        if(reef){
          for(let j=-1;j<=1;j++){
            const a=tip+2*j,b=v+rand(4)
            l(glass,tip,v+4,a,b)
            bead(a,b,1,glass)
          }
          if(tree==='abyss')bead(tip,v+9,2,glow)
        }else{
          const u=tip+side*rand(5),v1=v+9+rand(16)
          l(shade,tip,v,u,v+6,u,v1)
          if(tree==='ghost')for(let j=v+2;j<v1;j+=2)b(j%3?wall:glass,u,j,2)
          else p(ink,tip,v,tip+side*3,v-5,tip+side*3,v+2,tip,v+7)
          bead(u,v1,2,glass)
        }
      }
      if(reef)bead(x,top,3,glass)
      else l(glass,x+1,top+5,x+1,top,x+d*3,top-5)
    }
    if(tree==='hollow'){
      a(ink,m,y+6,6,10);a(glass,m,y+6,5,9);a(ink,m,y+7,4,8)
      b(glow,m-3,y+6,2);b(glow,m+1,y+6,2)
    }
  }else if(['opal','mirror','ivory','salt','frost'].includes(tree)){
    const icy=tree==='frost',flat=tree==='salt',fan=tree==='mirror'
    for(let i=-3;i<=3;i++){
      const d=Math.abs(i),x=m+round(i*(r-3)/3),top=5+d*d*2+rand(6)
      const bottom=fan?h-18:y+16,u=m+3*i,z=flat?4:fan?6:5
      p(ink,x,top,x+z,top+9,u+3,bottom,u-3,bottom,x-z,top+9)
      p(wall,x,top+1,x+z-1,top+9,u+1,bottom-2,u-2,bottom-2,x-z+1,top+9)
      p(glass,x,top+1,x+z-1,top+9,u+2,bottom-2)
      l(trim,u-2,bottom-3,x-z+1,top+9,x,top+1,x+z-1,top+9)
      l(glow,x-z+1,top+9,x,top+12,x+z-1,top+9)
      if(icy||tree==='ivory'){
        for(let j=top+6;j<bottom-4;j+=6){
          const dx=round(x+(u-x)*(j-top)/(bottom-top))
          p(icy?glow:trim,dx,j-5,dx+6,j+2,dx,j,dx-6,j+2)
        }
      }else if(flat){
        b(ink,x-4,top,9,9);b(glow,x-3,top+1,7,6);b(trim,x,top+2,4,5)
      }else if(fan)bead(x,top+6,3,glass)
      else b(glow,x-1,top+5,2,2)
    }
  }else if(tree==='metal'||tree==='copper'){
    for(const d of sides){
      const x=m+d*(r-5)
      branch(m,h-17,x,21+rand(10),d)
      bead(x,y,5,glass)
      l(ink,x,y-4,x,11);l(trim,x-1,y-4,x-1,11)
      bead(x,10,2,trim)
    }
    const radius=floor(r*.68),cy=y-5
    for(let j=0;j<8;j++){
      const angle=j*PI/4,x=m+round(cos(angle)*radius),v=cy+round(sin(angle)*radius)
      if(tree==='metal'){
        b(ink,x-3,v-3,7,7);b(wall,x-2,v-2,5,5);b(trim,x-2,v-2,5)
      }else{
        p(ink,m,cy,x-3,v-4,x+3,v-1,x+4,v+4)
        l(trim,m,cy,x-2,v-3,x+3,v)
      }
    }
    const d=tree==='metal'?radius-1:radius-4
    a(ink,m,cy,d,d);a(trim,m,cy,d-1,d-1);a(shade,m,cy,d-2,d-2);a(ink,m,cy,d-4,d-4)
    for(const i of sides)l(wall,m-i*d,cy,m+i*d,cy,m,cy,m,cy+i*d)
    bead(m,cy,4,glass)
  }else if(tree==='bell'||tree==='lantern'){
    for(const d of sides)for(let j=1;j<=2;j++){
      const x=m+d*j*floor(r*.4),end=y+8+rand(10)
      branch(m,h-19,x,y-7,d)
      b(trim,x,y-6,1,end-y+6)
      a(ink,x,end,5,7);a(glass,x,end,4,6);a(trim,x,end,2,5);b(glow,x-1,end-4,2,8)
      b(ink,x-3,end+5,7);b(glow,x-2,end+4,5);b(trim,x,end+6,1,3)
    }
    for(let j=0;j<3;j++){
      const d=r-6*j,cy=y+4-j*8,rx=tree==='bell'?6:10
      for(let i=-d;i<=d;i++){
        const v=cy-round(rx*Math.sqrt(1-(i/d)**2)),len=cy-v+rand(3)
        b(ink,m+i,v,1,len+2);b(shade,m+i,v,1,len)
        b(wall,m+i,v,1,round(len*.72));b(i%4?glass:trim,m+i,v,1,1+rand(2))
      }
    }
  }else{
    const orchid=tree==='orchid'
    for(const d of sides)for(let j=0;j<4;j++){
      const radius=r-rand(5),base=y+5-j*4,rise=tree==='date'?10:j*2+4
      for(let i=0;i<radius;i++){
        const t=i/radius,x=m+i*d,v=base-round(sin(t*PI)*rise-(1-j*.5)*t*10)
        const len=round(7*sin(t*PI))+2
        b(ink,x,v,1,len+3);b(shade,x,v,1,len+1)
        b(wall,x,v,1,i%5?len:2)
        b(orchid?glow:trim,x,v,1,1+rand(2))
      }
    }
    for(let j=0;j<7;j++){
      const x=m+rand(r)-floor(r/2),v=y+rand(11)
      if(orchid){
        a(glass,x,v,5,2);a(glass,x,v,2,5)
        b(trim,x-1,v-1,3,3);b(glow,x-1,v-1)
      }else bead(x,v,tree==='date'?2:3,glass)
    }
  }
}
