import {skyline} from './neon.js'
import {surface} from './actors.js'

// Replace the skyline above the shop signs. Keep the artist's ground floor,
// opening hours, smoke, lamplight and entry point in their original sockets.
const eaves={house:39,market:23,tower:38,inn:41,forge:32,chapel:37,library:39,bakery:29,guild:41,bank:27,palace:50}
const chimneys={forge:[[-12,65],[23,70]],bakery:[[-24,71]],house:[[13,68]],inn:[[24,78]]}
const signs={
  inn:['.#####.','.YWWY##','.YOYI.#','.YOYI##','.YOYI..','.YYYY..'],
  bakery:['..YYY..','.YIAYY.','YAYYAYY','YIIIIIY','.OOOOO.'],
  forge:['....Y..','...YYY.','..WWYYY','..WW.Y.','.Y.....','Y......'],
  bank:['...Y...','Y..Y..Y','YYYWYYY','.YYYYY.','.OOOOO.'],
  guild:['YYYYYYY','YWIIIWY','YIWYWIY','YIIWIIY','YYYYYYY'],
  library:['III.III','YWYIYWY','YIYIYIY','YIYIYIY','YYYIYYY','...Y...'],
  chapel:['...I...','..IYI..','.IYWYI.','..IYI..','...Y...','...I...'],
  market:['..YYY..','.YIYIY.','.YIYIY.','YWWYWWY','YYYYYYY'],
  tower:['...I...','.WYYYW.','YIWFWIY','.WYYYW.','...I...']
}
const {round,floor,cos,sin,PI}=Math
const sides=[-1,1]

export function architecture(src,kind,style,frame){
  const {ink,shade,wall,trim,glass,glow,roof}=style
  const w=src.width,h=src.height,m=w>>1,y=eaves[kind]
  const palace=kind==='palace',r=palace?29:m-(kind==='tower'?8:4)
  const grid=surface(w,h),{box:b,line:l,oval:a,poly:p}=grid
  if(roof==='spiregrid')return skyline(grid,w,h,kind,signs[palace?'bank':kind],style,frame)
  const sway=[0,1,0,-1][frame]
  function jewel(x,y,color=glass){
    p(ink,x-3,y,x,y-4,x+3,y,x,y+4)
    p(color,x-2,y,x,y-3,x+2,y,x,y+3)
    b(glow,x-1,y-1,2)
  }
  function cap(x,y,width){
    b(ink,x-width,y,2*width+1,4)
    b(trim,x-width+1,y+1,2*width-1)
    b(wall,x-width+2,y+2,2*width-3)
    b(glow,x-width+2,y+1,2)
  }
  function pipe(x,y,ey){
    b(ink,x-3,y,7,ey-y);b(wall,x-2,y+1,4,ey-y-1)
    b(shade,x,y+1,2,ey-y-1);b(trim,x-2,y+1,1,ey-y-1)
    cap(x,y,4);b(glass,x-2,y+4,5)
  }
  function pennant(x,top){
    b(ink,x-1,top,3,y-top);b(trim,x,top,1,y-top)
    const d=x<m?-1:1
    for(let i=1;i<13;i++){
      const wave=top+2+round(1.2*sin(i*.44-frame*PI/2)),n=8-(i>8?i-8:0)
      b(ink,x+d*i,wave,1,n+1);b(glass,x+d*i,wave+1,1,n-1)
      b(i%4===0?glow:trim,x+d*i,wave+1)
      if(i===4||i===6)b(trim,x+d*i,wave+4)
      if(i===5)b(glow,x+d*i,wave+3,1,3)
    }
  }
  // A ribbed quarter-turn of glazed tiles, used singly or in overlapping tiers.
  function dome(x,base,rx,ry,color){
    for(let j=-rx;j<=rx;j++){
      const t=j/rx,q=Math.sqrt(1-t*t),top=base-round(ry*q)
      if(top>=base)continue
      const seam=round(t*12)
      b(ink,x+j,top,1,base-top)
      b(t>.53?shade:t<-.72?wall:color,x+j,top+1,1,base-top-1)
      b(t>0?wall:trim,x+j,top+1)
      if(q>.3)b(t<-.15?glow:trim,x+j,top+2)
      for(let dy=5;dy<base-top;dy+=5){
        b(shade,x+j,top+dy)
        if(t<.5)b((dy+seam)%4===0?trim:wall,x+j,top+dy-1)
      }
    }
    for(const d of sides)for(const f of [.38,.77]){
      for(let j=1;j<ry;j++){
        const t=j/ry,v=x+round(d*rx*Math.sqrt(1-t*t)*f)
        b(shade,v,base-j,2);b(t>.62?glow:trim,v,base-j)
      }
    }
  }
  function turret(x,base,rise,dx,color=glass){
    const top=base-rise
    p(ink,x-dx,base,x,top,x+dx,base)
    p(shade,x-dx+1,base,x,top+2,x+dx-1,base)
    p(color,x-dx+1,base,x,top+2,x+1,base)
    for(let j=6;j<rise;j+=4){
      const k=floor(j*dx/rise)
      b(wall,x-k+1,top+j,k*2-1);b(trim,x-k+1,top+j,k)
    }
    l(trim,x-dx+1,base,x,top+2,x+dx-1,base)
    l(glow,x-dx+2,base,x,top+3)
    jewel(x,top+2)
    cap(x,base-2,dx+1)
  }
  function spiral(x,cy,radius){
    a(ink,x,cy,radius+1,radius+1);a(trim,x,cy,radius,radius)
    a(shade,x,cy,radius-1,radius-1)
    for(let i=0;i<100;i++){
      const t=i*.127,dx=x+round(cos(t)*i*radius*.009),dy=cy+round(sin(t)*i*radius*.009)
      b(i<72?wall:glass,dx,dy,2,2)
      b((i+frame*25)%100<11?glow:trim,dx,dy)
    }
  }
  if(palace){
    for(const d of sides){
      const x=m+d*53
      pennant(x,23)
      b(ink,x-1,30,3,23);b(trim,x,30,1,23)
      turret(x,70,28,15,wall)
      jewel(x,58)
    }
  }
  // Behind the raised canopy sits a recessed row of lit clerestory windows.
  b(ink,m-r+2,y-8,r*2-3,9);b(shade,m-r+3,y-7,r*2-5,6)
  for(let x=m-r+5;x<m+r-6;x+=6){
    b(ink,x,y-6,4,5);b(glass,x+1,y-5,2,4);b(glow,x+1,y-5,1,3)
  }
  if(roof==='spire'||roof==='obelisks'||roof==='prism'){
    for(const k of [-2,2,-1,1,0]){
      const u=Math.abs(k),x=m+k*floor(r*.35)
      const height=y-4-floor(u*y*.2)
      if(roof==='obelisks'){
        const d=u===0?7:5,top=y-height+2
        b(ink,x-d,top+4,d*2+1,height-6);b(wall,x-d+1,top+4,d*2-1,height-6)
        b(glow,x-d+1,top+5,d-2,height-7)
        b(shade,x+1,top+4,d-2,height-7)
        b(trim,x-1,top+5,2,height-7)
        cap(x,top+4,d+1);p(trim,x-d+1,top+4,x,top-2,x+d-1,top+4)
        b(glow,x-1,top+7+frame*2,2)
      }else if(roof==='prism'){
        const top=y-height,d=floor(r*.28),xx=x+k*2
        p(ink,x-d,y,xx-d+1,top+6,xx,top,xx+d-1,top+6,x+d,y)
        p(shade,x-d+1,y,xx,top+1,xx+d-2,top+6,x+d-1,y)
        p(wall,x-d+1,y,xx-d+2,top+6,xx,top+1,x+1,y)
        p(glass,xx,top+2,xx+d-2,top+6,x,y-1)
        l(trim,x-d+1,y,xx-d+2,top+6,xx,top+1,xx+d-2,top+6)
        l(glow,xx-d+2,top+6,xx,top+9,xx+d-2,top+6)
        b(glow,xx-1,top+6+frame*2,2)
      }else{
        turret(x,y-2,height-2,floor(r*.29),u%2?wall:glass)
        if(u===1)b(glow,x-1,y-6-frame,2)
      }
    }
  }else if(roof==='kiln'){
    dome(m,y-3,r-3,y-9,wall)
    for(const d of sides){
      const x=m+d*(r-8)
      pipe(x,4,y)
      for(let j=0;j<3;j++){
        b(ink,x-4,y-14+j*4,9,4)
        b(glass,x-3,y-13+j*4,7,2)
        b((frame+j)%3===0?glow:trim,x-2,y-13+j*4,4)
      }
    }
  }else if(roof==='bastion'||roof==='engine'||roof==='ironclad'){
    const iron=roof==='ironclad',engine=roof==='engine'
    for(const d of sides){
      const x=m+d*(r-9),top=iron?10:13
      if(!engine)pennant(x-d*5,2)
      if(engine)for(let i=-1;i<=1;i++)pipe(x+i*6,top-(i===0?10:5),y)
      b(ink,x-8,top,17,y-top)
      b(wall,x-7,top+1,14,y-top-1);b(shade,x+3,top+1,4,y-top-1)
      for(let j=top+5;j<y-2;j+=4){
        b(shade,x-7,j,14)
        b(trim,x-7,j-1,3);b(shade,x-2+(j%8),j-3,1,3)
      }
      if(!iron&&!engine)for(let i=-1;i<=1;i++){
        b(ink,x+i*6-2,top-4,5,5);b(wall,x+i*6-1,top-3,3,3);b(trim,x+i*6-1,top-3,3)
      }
      cap(x,top,9)
      if(engine){
        for(let j=0;j<3;j++){
          b(ink,x-5,top+4+j*3,11,3);b((j+frame)%4?glass:glow,x-4,top+5+j*3,9)
        }
      }else if(iron){
        b(ink,x-5,top+5,11,8);b(trim,x-4,top+6,9,6);b(shade,x-3,top+6,7,5)
        b(glass,x-2,top+7,5,3);b(glow,x-2,top+7,3)
      }else{
        b(ink,x-2,top+5,4,7);b(glass,x-1,top+6,2,5)
      }
    }
    if(iron)turret(m,y-4,y-9,14,wall)
    else if(engine){
      const cy=floor(y*.63)
      for(let i=0;i<8;i++){
        const t=(i+frame*.25)*PI/4,x=m+round(11*cos(t)),dy=cy+round(11*sin(t))
        b(ink,x-2,dy-2,5,5);b(trim,x-1,dy-1,3,3)
      }
      for(const [c,d] of [[ink,11],[trim,10],[wall,8],[shade,7]])a(c,m,cy,d,d)
    }else{
      b(ink,m-10,y-16,21,16);b(wall,m-9,y-15,19,15);cap(m,y-18,11)
    }
  }else if(roof==='pagoda'||roof==='leaf'||roof==='pavilion'){
    const tent=roof==='pavilion',leaf=roof==='leaf'
    if(tent)pennant(m,2)
    const tiers=tent?1:leaf?3:2
    for(let i=0;i<tiers;i++){
      const radius=round(r*(1-i*.22)),base=y-4-round(i*(y-8)/tiers)
      const height=tent?y-13:round((y-8)/tiers)
      for(let j=-radius;j<=radius;j++){
        const t=Math.abs(j/radius),u=m+j,peak=base-round(height*(1-t)**1.7)
        const tail=base+round((1-t)*3-(tent?0:4*t**6))
        const top=Math.min(peak,tail-2),stripe=(floor(j*9/radius)&1)
        b(ink,u,top,1,tail-top+3)
        b(tent&&stripe?glass:j<0?wall:shade,u,top+1,1,tail-top)
        b(leaf?glass:trim,u,top+1);b(trim,u,tail)
        if(leaf||tent){
          if(stripe)b(leaf?wall:glow,u,tail-1)
          if(j%6===0)l(leaf?trim:wall,u,top+1,u,tail)
        }else if(j%4===0)b(glass,u,top+2,1,tail-top-2)
      }
      for(const d of sides){
        const x=m+d*radius
        if(leaf)a(glass,x,base-3,2,3)
        else if(!tent)jewel(x,base-5)
        b(glow,x-1,base-4,2)
        if(!i){
          l(trim,x,base,x+sway,y+4)
          a(ink,x+sway,y+6,2,3);b(glass,x+sway-1,y+4,3,4);b(glow,x+sway-1,y+4,2,3)
        }
      }
    }
    if(!tent)jewel(m,5)
  }else{
    // Shell halls, conservatories, sun observatories and moon shrines.
    const shells=roof==='conch'||roof==='nautilus',night=roof==='eclipse'||roof==='thorns'||roof==='spirelets'
    const high=roof==='sun'||roof==='eclipse'
    if(high){
      for(let i=0;i<12;i++){
        const t=i*PI/6
        l(trim,m+round(cos(t)*9),13+round(sin(t)*9),m+round(cos(t)*12),13+round(sin(t)*12))
      }
      a(ink,m,13,10,10);a(trim,m,13,9,9);a(roof==='sun'?glass:ink,m,13,8,8)
      if(roof==='eclipse')a(glow,m-1,13,6,6)
      a(roof==='sun'?glow:ink,m+1,12,6,6)
    }
    for(const d of sides){
      const x=m+d*floor(r*.65)
      if(night){
        if(roof==='thorns'){
          const tip=m+d*(r-1)
          p(ink,x-8,y,x-4*d,y-12,tip,4,tip-2*d,y-12,x+7,y)
          l(glass,x,y-1,x,y-11,tip,5,tip-3*d,y-11)
          l(trim,x+2*d,y-12,tip,5)
        }else turret(x,y-3,y-10,8,wall)
      }else if(roof==='vessel'){
        pipe(x,3,y);dome(x,y-4,10,y-12,glass);cap(x,7,6)
      }else{
        dome(x,y-4,floor(r*.37),floor(y*.55),shells?wall:glass)
        if(shells)spiral(x,y-10,7)
      }
    }
    dome(m,y-3,floor(r*(shells?.58:night?.47:.72)),high?floor(y*.37):y-8,night?shade:glass)
    if(roof==='nautilus')spiral(m,y-15,11)
    else if(!high){
      jewel(m,5,wall)
      if(roof==='spirelets')for(const d of sides)turret(m+d*7,y-7,y-12,6,glass)
    }
    if(roof==='glass')for(let j=-r+5;j<=r-5;j+=4)b(glow,m+j,y-1,2,3+Math.abs(j)%5)
    if(roof==='vessel')for(let j=0;j<3;j++)a(glow,m-7+j*6,y-11-(frame*2+j*3)%9,1,1)
  }
  // Chimneys remain visible above the shingles, exactly below the smoke.
  for(const [dx,dy] of chimneys[kind]||[]){
    const x=m+dx,top=h-dy
    pipe(x,top,y-1);cap(x,y-6,5)
    if(kind==='forge')for(let i=-1;i<=1;i++)b((frame+i)%2?glass:glow,x+i,top+6,1,3)
  }
  if(kind==='guild'||kind==='library'||kind==='chapel'){
    for(const d of sides){
      const x=m+d*(r-6)
      if(kind==='guild')pennant(x-d*6,6)
      if(kind==='library')spiral(x,y-8,6)
      if(kind==='chapel'){
        turret(x,y-3,18,6)
        b(glow,x-2,y-8,5);b(trim,x,y-10,1,6)
      }
    }
  }
  cap(m,y-2,r)
  for(let x=m-r+4;x<m+r-3;x+=6)b(x%3===0?glow:trim,x,y+1,2)
  // The same tiny trade mark is readable on any world.
  const sign=signs[palace?'bank':kind]
  if(sign){
    const cy=y-7
    a(ink,m,cy,8,8);a(trim,m,cy,7,7);a(ink,m,cy,6,6);a(shade,m,cy,5,5)
    b(glow,m-4+frame,cy-6,3);b(glow,m-5,cy-5)
    grid.stamp(m-3,cy-3,sign)
  }else{
    for(const d of sides){
      const x=m+d*9
      b(ink,x-4,y-13,9,12);b(trim,x-3,y-12,7,10)
      b(glow,x-2,y-11,5,9);b(shade,x-3,y-8,7);b(shade,x,y-12,1,10)
      cap(x,y-3,5)
    }
    jewel(m,y-3)
  }
  const out=document.createElement('canvas');out.width=w;out.height=h
  const ctx=out.getContext('2d')
  if(palace){
    // Retain the king’s side halls and only replace their towers.
    ctx.drawImage(src,0,70,w,h-70,0,70,w,h-70)
    ctx.drawImage(src,m-42,y,85,20,m-42,y,85,20)
  }else ctx.drawImage(src,0,y,w,h-y,0,y,w,h-y)
  ctx.drawImage(grid.finish(),0,0)
  return out
}
