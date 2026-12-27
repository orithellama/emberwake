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
  function palace(){
    const r=realm&3
    const tile=[
      [0x181930,0x19274a,0x22446c,0x206984,0x1b9e9f,0x59d4be,0xb4fff1],
      [0x251327,0x4a193b,0x7a213e,0xab293c,0xe44a38,0xff8651,0xffcf81],
      [0x182340,0x21315d,0x405694,0x537fc1,0x78b7dc,0xb1e5ee,0xf6fff2],
      [0x1a1532,0x351e52,0x533378,0x754898,0xa362bb,0xdc93da,0xffdfef]
    ][r]
    const wall=[stone,[0x251629,0x472039,0x69334b,0x965257,0xc97d62,0xf5b775,0xffe5a5],
      [0x282146,0x403860,0x655a83,0x9686ad,0xccbfcd,0xf5e5d6,0xffffee],
      [0x201530,0x342341,0x523662,0x795383,0xb17e9f,0xe5aead,0xffeabc]][r]
    const silk=[wine,blue,wine,blue][r]
    const sides=[-1,1]

    function masonry(x,y,a,h){
      b(x-a,y,2*a+1,h,ink)
      for(let j=1;j<h;j++){
        const row=floor(j/4),w=j%4
        for(let i=1-a;i<a;i++){
          const k=i+101+row%2*4, joint=k%9
          const n=(floor(k/9)*17+row*31+abs(x))%13
          let shade=i>0.68*a?2:i>0.36*a?3:4
          if(n<2)shade--
          if(w===0||joint===0)shade--
          if((w===3&&joint<5)||i===1-a)shade++
          if(j>h-5||j<4)shade--
          p(x+i,y+j,wall[Math.max(0,shade)])
        }
      }
    }
    function trim(x,y,a){
      band(x,y,a)
      b(x-a+1,y-1,2*a-1,1,wall[1])
      for(let i=-a+3;i<a-1;i+=5){
        b(x+i,y-2,3,2,wall[1]);b(x+i,y-1,2,1,wall[4])
      }
    }
    function glass(x,y,h){
      arch(x,y,5,h,wall[5]);arch(x,y,4,h-1,wall[1]);arch(x,y+1,3,h-3,ink)
      arch(x,y+2,2,h-5,gold[2]);b(x-2,y+2,5,h-8,gold[4])
      b(x-2,y+3,1,h-10,gold[6]);b(x+1,y+2,1,h-9,gold[5])
      b(x,y+1,1,h-5,wall[1]);b(x-3,y+h-7,7,1,wall[1])
      p(x,y+h-5,gold[6]);b(x-5,y,11,1,ink);b(x-5,y+1,11,1,wall[5])
    }
    // Overlapping rows of glazed scales. A curved or pointed profile
    // changes the roofline without changing the direction of sunlight.
    function roof(x,y,a,h,roundTop){
      const ribs=roundTop?[-1,-.68,-.18,.38,.78,1]:[-1,-.44,.37,1]
      for(let j=0;j<=h;j++){
        const t=j/h,k=round(a*(roundTop?sqrt(1-t*t):1-t)*(1-.23*t))
        for(let i=-k;i<=k;i++){
          const u=i/(k||1),v=(i+100+floor(j/4)%2*3)%6
          let shade=u<-.8?3:u<-.3?5:u<.15?4:u<.68?3:2
          if(j%4===0||v===0)shade--
          if(j%4===1&&(v===1||v===5))shade--
          if(j%4===3&&v===2&&j<h-3)shade++
          p(x+i,y+j,tile[shade])
        }
        for(const d of ribs){
          const u=x+round(d*k)
          p(u,y+j,ink);p(u+1,y+j,gold[d<0?4:2])
          if(roundTop)p(u+2,y+j,gold[d<0?5:3])
        }
      }
      trim(x,y-3,a+1)
      for(let i=5-a;i<a;i+=7){p(x+i,y+1,gold[5]);p(x+i,y,gold[3])}
      b(x-1,y+h-1,3,5,gold[2]);o(x,y+h+2,2,2,gold[4]);p(x-1,y+h+3,white)
    }
    function pennant(x,y){
      b(x-1,y,3,17,ink);b(x,y,1,17,gold[4])
      for(let k=0;k<16;k++){
        const a=round(1.5*sin(k*.4-f*1.57)*k/15)
        const cut=k<10?0:floor((k-9)/2)
        const h=y+15+a
        b(x+k+1,h-8+cut,1,9-2*cut,silk[1])
        b(x+k+1,h-7+cut,1,7-2*cut,silk[k<4?3:k<9?4:2])
        p(x+k+1,h-cut,gold[4]);p(x+k+1,h-8+cut,gold[3])
      }
      star(x+5,y+11,1,gold[5]);o(x,y+17,1,1,gold[5])
    }
    function banner(x){
      for(let j=0;j<28;j++){
        const u=x+round(j/24*sin(f*1.57+j*.28)),a=Math.min(5,28-j)
        b(u-a,46-j,a*2+1,1,gold[3]);b(u-a+1,46-j,a*2-1,1,silk[2])
        b(u-a+1,46-j,a,1,silk[3]);p(u-a+1,46-j,silk[4])
      }
      star(x,36,3,gold[5]);p(x,30,gold[5]);band(x,46,7)
    }
    function brazier(x){
      column(x,4,3,12,wall);band(x,13,5)
      for(let k=0;k<7;k++){
        const u=x+round(k*.24*sin(f*1.57+k*.4+x))
        o(u,18+k,k>3?1:3,k>3?1:2,wine[3])
        if(k<5)o(u,18+k,1,1,gold[4])
      }
      b(x-1,18,3,3,gold[6]);p(x+wave,27+pulse,gold[5])
    }
    // A broken eclipse behind the lantern crowns the royal observatory.
    for(let i=0;i<240;i++){
      const a=i*Math.PI/120
      if(i%30>26)continue
      const x=round(cos(a)*35),y=91+round(sin(a)*31)
      o(x,y,1,1,gold[2]);p(x,y,gold[5])
      if(i%30===15)star(x,y,2,gold[5])
    }
    for(const d of sides){
      const x=d*31
      masonry(x,38,9,42);glass(x,61,15);roof(x,80,11,17,false)
      star(x,102,2+(f===(d>0?1:3)?1:0),gold[4])
    }
    masonry(0,11,61,43)
    trim(0,11,63);trim(0,51,62)
    for(let x=-58;x<=58;x+=8){
      b(x-3,55,7,5,wall[2]);b(x-3,57,6,3,wall[4]);b(x-3,60,7,1,wall[5])
    }
    for(const d of sides){
      const x=d*53
      masonry(x,7,15,50)
      for(const u of [-5,5])glass(x+u,28,20)
      for(const u of [-12,12])column(x+u,10,2,41,wall)
      trim(x,6,16);trim(x,21,16);trim(x,49,16)
      roof(x,57,16,23,false);pennant(x,82)
      // Box hedges grow in raised stone beds below the windows.
      for(let i=-11;i<=11;i+=4){
        const h=11+(i*i%5)
        o(x+i,h,4,4,0x162739);o(x+i,h+1,3,3,0x1a5951)
        o(x+i-1,h+2,2,1,0x419969);p(x+i,h+3,0xa7d678)
        if(i%3){o(x+i,h,1,1,silk[4]);p(x+i,h+1,gold[5])}
      }
      b(x-14,6,29,4,wall[1]);b(x-14,9,29,1,wall[5])
      for(let i=-13;i<=12;i+=5)b(x+i,7,4,2,wall[3])
      banner(d*33)
    }
    masonry(0,40,25,36)
    for(const x of [-18,-6,6,18])glass(x,54,18)
    roof(0,78,27,30,true)
    b(-1,110,3,7,gold[3]);star(0,117,4+pulse,gold[4])
    // The gatehouse projects in front of the gallery and its windows.
    masonry(0,8,26,42)
    tri(0,48,30,17,ink);tri(0,49,28,14,gold[3]);tri(0,49,24,12,tile[1])
    for(const d of sides){
      const x=d*21
      l(d*29,49,0,65,gold[5]);l(d*26,49,0,63,gold[3])
      column(x,10,4,36,wall);trim(x,10,5);trim(x,41,5)
      b(x-1,15,1,25,wall[3]);b(x+1,15,1,25,wall[5])
    }
    trim(0,45,28)
    arch(0,9,17,34,wall[5]);arch(0,9,16,33,wall[2])
    arch(0,9,14,31,ink);arch(0,9,12,29,gold[4]);arch(0,9,11,28,wine[1])
    for(let j=0;j<27;j++){
      const a=j<17?10:round(sqrt(100-(j-17)**2))
      for(let i=-a;i<=a;i++){
        const n=(i+12)%4
        p(i,10+j,i===0?ink:n===0?wine[1]:n===1?wine[3]:wine[2])
      }
    }
    for(const d of sides){
      for(const h of [14,24]){
        b(d*7-4,h,9,2,ink);b(d*7-4,h+1,9,1,gold[2]);p(d*6,h+1,gold[4])
      }
      l(0,26,d*6,30,gold[3]);l(d*6,30,0,34,gold[4])
      gem(3*d,19,1,gold[4])
      brazier(d*26)
    }
    star(0,30,1,gold[6])
    for(let k=0;k<4;k++){
      const a=23-2*k
      b(-a,1+k*2,2*a+1,2,wall[2]);b(-a,2+k*2,2*a+1,1,wall[5])
      b(-11,1+k*2,23,2,gold[4]);b(-10,1+k*2,21,2,silk[2+k%2])
    }
    // A three-point gold crown set in a midnight-blue enamel roundel.
    o(0,53,11,11,ink);o(0,53,10,10,gold[3]);o(0,54,10,9,gold[5]);o(0,53,9,9,blue[1])
    for(let i=-6;i<=6;i++){
      const h=abs(i)>3?abs(i)-2:5-abs(i)
      b(i,50,1,h+4,gold[i<1?4:3]);p(i,54+h,gold[6])
    }
    for(const d of [-1,0,1])o(d*6,d?58:60,1,1,gold[5])
    b(-6,49,13,1,ink);b(-5,48,11,1,gold[4]);gem(0,53,1,wine[4])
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
    const v=variant&3
    const glass=[
      [0x111c3e,0x17325a,0x1c5277,0x147d9b,0x31c3c5,0xbefff9],
      [0x24193f,0x382255,0x5a2a68,0x99418e,0xe465a5,0xffdeef],
      [0x291d40,0x47294f,0x77395a,0xb45c48,0xf2904a,0xfff0be],
      [0x1e1839,0x302356,0x483385,0x704bb1,0x9977ef,0xefe4ff]
    ][(variant+realm)&3]
    function mast(x,y,n){
      b(x-1,y,3,n,ink);b(x,y,1,n,metal[4])
      b(x-1,y+3,3,3,metal[3]);p(x-1,y+5,metal[5])
      star(x,y+n,1+(f===2?1:0),neon)
    }
    // Curtain walls taper around a dark spine between the ceramic ribs.
    // The glazing reflects a diagonal skyline across successive floors.
    function blade(x,y,a,h,lean,tip){
      for(let j=0;j<=h;j++){
        const t=j/h,u=x+round(lean*t*t),k=round(a+(tip-a)*t*t)
        const row=floor(j/5)
        b(u-k,y+j,2*k+1,1,ink)
        for(let i=2-k;i<=k-2;i++){
          const d=i/k,split=(i+a+20)%4
          const reflection=d>-1+t*1.4&&d<-.58+t*1.4
          const lamp=(row*41+floor((i+21)/4)*13+v*7+abs(x))%23
          let c=d>.26?glass[0]:d<-.55?glass[2]:glass[1]
          if(j%5===0)c=ink
          else if(split===0)c=metal[1]
          else if(j%5<=2&&lamp<5)c=lamp<2?glass[4]:glass[3]
          else if(reflection)c=d>.26?glass[2]:glass[3]
          p(u+i,y+j,c)
        }
        p(u-k+1,y+j,metal[5]);p(u-k+2,y+j,metal[3]);p(u+k-1,y+j,metal[2])
        if(k>6){
          p(u-k+3,y+j,j%16<2?metal[2]:neon)
          p(u+k-2,y+j,j%16<2?metal[2]:glass[3])
          p(u+round(k*.34),y+j,metal[2])
        }
        if(j>h-4){
          b(u-k+1,y+j,2*k-1,1,j===h?metal[5]:j===h-2?glass[3]:metal[2])
        }
      }
    }
    function deck(x,y,a){
      o(x,y,a,5,ink);o(x,y+1,a-1,4,metal[2]);o(x,y+2,a-2,3,metal[4])
      b(x-a+3,y,2*a-5,2,ink);b(x-a+4,y+1,2*a-7,1,neon)
      b(x-a+5,y+4,a-4,1,metal[5])
      for(let i=3-a;i<a-1;i+=6)p(x+i,y-2,metal[4])
      b(x-6+4*f,y+1,3,1,white)
    }
    function orbit(x,y,a,front){
      for(let i=0;i<2*a+1;i++){
        const u=i-a,k=sqrt(1-(u/a)**2)
        const t=y+round(u*.17+(front?-1:1)*8*k)
        b(x+u,t-2,1,5,ink);b(x+u,t-1,1,3,metal[front?3:2])
        p(x+u,t+1,metal[5]);p(x+u,t,front?neon:glass[3])
        if(front&&(i+3*f)%16<2)p(x+u,t,white)
      }
    }
    function fin(x,y,h,d){
      // Curved white armour flares over a recessed light channel.
      for(let j=0;j<h;j++){
        const t=j/h,u=x+d*round(9*t*t),w=round(6*(1-t*t))
        b(u-w,y+j,w*2+1,1,ink)
        if(w<1)continue
        b(u-w+1,y+j,w*2-1,1,metal[2])
        b(u-w+1,y+j,w,1,metal[d<0?4:3])
        p(u-w+1,y+j,metal[5])
        if(w>2)p(u+(w-2)*d,y+j,j%12?neon:ink)
      }
    }
    if(v===0){
      // A transit loop winds around the customs needle.
      orbit(0,63,34,false)
      blade(-24,14,9,34,-3,5);blade(24,14,9,29,3,5)
      mast(-27,48,9);mast(27,43,8)
      blade(0,12,19,82,0,7);mast(0,94,16)
      deck(0,86,14);deck(0,92,10)
      fin(-11,14,40,1);fin(11,14,40,-1)
      orbit(0,63,34,true)
    }else if(v===1){
      // Two outward-curving towers frame a suspended energy crystal.
      blade(0,14,15,42,0,11)
      for(const d of [-1,1]){
        blade(21*d,14,12,73,3*d,5)
        mast(24*d,87,11)
        fin(12*d,24,71,d)
        deck(24*d,77,10)
      }
      deck(0,50,26)
      for(let i=-17;i<=17;i++){
        const k=round((17-abs(i))*.52)
        const y=81+wave+i
        b(-k,y,2*k+1,1,ink)
        if(k<1)continue
        b(1-k,y,2*k-1,1,glass[3])
        b(1-k,y,k,1,neon)
        p(1-k,y,glass[5]);p(k-1,y,glass[4])
      }
      star(0,81+wave,3,white)
      for(let i=0;i<4;i++)b(-3+i,55+i*2,7-2*i,1,i===f?white:neon)
      star(0,106,1+pulse,neon)
    }else if(v===2){
      // The planetarium rests above three stacked observation decks.
      for(const d of [-1,1]){
        blade(24*d,12,10,40,3*d,5)
        mast(27*d,52,21)
      }
      blade(0,13,18,68,0,8)
      for(let i=0;i<3;i++)deck(0,35+i*17,30-i*4)
      o(0,87,16,17,ink);o(0,88,15,16,metal[4]);o(0,88,14,15,glass[1])
      o(-2,90,12,12,glass[2]);o(-4,92,9,9,glass[3])
      for(let i=-1;i<=1;i++){
        for(let j=-8;j<=14;j++)p(i*round(8*sqrt(1-(j/15)**2)),88+j,metal[2])
      }
      for(let j=0;j<4;j++)b(-9+j,94+j,3,1,glass[5])
      b(-14,87,29,1,neon);star(-5,93,2,white)
      deck(0,77,20);mast(0,103,7)
    }else{
      // Staggered blades step up to the eastern communications mast.
      for(let i=0;i<3;i++){
        const x=-24+22*i,h=42+i*21
        blade(x,14,12,h,5,7)
        deck(x+4,7+h,11)
        for(let j=0;j<20;j++)b(x-8+j,14+h,1,round(j*.55),j%4?glass[1]:metal[3])
        l(x-8,14+h,x+12,14+h+11,metal[5])
        l(x-8,13+h,x+12,13+h+11,neon)
        b(x+11,13+h,2,11,metal[4])
        mast(x+5,21+h,5)
      }
      fin(-9,16,42,1);fin(10,15,64,1)
      orbit(-1,42,37,true)
    }
    // Recessed airlock on a common pressure plinth. A lit threshold keeps
    // the base legible against the moon's silver pavement.
    for(let j=0;j<20;j++){
      const a=36-Math.max(0,5-j,j-13)
      b(-a,3+j,2*a+1,1,ink)
      if(j===0||j===19)continue
      b(1-a,3+j,2*a-1,1,metal[j<4?2:j===18?5:j>15?3:1])
      if(j===15)b(2-a,3+j,2*a-3,1,neon)
    }
    for(const d of [-1,1]){
      const x=23*d
      b(x-7,9,15,7,ink);b(x-6,10,13,5,glass[2]);b(x-6,13,13,2,glass[4])
      for(let k=-4;k<=4;k+=4)b(x+k,9,1,7,metal[1])
      for(let j=0;j<4;j++)l(x-5+j*3,6,x-4+j*3,7,j===f?white:neon)
      for(let j=0;j<4;j++)l(d*(12+j),4,d*(8+j),21,metal[5-j])
      l(d*31,9,d*30,15,metal[4])
    }
    b(-9,1,19,16,ink);b(-7,2,15,13,glass[2]);b(-7,13,15,2,glass[4])
    b(-1,2,3,13,ink);b(0,3,1,10,neon)
    for(let i=0;i<3;i++)b(i-12,1+i,25-2*i,1,metal[i%2?2:5])
    o(0,21,7,7,ink);o(0,21,6,6,metal[4]);o(0,21,5,5,glass[0]);star(0,21,3,neon)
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
