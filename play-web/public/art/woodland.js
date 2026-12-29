// Native pixels. All species keep their trunk at (width / 2, height - 10)
// so an axe can cut, pivot and leave a stump at the same point.
const {floor,round,sin,cos,abs,PI}=Math
const palettes={
  forest:['#142f3c','#164452','#1a6156','#257a59','#42a960','#8acd66','#d0ed88','#fff6ae'],
  wetlands:['#182f44','#184958','#245f68','#24807a','#4aa884','#88c66e','#c5e47b','#fffda4'],
  desert:['#492035','#86323a','#b34434','#cd612e','#e88a32','#ffba40','#ffdc69','#fff6b4'],
  elfwood:['#291b55','#452573','#6c3294','#8d3fa7','#b756be','#d478d5','#f7a5de','#ffddce'],
}
const ink='#231830'

// Paint foliage in clusters, keeping many of the spaces between branches
// transparent. Tiny folded leaves face the sun on each lobe's left rim.
export function spray(g,palette,rand,x,y,r,h,bias){
  const {oval:a,box:b}=g
  const tint=n=>palette[Math.min(7,Math.max(0,n+bias))]
  const lobes=[]
  for(let k=0;k<=r;k++){
    const t=k*2*PI/(r+1),size=3+rand(3)
    const u=x+round((r-size)*cos(t)),v=y+round((h-2)*sin(t))+rand(3)-1
    lobes.push([u,v,size])
    a(palette[0],u,v+1,size,3)
  }
  a(tint(1),x,y,r-3,h)
  for(const [u,v,size] of lobes){
    const light=v<y?u<x?5:4:v===y?3:2
    a(tint(light-1),u,v,size-1,3)
    a(tint(light),u-1,v-1,size-2,2)
    b(tint(light+1),u-2,v-3,2)
  }
  for(let k=0;k<r*3;k++){
    const u=rand(2*r-6)-r+3,v=rand(2*h)-h
    if(u*u*h*h+v*v*r*r>r*r*h*h)continue
    const i=(u+v*2<0?4:2)+rand(2),dx=rand(2)?-1:1
    b(tint(i-1),x+u-1,y+v,3,2)
    b(tint(i),x+u-1,y+v-1,3)
    b(tint(i+1),x+u+dx,y+v-2,2)
    if(rand(5)===0)b(tint(i+2),x+u,y+v-2)
  }
}

export function bole(g,x,y,v,colors,branched=true){
  const {line:l,box:b,poly:p,oval:a}=g
  const [dark,bark,lit,rim]=colors
  const d=v%2?1:-1
  p(ink,x-14,y,x-7,y-6,x-4,y-14,x-6+3*d,y-23,x-3,y-38,
    x+5,y-38,x+3+3*d,y-22,x+5,y-12,x+8,y-6,x+14,y,x+3,y-3,x-2,y-5,x-6,y)
  p(dark,x-12,y-1,x-6,y-6,x-3,y-14,x-5+3*d,y-23,x-2,y-36,
    x+4,y-36,x+2+3*d,y-22,x+4,y-11,x+7,y-5,x+10,y-2,x+3,y-4,x-2,y-7,x-6,y-1)
  p(bark,x-9,y-3,x-4,y-8,x-2,y-15,x-4+3*d,y-22,x-1,y-35,
    x+2,y-34,x+3*d,y-21,x,y-12,x+3,y-7,x-2,y-10)
  l(lit,x-12,y-1,x-6,y-6,x-3,y-14,x-4+3*d,y-22,x-1,y-30)
  l(rim,x-10,y-2,x-6,y-6,x-5,y-9)
  l(bark,x+10,y-2,x+6,y-5,x+3,y-12,x+2+3*d,y-20)
  for(const dx of [-3,4]){
    l(ink,x,y-11,x+dx,y-5,x+dx*2,y)
    l(bark,x-1,y-11,x+dx-1,y-5,x+dx*2-1,y)
    l(lit,x+dx-1,y-6,x+dx*2-1,y)
  }
  a(dark,x+d,y-17,2,3);b(ink,x+d,y-18,1,3)
  l(lit,x+d-1,y-15,x+d+1,y-14,x+d+2,y-15)
  if(branched)for(const side of [-1,1]){
    const dx=side*(v%2?15:12)
    for(const [n,c] of [[-2,ink],[2,ink],[1,dark],[0,bark],[-1,lit]])
      l(c,x+n,y-19,x+n+round(dx*.7),y-26,x+n+dx,y-38)
  }
}

export function broadleaf(g,w,h,species,v,rand){
  const {line:l,box:b,oval:a,poly:p}=g
  const m=w>>1,y=h-3,r=m-5,pal=palettes[species]
  const marsh=species==='wetlands',elf=species==='elfwood',dry=species==='desert'
  const bark=elf?['#452859','#74448c','#bc7dc1','#fba1de']:
    dry?['#5b2b3a','#933e3c','#d06b3f','#ffbf65']:['#432641','#774057','#b96054','#f4aa62']
  bole(g,m,y,v,bark)
  for(const side of [-1,1]){
    const x=m+side*round(.56*r)
    if(marsh){
      // Arching roots leave a gap above the waterline.
      for(const [n,c] of [[2,ink],[1,bark[1]],[0,bark[2]],[-1,ink]])
        l(c,m+n,y-10,x-side*3+n,y-12,x+side+n,y-6,x+side*3+n,y-2)
      l(pal[5],x,y-10,x-side*3,y-12,m+side*4,y-11)
    }
    if(elf){
      const base=y-19-rand(5)
      l(ink,x,22,x,base);l('#dd9656',x-1,22,x-1,base)
      p(ink,x-5,base,x,base-6,x+5,base,x+5,base+4,x,base+9,x-5,base+4)
      p('#fd841e',x-4,base,x,base-4,x+4,base,x+4,base+4,x,base+7,x-4,base+4)
      a('#ffdb68',x,base+1,3,4);b('#fff7c6',x-1,base-2,2,6)
      b('#ad5475',x-2,base+6,5);b(pal[5],x,base+9,1,3)
    }
    if(!dry){
      for(let k=0;k<4;k++){
        const u=m+side*(5+rand(8))
        p(pal[1],u,y-1,u+side*3,y-3,u+side*4,y-5,u+side,y-4)
        b(pal[4],u+side*3,y-5,2);b(pal[5],u+side*2,y-4)
      }
    }
  }
  if(marsh)for(let i=-r+3;i<r-3;i+=2){
    const start=19+rand(9),end=y-12-rand(13)
    for(let j=start;j<end;j++){
      const x=m+i+round(1.4*sin(j*.28+i*.3))
      b(pal[1],x,j,2)
      b(pal[j%4===0?4:3],x,j)
      if(j%5===0)b(pal[5],x+1,j+1)
    }
  }
  // A flat double crown on the dunes, a longer cascading outline by water.
  const mid=round(h*(dry?.34:elf?.36:.42))
  const rise=dry?3:marsh?10:7
  for(const side of [-1,1]){
    const x=m+side*(r-10)
    spray(g,pal,rand,x,mid+rand(4),10,rise,-1)
    spray(g,pal,rand,x,mid-5-rand(6),10,dry?4:8,0)
  }
  spray(g,pal,rand,m,mid+2,11,rise,-1)
  spray(g,pal,rand,m+v-4,mid-5,r-5,dry?4:8,0)
  if(dry){
    spray(g,pal,rand,m+7,mid-12,10,4,1)
    spray(g,pal,rand,m-6,mid+4,9,4,-1)
  }
  else{
    spray(g,pal,rand,m+6,16,11,8,0)
    spray(g,pal,rand,m-4+v,10,11,7,1)
  }
  for(let k=0;k<9;k++){
    const side=k%2?1:-1,x=m+side*(4+rand(r-5)),u=mid-3+rand(9)
    if(marsh||elf){
      const len=rand(marsh?14:7)+2
      for(let j=0;j<len;j++){
        const dx=round(1.2*sin(k+j*.39))
        b(pal[2],x+dx,u+j,2)
        b(pal[j%3?4:5],x+dx,u+j)
      }
    }
    if(k%2===0||elf){
      a(pal[1],x,u,2,2);b(elf?'#ff92bc':dry?'#fb6141':'#fc924d',x-1,u-1,3,2)
      b(elf?'#fff9c4':'#ffed8d',x-1,u-1)
    }
  }
}

// Conifers have staggered fans of needles. Snow settles on top of the fans
// in thick patches with a cool undershadow and the odd pendant icicle.
export function conifer(g,w,h,v,rand,habitat,highmere){
  const {line:l,box:b,oval:a}=g
  const x=w>>1,y=h-3
  const snow=habitat==='tundra'
  const colors=highmere?['#293258','#385a87','#6480c9','#72c9dc','#ffdd89','#fffee4']:
    snow?['#1c355d','#29527a','#4889a9','#81b3da','#b8edfc','#fffeef']:
    ['#1b3246','#214965','#216471','#328b83','#75bf99','#cbeba7']
  bole(g,x,y,v,['#372642','#654766','#b37973','#f4b98a'],false)
  for(let k=5;k>=0;k--){
    const top=3+round(k*(h-35)/5),r=4+round((x-9)*k/5)
    const u=x+round(sin(v+k*.5)*1.7)
    for(const dir of [-1,1]){
      const n=Math.max(3,r-rand(3))
      for(let i=n;i>=0;i--){
        const f=i/n,dx=u+i*dir
        const wave=round(1.4*sin(.58*i+v+k)+.6*sin(i*1.26))
        const start=top+round((k?10:7)*f+wave*f)
        const span=4+round((k?8:6)*(1-f))+rand(2)+round(2*abs(sin(i*.63+k)))
        const cap=round(span*(snow?.73:.28))+(dir===-1?1:0)
        b(colors[0],dx,start,1,span+2)
        b(colors[1],dx,start,1,span)
        b(colors[2],dx,start,1,round(span*.78))
        b(colors[3],dx,start,1,cap+1)
        b(colors[4],dx,start,1,Math.max(1,cap-rand(3)))
        if(dir<0||snow&&rand(4))b(colors[5],dx,start,1,1+rand(snow?3:2))
        if(snow&&rand(13)===1){
          b(colors[3],dx,start+cap,1,rand(5)+3)
          b(colors[4],dx,start+cap,1,2)
        }
      }
    }
    for(let j=0;j<5;j++){
      const dx=u-3+rand(7),dy=top+4+rand(5)
      l(colors[2],dx,dy,dx-1,dy+3);b(colors[3],dx,dy)
      if(highmere&&j===1)b(colors[4],dx,dy-1,2,2)
    }
  }
  for(const side of [-1,1]){
    const u=x+side*9
    a(colors[1],u,y-1,5,2);a(colors[3],u,y-2,4,2)
    b(colors[5],u-3,y-4,4);b(colors[4],u-4,y-3,4)
  }
}

export function coalpine(g,w,h,v,rand){
  const {line:l,poly:p,box:b}=g
  const x=w>>1,y=h-3
  const colors=['#2c1b34','#46203e','#683047','#93394b','#cf4940','#fd7638','#ffbb40','#fff99b']
  bole(g,x,y,v,['#331c33','#58253d','#ac3b3c','#fa612a'])
  l(colors[4],x-6,y-2,x-2,y-8,x-3,y-14,x+2,y-23,x,y-32)
  l(colors[6],x-4,y-5,x-2,y-8,x-3,y-11)
  for(let k=3;k>=0;k--){
    const top=10+k*8,r=7+floor((x-10)*k/3)
    for(const d of [-1,1]){
      const u=x+d*(r-5),end=top+rand(6)
      p(ink,x-3*d,top+18,u,end+9,u+3*d,end-5,u-d,end+3,x,top+8)
      l(colors[3],x,top+15,u-d,end+6,u+2*d,end)
      l(colors[5],x,top+16,u,end+7,u+2*d,end+3)
      spray(g,colors,rand,u,top+1,7,4,k<2?1:0)
    }
  }
  for(let j=-1;j<=1;j++){
    const u=x+j*5,top=j?11+rand(8):2
    p(ink,u-4,32,u-2,top+6,u+2,top,u+3,top+12,u+4,33)
    l(colors[3],u-3,29,u-1,top+6,u+2,top+2)
    l(colors[4],u+2,top+3,u+1,top+10,u+2,top+14,u,top+23)
    b(colors[6],u+1,top+7,1,5)
  }
  spray(g,colors,rand,x,29,9,6,-1)
  for(const d of [-1,1]){
    const u=x+d*(x-9)
    l(colors[1],x+d*3,y-14,u,y-26,u+d*4,y-37)
    l(colors[4],x+d*4,y-14,u,y-25,u+d*4,y-36)
    l(colors[5],u+d*4,y-33,u+d*4,y-36)
    spray(g,colors,rand,u,y-27,6,4,-1)
  }
}
