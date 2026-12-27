// Gridspire is built above the old rail line. Stepped data towers share a
// street-level airlock so the footprint and interaction point stay consistent.
export function skyline(grid,w,h,kind,sign,style,frame){
  const {ink,wall,shade,glass,trim,glow}=style
  const {box:b,line:l,poly:p}=grid
  const m=w>>1,street=h-5,deck=street-22,market=kind==='market',palace=kind==='palace'
  const violet='#9d7aff',blue='#2279aa',ruby='#ab337e'
  const hue=({inn:'#ff9d58',forge:'#ff614b',market:'#fe68c1',bakery:'#ffe978',guild:'#62adff',chapel:violet})[kind]||glass
  function tower(x,y,r,tone,antenna){
    if(antenna){
      b(ink,x-2,y-11,3,12);b(wall,x-1,y-10,1,9);b(frame===1?glow:trim,x-2,y-11,3,2)
      b(ink,x-5,y-4,9,5);b(wall,x-4,y-3,7);b(tone,x-3,y-1,5)
    }
    p(ink,x-r,deck,x-r,y+4,x-r+4,y,x+r-4,y,x+r,y+4,x+r,deck)
    b(shade,x-r+1,y+5,2*r-2,deck-y-5)
    l(wall,x-r+1,deck,x-r+1,y+4,x-r+4,y+1,x+r-4,y+1,x+r-1,y+4,x+r-1,deck)
    b(ink,x+r-4,y+5,4,deck-y-5)
    l(tone,x-r+2,y+9,x-r+2,y+5,x-r+5,y+2,x+r-5,y+2)
    b(ink,x-r+4,y+6,2*r-9,deck-y-6)
    for(let j=y+7;j<deck-2;j+=4){
      for(let i=x-r+5;i<x+r-7;i+=4){
        const hash=((i*73+j*167)^(i*j*11))%17
        b(hash<5?wall:hash<10?blue:hash<13?tone:shade,i,j,3,2)
        if(hash===12)b(glow,i,j)
      }
      b(wall,x+r-3,j,2)
    }
    b(tone,x+r-5,y+5,1,deck-y-6)
    b(glow,x+r-5,y+6+frame*2,1,2)
  }
  if(palace)for(const d of [-1,1])tower(m+d*50,50,16,trim,true)
  const spire=kind==='tower'||kind==='chapel'||palace
  const radius=palace?26:Math.min(17,m>>1)
  const left=m-(m>>1),right=w-left
  const crown=market?7:14
  if(!spire)tower(left+4,crown,radius-2,hue,!market)
  if(!market)tower(right-2,Math.min(deck-14,spire?29:21),radius-2,trim,true)
  if(spire)tower(left+1,24,radius-3,glass,true)
  tower(m+(spire?0:4),spire?crown:Math.min(deck-13,21),radius,spire?hue:violet,spire)
  if(spire){
    const y=crown+17
    p(ink,m-10,y,m,y-10,m+10,y,m,y+10)
    l(trim,m-8,y,m,y-8,m+8,y,m,y+8,m-8,y)
    b(glass,m-3,y-3,7,7);b(ink,m-2,y-2,5,5);b(glow,m-1,y-2+frame,3,2)
  }
  // Folded awnings, recessed glass and bright door rails.
  const r=m-4
  b(ink,m-r,deck,2*r+1,23)
  b(shade,m-r+2,deck+2,2*r-3,19)
  for(const side of [-1,1]){
    const x=m+side*(r-1)
    if(!market)l(ink,x-side*7,deck-16,x-side*11,deck-8,x-side*20,deck-6,m,deck-13)
    for(let i=12;i<r-6;i+=6){
      const x=m+i*side-2
      b(ink,x-1,deck+8,7,10);b(blue,x,deck+9,5,8)
      b(i%4?ruby:wall,x,deck+11,5,6);b(hue,x,deck+9,5);b(trim,x,deck+16,5)
      l(violet,x,deck+14,x+4,deck+10)
    }
    b(wall,x-2,deck+5,5,17);b(ink,x-1,deck+6,3,15)
    b(side<0?hue:trim,x,deck+7,1,11);b(glow,x,deck+7+frame*3,1,2)
    b(ink,x-3,deck+19,7,4);b(wall,x-2,deck+20,5)
  }
  p(ink,2,deck+6,6,deck-2,w-7,deck-2,w-3,deck+6)
  b(wall,6,deck-1,w-12,4);b(violet,7,deck-1,w-14)
  b(hue,4,deck+3,w-8);b(glow,6,deck+3,6)
  for(let i=7;i<w-8;i+=5)b(i%3===frame?glow:trim,i,deck+1,3)
  b(ink,m-10,deck+4,21,19)
  for(const d of [-1,1]){
    b(wall,m+d*9,deck+6,1,14)
    b(hue,m+d*7,deck+7,1,13)
    b(blue,m+d*3-2,deck+8,5,11)
    b('#163563',m+d*3-2,deck+10,5,9)
    b(glow,m+d*2,deck+13,1,3)
  }
  for(let j=0;j<3;j++){
    b(ink,m-9-j,street-2+2*j,19+j*2,2)
    b(j===1?hue:wall,m-8-j,street-2+j*2,17+j*2)
  }
  if(market){
    b(ink,m-17,street-5,35,6);b(trim,m-16,street-4,33);b(wall,m-15,street-2,31,2)
    for(let i=-12;i<=12;i+=4)b(i%8?glass:'Y',m+i-1,street-8,3,3)
  }
  if(sign){
    b(ink,m-8,deck-6,17,13);b(hue,m-7,deck-5,15,11);b(ink,m-6,deck-4,13,9)
    grid.stamp(m-3,deck-2,sign,{'#':glow})
  }
  const img=document.createElement('canvas')
  img.width=w;img.height=h
  img.getContext('2d').drawImage(grid.finish(),0,0)
  return img
}

// Fibre-optic willow. Leave an exposed section at the base for axe contact.
export function synthTree(g,w,h,style,rand){
  const {ink,wall,shade,glass,trim,glow}=style
  const {box:b,line:l,poly:p,oval:a}=g
  const m=w>>1,y=h-2,r=m-3
  p(ink,m-11,y,m-5,y-8,m-6,19,m+6,19,m+5,y-8,m+11,y,m+2,y-3,m-3,y)
  b(wall,m-4,22,8,y-29);b(shade,m,22,3,y-29)
  for(const d of [-1,1]){
    l(wall,m+9*d,y-1,m+4*d,y-7,m+4*d,23)
    l(d<0?glass:trim,m+7*d,y-2,m+2*d,y-8,m+2*d,27)
    l(ink,m,36,m+d*12,26,m+d*14,17)
    l(wall,m,34,m+d*11,25,m+d*13,17)
  }
  for(let j=y-9;j>22;j-=7){
    b(ink,m-4,j,9,3);b(wall,m-4,j,9);b(glass,m-2,j+1,3)
  }
  const pulse=['#0e496e','#1b86a2',glass,glow]
  for(let tier=2;tier>=0;tier--){
    const wide=Math.floor(r*(.54+.23*tier)),center=m+rand(3)-1
    for(let dx=-wide;dx<=wide;dx++){
      const x=center+dx,edge=Math.abs(dx/wide)
      const top=3+6*tier+Math.round(edge*edge*10)+rand(3)
      const len=8+rand(5)+Math.floor(edge*5)
      b(shade,x,top,1,len);b(wall,x,top,1,len-3)
      const tone=rand(5)===0?trim:pulse[1+rand(2)]
      b(tone,x,top,1,2+rand(3));b(glow,x,top)
      if(dx%3===0){
        const drop=rand(7)
        b(pulse[0],x,top+4,1,len+drop-4)
        b(tone,x,top+6,1,2+rand(6))
        a(tone,x,top+len+drop,1,1);b(glow,x,top+len+drop)
      }
    }
  }
}
