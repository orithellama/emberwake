// The Crown and the orbital city share a concentric, four-point star motif.
// Drawing coordinates use a centreline at x=0 and elevation above the base.
const sizes={palace:[145,128],king:[35,45],spire:[81,116],relay:[61,81],shuttle:[81,56],guard:[27,35],lunar:[33,41]}
const ink=0x17142e,white=0xfafff7
const metal=[0x272341,0x36345c,0x504d78,0x7677a3,0xa9afd4,0xdde8fa,white]
const gold=[0x53203f,0x92354c,0xc65839,0xf3943b,0xffcb55,0xfff198,0xfffadd]
const stone=[0x392340,0x563554,0x89596d,0xc48782,0xf0b891,0xffe2b2,0xffffda]
const wine=[0x351330,0x5d173f,0x982046,0xd9324d,0xff5d4c,0xffb358,0xffeda1]
const blue=[0x231d48,0x252f63,0x284680,0x2773a2,0x26acb5,0x67ecd8,0xd8fff1]
const lights=[0x67ffe0,0xff79ad,0xffcf6e,0xaa99ff]
const {round,floor,abs,sin,cos,sqrt}=Math

function board(w,h){
  const px=new Uint32Array(w*h),mid=w>>1
  function dot(x,y,c){
    if(x>=-mid&&x<w-mid&&y>=0&&y<h)px[(h-1-y)*w+x+mid]=c
  }
  function box(x,y,a,d,c){
    for(let i=0;i<d;i++)for(let j=0;j<a;j++)dot(x+j,y+i,c)
  }
  function line(x,y,u,v,c){
    const n=Math.max(1,abs(x-u),abs(y-v))
    for(let i=0;i<=n;i++)dot(x+round((u-x)*i/n),y+round((v-y)*i/n),c)
  }
  function oval(x,y,a,d,c){
    for(let i=-d;i<=d;i++){
      const n=floor((a+.5)*sqrt(1-(i/(d+.5))**2))
      box(x-n,y+i,n*2+1,1,c)
    }
  }
  function tri(x,y,a,d,c){
    for(let i=0;i<=d;i++){
      const n=round(a*(1-i/d))
      box(x-n,y+i,n*2+1,1,c)
    }
  }
  function finish(outline=true){
    const canvas=document.createElement('canvas')
    canvas.width=w;canvas.height=h
    const g=canvas.getContext('2d'),image=g.createImageData(w,h),data=image.data
    for(let i=0;i<w*h;i++){
      let color=px[i]
      if(outline&&!color&&(px[i+w]||px[i-w]||(i%w&&px[i-1])||(i%w!==w-1&&px[i+1])))color=ink
      if(!color)continue
      data[4*i]=color>>16;data[4*i+1]=color>>8&255;data[4*i+2]=color&255;data[4*i+3]=255
    }
    g.putImageData(image,0,0)
    return canvas
  }
  return {dot,box,line,oval,tri,finish,px}
}

export function royal(kind,realm=0,variant=0,frame=0){
  const {dot:p,box:b,line:l,oval:o,tri,finish}=board(...sizes[kind])
  const f=frame&3,pulse=[0,1,2,1][f],wave=[0,1,0,-1][f]
  const neon=lights[(variant+realm)&3]
  function star(x,y,r,c){
    b(x-r,y,r*2+1,1,c);b(x,y-r-1,1,r*2+3,c)
    if(r>2)b(x-1,y-1,3,3,c)
    p(x,y,white)
  }
  function gem(x,y,a,c=neon){
    o(x,y,a+1,a+1,ink);o(x,y,a,a,c);p(x-1,y+1,white)
  }
  function band(x,y,a,pal=gold){
    b(x-a,y,2*a+1,5,ink);b(x-a+1,y+1,2*a-1,3,pal[2])
    b(x-a+1,y+3,2*a-1,1,pal[4]);b(x-a+2,y+3,a-2,1,pal[5])
    for(let i=3;i<2*a;i+=7)p(x-a+i,y+1,pal[4])
  }
  function column(x,y,a,h,pal){
    b(x-a,y,2*a+1,h,ink)
    b(x-a+1,y+1,2*a-1,h-2,pal[2])
    b(x-a+1,y+1,a+floor(a*.5),h-2,pal[4])
    b(x-a+1,y+1,2,h-2,pal[5])
    b(x+a-2,y+1,1,h-2,pal[3])
    b(x+a-1,y+1,1,h-2,pal[1])
  }
  function arch(x,y,a,h,c){
    o(x,y+h-a,a,a,c);b(x-a,y,a*2+1,h-a,c)
  }
  function lancet(x,y,h){
    arch(x,y,4,h,stone[1]);arch(x,y+1,3,h-2,ink)
    arch(x,y+2,2,h-4,gold[3]);b(x-2,y+2,5,h-7,gold[5])
    b(x,y+1,1,h-3,stone[1]);b(x-3,y+h-6,7,1,stone[1]);b(x-4,y,9,1,stone[5])
  }
  function dome(x,y,a,h){
    for(let j=0;j<=h;j++){
      const t=j/h,k=round(a*(1-t*t)*(.95+.45*t))
      for(let i=-k;i<=k;i++){
        const d=i/(k||1),s=d<-.79?3:d<-.36?4:d<.22?3:d<.72?2:1
        const grout=(j%6===0||(i+100+floor(j/6)*3)%9===0)?1:0
        p(x+i,y+j,blue[s-grout])
      }
      for(const d of [-1,-.61,0,.61,1]){
        const u=x+round(d*k)
        p(u,y+j,gold[d<.5?4:2]);p(u-1,y+j,d<.5?gold[5]:gold[3])
      }
    }
    band(x,y-2,a+3)
    b(x,y+h,1,8,gold[3]);o(x,y+h+3,2,2,gold[3]);p(x-1,y+h+4,white)
  }
  function standard(x,y,height){
    for(let i=0;i<height;i++){
      const u=x+round(sin(f*1.57+i*.2)*i/height)
      const a=i<height-5?5:height-i
      b(u-a,y-i,2*a+1,1,gold[3])
      b(u-a+1,y-i,2*a-1,1,wine[2]);b(u-a+1,y-i,a,1,wine[3])
      p(u-a+1,y-i,wine[4])
    }
    star(x,y-8,3,gold[4]);band(x,y,7)
  }
  function palace(){
    // The amber eclipse floats behind the central cupola.
    for(let i=0;i<240;i++){
      const a=i*Math.PI/120
      if(i%30>25)continue
      const x=round(cos(a)*33),y=90+round(sin(a)*30)
      o(x,y,1,1,gold[2]);p(x,y,gold[5])
    }
    for(const d of [-1,1]){
      const x=d*28
      column(x,26,10,57,stone);dome(x,82,12,17);lancet(x,60,15)
      star(x,106,2+(f===(d>0?1:3)?1:0),gold[4])
    }
    column(0,8,59,45,stone)
    band(0,49,61);band(0,8,61)
    for(const d of [-1,1]){
      const x=d*55
      column(x,9,12,50,stone)
      band(x,9,14);band(x,18,14);band(x,51,14)
      for(const i of [-5,5])lancet(x+i,28,21)
      dome(x,58,13,20)
      for(const i of [-8,8])column(x+i,14,2,12,stone)
      gem(x,20,3,wine[4])
      standard(d*35,48,29)
    }
    column(0,40,25,36,stone)
    for(const x of [-18,-6,6,18])lancet(x,55,17)
    dome(0,75,27,34)
    for(const x of [-18,-10,10,18])gem(x,74,1,wine[3])
    star(0,117,4+pulse,gold[4])
    column(0,8,28,46,stone)
    tri(0,50,32,16,ink);tri(0,50,29,14,gold[3]);tri(0,50,25,12,wine[2])
    band(0,48,31)
    for(const d of [-1,1]){
      const x=d*23
      column(x,10,4,38,stone);band(x,10,6);band(x,42,6)
      b(x-1,16,1,24,stone[3]);b(x+1,16,1,24,stone[5])
      l(d*30,51,0,66,gold[5]);gem(x,45,2,blue[5])
    }
    arch(0,9,17,36,stone[1]);arch(0,9,15,34,gold[4]);arch(0,9,13,32,ink)
    arch(0,9,11,30,wine[1]);b(-11,9,23,17,wine[2])
    for(let x=-10;x<=10;x+=4)b(x,10,2,18,wine[1])
    b(0,10,1,27,ink)
    for(const d of [-1,1]){
      l(0,24,11*d,31,gold[3]);l(0,34,11*d,27,gold[4])
      for(const i of [13,20])b(d*8-4,i,8,1,gold[2])
      gem(3*d,17,1,gold[4])
    }
    for(let k=0;k<4;k++){
      const a=26-2*k
      b(-a,1+k*2,2*a+1,2,stone[2]);b(-a,2+k*2,2*a+1,1,stone[5])
      b(-11,1+k*2,23,2,gold[4]);b(-10,1+k*2,21,2,wine[2+k%2])
    }
    o(0,53,10,10,ink);o(0,53,9,9,gold[4]);o(0,53,8,8,blue[1])
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      o(round(cos(a)*6),53+round(sin(a)*6),1,1,i%4===f?white:blue[4])
    }
    star(0,53,4,gold[4]);gem(0,53,1,wine[4])
  }
  function king(){
    for(let y=1;y<23;y++){
      const n=14-floor(y/4),u=y<6?wave:0
      b(u-n,y,n*2+1,1,y<3?gold[4]:wine[1])
      if(y>3)b(u-n+1,y,2*n-2,1,wine[2])
      for(const d of [-1,1]){
        p(u+d*(n-2),y,gold[3]);p(u+d*(n-3),y,wine[4])
      }
    }
    b(-6,2,13,18,ink);b(-5,3,10,13,blue[1]);b(-4,3,2,12,blue[3])
    b(0,3,1,12,gold[4]);b(-5,8,11,2,gold[3])
    for(const d of [-1,1]){
      o(9*d,14,3,6,wine[3]);o(10*d,11,2,2,metal[3])
      o(8*d,19,5,4,gold[2]);o(8*d,20,5,3,gold[4]);b(8*d-2,21,5,1,gold[5])
      for(let i=0;i<6;i++){
        const x=d*(11-i*2),y=18-floor(i*.9)
        o(x,y,2,2,metal[4]);o(x,y+1,2,1,stone[6]);if(i%2)p(x,y,ink)
      }
    }
    gem(0,13,2,wine[4])
    const y=25+(f&1)
    o(0,y,9,8,stone[5]);o(0,y,7,7,ink)
    for(const d of [-1,1]){
      b(3*d-1,y,3,2,blue[5]);p(3*d,y+1,white)
      l(d,y-3,d*6,y-5,metal[5]);l(d,y-2,d*6,y-3,white)
      o(d*8,y-4,2,3,metal[4]);b(8*d-1,y-4,1,4,white)
    }
    for(let i=0;i<7;i++){
      const a=6-i
      b(-a,y-5-i,2*a+1,1,metal[4]);b(-a,y-5-i,a,1,metal[5])
    }
    b(-9,y+4,19,4,gold[3])
    for(let i=-2;i<=2;i++){
      const h=i?i%2?5:7:9
      tri(i*4,y+6,3,h,gold[4]);l(i*4-2,y+7,i*4,y+6+h,gold[5])
      gem(i*4,y+6+h,1,i?gold[4]:wine[4])
    }
    b(-9,y+5,19,1,gold[5]);gem(0,y+6,2,wine[3])
    b(13,2,2,26,gold[2]);b(13,2,1,26,gold[4]);o(13,26,3,4,gold[3]);gem(13,26,2,blue[5])
    if(f===2)star(12,28,2,white)
  }
  function bot(guard){
    const y=guard?19:23+wave
    for(const d of [-1,1]){
      const v=guard?0:wave*d
      b(4*d-2,2+v,5,9,ink);b(4*d-1,3+v,3,6,metal[3]);b(4*d-2,2+v,5,3,metal[2])
      b(4*d-2,4+v,4,1,metal[5])
      o(d*8,y-8,2,4,metal[2]);b(d*8-1,y-11,3,2,ink)
      o(d*7,y-5,3,3,guard?gold[2]:blue[3]);o(d*7,y-4,3,2,guard?gold[4]:blue[5])
    }
    column(0,6,6,y-6,metal);b(-5,7,11,2,ink);b(-3,y-9,7,4,ink);b(-2,y-8,5,2,guard?gold[4]:neon)
    if(guard){
      b(-10,1,2,26,gold[3]);tri(-9,26,3,7,metal[4]);b(-10,26,1,6,white)
      o(1,y+8,4,4,wine[3]);b(2,y+8,6,3,wine[3]);b(5,y+5,3,5,wine[2]);p(7,y+4+wave,wine[4])
    }else{
      b(3,y+6,1,7,metal[3]);gem(3,y+13,1,neon)
      for(const d of [-1,1]){o(d*10,y,3,5,blue[2]);b(d*11-1,y-2,2,5,neon)}
    }
    const a=guard?8:10
    o(0,y,a,8,metal[2]);o(-1,y+1,a-1,7,metal[4]);o(-2,y+2,a-2,6,metal[5])
    b(-4,y+6,6,1,white);o(0,y-1,a-1,4,ink)
    if(guard){
      b(-6,y,13,1,wine[4]);b(-1,y-4,3,11,gold[3]);gem(0,y+4,1,gold[5])
    }else{
      for(const d of [-1,1])b(d*4-1+wave,y-2,3,f===2?1:4,neon)
      p(0,y-3,metal[5]);b(-4,y-6,9,1,blue[3])
    }
  }
  function spire(){
    const floors=9+(variant%3)
    function stack(x,y,a,n){
      column(x,y,a,n*7+4,metal)
      for(let k=0;k<n;k++){
        const t=y+3+7*k
        b(x-a+3,t,2*a-5,5,blue[1]);b(x-a+4,t+3,2*a-7,1,blue[3])
        for(let i=4;i<2*a-4;i+=5){
          const q=(i*17+k*13+x+variant+64)%11
          b(x-a+i,t+1,3,3,q===2?neon:q<6?blue[4]:metal[2])
          if(q===3||q===7)b(x-a+i,t+2,3,2,gold[5])
        }
      }
      band(x,y+n*7+2,a+2,metal)
      b(x-a+1,y+3,1,n*7,neon)
      for(let i=0;i<3;i++)p(x-a+1,y+n*7-((f+i)%4)*5,white)
    }
    for(const d of [-1,1]){
      stack(d*25,8,11,d<0?6:8)
      b(d*25,38,1,37,metal[4]);gem(d*25,75,1,neon)
    }
    column(0,66,8,33,metal);b(0,90,2,22,metal[4]);star(0,111,1+(f===2?1:0),neon)
    stack(0,11,19,floors)
    const cap=7*floors+18
    for(let i=0;i<4;i++)band(0,cap+3*i,18-3*i,metal)
    b(-16,cap+1,31,1,neon)
    column(0,1,33,17,metal);band(0,17,36,metal)
    for(const d of [-1,1]){
      b(d*20-7,6,15,8,blue[1]);b(d*20-6,10,13,2,neon)
      for(let i=-5;i<8;i+=4)b(d*20+i,6,1,8,metal[3])
    }
    b(-10,2,21,15,ink);b(-8,2,17,13,blue[2]);b(-1,2,2,13,metal[1]);b(-8,13,17,1,neon)
    b(-10,1,21,1,metal[5]);gem(0,20,4,blue[3]);star(0,20,2,neon)
  }
  function relay(){
    o(0,8,27,7,ink);o(0,10,26,6,metal[3]);o(0,11,23,5,metal[5]);o(0,11,20,4,metal[1])
    column(0,8,10,27,metal);band(0,9,13,metal);band(0,25,14,metal)
    b(-6,14,13,10,blue[1]);b(-4,16,2+2*f,5,neon)
    for(const d of [-1,1]){
      const x=d*18
      column(x,8,4,25,metal);b(x,31,1,39,metal[4]);gem(x,69,2,neon)
      for(let i=0;i<8;i++)b(x-3,35+i*4,7,2,i%4===f?neon:blue[3])
    }
    for(let i=0;i<90;i++){
      const a=i/90*Math.PI*2
      const x=round(cos(a)*26),y=51+round(sin(a)*19)
      o(x,y,2,2,metal[1]);o(x,y,1,1,metal[4]);if((i+f*2)%12<3)p(x,y,neon)
    }
    o(0,53+wave,11,11,blue[1]);o(0,54+wave,10,10,blue[3]);o(0,54+wave,8,9,neon)
    o(2,52+wave,6,6,blue[2]);star(0,54+wave,3+pulse,white)
    for(let j=0;j<4;j++)b(-2,33+3*j,5,1,f===j?white:blue[4])
    star(0,76,2,neon)
  }
  function shuttle(){
    for(const d of [-1,1]){
      for(let i=0;i<37;i++){
        const y=29-floor(i*.4)
        b(i*d,y,1,15-floor(i*.31),metal[2])
        b(i*d,y+4,1,10-floor(i*.25),metal[4])
        p(i*d,y+14-floor(i*.25),metal[5])
      }
      const x=25*d
      o(x,21,7,15,metal[1]);o(x-1,24,6,13,metal[4]);o(x-2,24,3,13,metal[5])
      b(x-5,25,10,4,blue[3]);o(x,12,7,7,metal[1]);o(x,12,6,6,metal[3])
      gem(x,12,4,blue[3]);o(x,12,2+pulse,2+pulse,neon);b(x-1,12,3,1,white)
      b(35*d,16,2,13,metal[4]);p(35*d,28,neon)
    }
    o(0,26,16,24,metal[2]);o(-1,28,15,23,metal[4]);o(-3,28,12,23,metal[5])
    o(0,32,12,15,metal[2]);o(0,31,11,14,blue[1]);o(-2,34,8,10,blue[3])
    o(-4,36,5,7,blue[4]);b(-7,37,3,4,blue[5]);b(-6,40,4,1,white)
    for(const d of [-1,1]){
      l(0,22,d*12,32,metal[2]);l(0,23,d*12,33,metal[5])
      l(d*3,9,d*14,22,blue[4]);l(d*3,10,d*14,23,blue[3])
      b(d*9-1,5,3,5,metal[1]);b(d*9-3,3,7,2,metal[3])
    }
    gem(0,11,2,neon);star(0,8+wave,1,white)
  }
  switch(kind){
    case 'palace':palace();break
    case 'king':king();break
    case 'guard':bot(true);break
    case 'lunar':bot(false);break
    case 'spire':spire();break
    case 'relay':relay();break
    case 'shuttle':shuttle();break
  }
  return finish()
}

// Every panel, crater and inset track is addressed by global coordinates.
// Continuing the road from a neighboring map therefore needs no edge patch.
export function lunarGround(z){
  const W=560,H=440, {px,box:b,dot:p,oval:o,line:l,finish}=board(W,H)
  const ox=(z.i||0)*W,oy=(z.j||0)*H,seed=z.worldSeed||0
  function hash(x,y){
    let n=seed^Math.imul(x,0x6a6279d5)^Math.imul(y,0x36d2f477)
    n=Math.imul(n^n>>>16,0x45d9f3b)
    return (n^n>>>16)>>>0
  }
  const soil=[0x302a4e,0x38315a,0x443b67,0x514b75,0x625e89,0x79779e,0x9194bd]
  const steel=[0x242743,0x33395d,0x444e76,0x505c85,0x5c6992,0x7685ab,0x9baed0]
  // Bands of basalt and pulverized feldspar under the constructed platforms.
  for(let y=0;y<H;y++){
    const v=y+oy-220,phase=sin(v*.036)+.7*cos(v*.083)
    for(let x=0;x<W;x++){
      const u=x+ox-280,n=hash(u,v)
      const t=phase+cos((u-v)*.026)+.62*sin((u+2*v)*.08)+(n%32)*.016
      px[y*W+x]=soil[t>2.65?5:t>1.3?4:t>-.8?3:t> -2?2:1]
    }
  }
  // Sample an extra grid cell beyond every edge for crossing impact craters.
  for(let j=floor((oy-220)/68)-1;j<=floor((oy+220)/68)+1;j++){
    for(let i=floor((ox-280)/78)-1;i<=floor((ox+280)/78)+1;i++){
      const n=hash(i+351,j)
      const x=78*i+n%74-ox,y=219-(j*68+(n>>>8)%63-oy)
      const a=4+(n>>>16)%21,d=round(a*.46)
      o(x,y-2,a+2,d+1,soil[1]);o(x,y,a+2,d+1,soil[5]);o(x,y,a,d,soil[1])
      o(x+1,y-2,a-2,d-1,soil[2]);o(x+2,y-2,a-3,d-2,soil[3])
      b(x-a-1,y,2,1,soil[6]);b(x-1,y+d+1,4,1,soil[6])
    }
  }
  for(let i=0;i<1400;i++){
    const n=hash(i+ox,oy+654)
    const x=(n%560)-280,y=(n>>>12)%440,a=1+(n>>>30)
    b(x,y,a,1,soil[2]);b(x,y+1,a-1,1,soil[4+(n%3)])
  }
  // Wide chamfered landing apron and four flush metal conduits.
  for(let y=0;y<H;y++){
    const v=y-220,t=((oy+v)%22+22)%22
    for(let x=0;x<W;x++){
      const u=x-280,ax=abs(u),ay=abs(v)
      const d=Math.min(Math.min(ax,ay)-28,Math.max(ax-211,ay-146,ax+ay-308))
      if(d>6)continue
      const s=((ox+u)%40+40)%40
      const n=hash(floor((ox+u)/40),floor((oy+v)/22))
      let col=steel[3+(n&1)]
      if(s===0||t===0)col=steel[2]
      else if(s===1||t===1)col=steel[5]
      else if((s===4||s===37)&&(t===4||t===19))col=steel[2]
      else if(t>14&&t<18&&s>27&&s<36&&s%2&&n%4===1)col=steel[2]
      const cross=Math.min(ax,ay),along=ax<ay?oy+v:ox+u,k=((along%40)+40)%40
      if(cross<29&&ax+ay>67){
        if(cross===26||cross===24||cross===21)col=steel[1]
        if(cross===25)col=k<25?blue[4]:steel[2]
        if(cross===25&&k>5&&k<18)col=blue[5]
        if(cross===19&&k<6)col=steel[6]
        if(cross===0&&k>8&&k<28)col=steel[5]
      }
      if(d>0)col=d===6?steel[1]:d===5?steel[5]:d===3?blue[3]:steel[2]
      px[y*W+x]=col
    }
  }
  // Inlaid navigation medallion. The crossing itself is unobstructed.
  for(let i=0;i<440;i++){
    const angle=i*Math.PI/220
    for(const r of [45,48,54,55,61]){
      const x=round(cos(angle)*r),y=219+round(sin(angle)*r*.72)
      if(r===54&&i%55>36)continue
      p(x,y,r===54?blue[5]:r===48||r===61?steel[2]:steel[5])
    }
  }
  for(const d of [-1,1])for(const k of [-1,1]){
    l(0,219+24*d,8*k,219+6*d,steel[6]);l(8*k,219+6*d,33*k,219,steel[6])
    l(0,219+20*d,5*k,219+4*d,blue[3]);l(5*k,219+4*d,27*k,219,blue[3])
    for(let j=0;j<4;j++)l(151*k+j*5*k,219+141*d,155*k+j*5*k,219+136*d,gold[3])
  }
  return finish(false)
}
