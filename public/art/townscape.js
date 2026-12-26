// North-facing light on a bottom-centred grid. Heights are measured up from
// the pavement. Colour ramps run from deep shadow to the specular edge.
const sizes={
  inn:[89,94],forge:[87,81],chapel:[79,96],library:[91,94],bakery:[83,78],guild:[91,96],
  fountain:[53,49],lantern:[19,39],wagon:[45,34],well:[35,38],garden:[45,23],bench:[33,17],
  awning:[43,31],banner:[20,39],fence:[45,17],hay:[30,20],crates:[31,25],flowers:[24,15],
  statue:[29,42],gate:[83,66]
}
const ink=0x221730,cream=0xfff7ce
const wood=[0x382038,0x603048,0x924459,0xc96a55,0xed9b62,0xffcf81]
const stone=[0x35223f,0x59405b,0x876078,0xb58089,0xe5a886,0xffdfa8]
const gold=[0x71304a,0xab4242,0xdf703b,0xffad39,0xffde73,cream]
const cloth=[0x582042,0x962044,0xca3043,0xf45349,0xff8a59,0xffeb9b]
const jade=[0x242141,0x353964,0x236582,0x1e989d,0x52d4b8,0xcaffda]
const amethyst=[0x27193e,0x493060,0x684088,0x9162b4,0xd18ddd,0xffdfd2]
const slate=[0x28213e,0x41315b,0x514778,0x766999,0xb3a3b8,0xffdda8]
const sea=[0x27355d,0x274c79,0x287a95,0x2cc4c1,0x86ffe2,0xf0ffff]
const plants=[0x14253b,0x1d4055,0x2d756e,0x4caa7b,0xa0e28a,0xffea92]

export function townscape(kind,realm=0,variant=0,frame=0){
  const [w,h]=sizes[kind],mid=w>>1, pixels=new Uint32Array(w*h)
  const f=frame&3, wave=[0,1,0,-1][f],r=realm%4,v=variant&3
  const tiles=[jade,cloth,slate,amethyst][r], flag=[cloth,gold,jade,amethyst][r]
  const stonework=r===3?slate:stone
  const {round,sin,cos,floor}=Math
  let seed=8735+variant*1234
  function roll(n){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return floor(n*seed/4294967296)
  }
  function p(x,y,c){
    x+=mid;y=h-1-y
    if(x>=0&&x<w&&y>=0&&y<h)pixels[y*w+x]=c
  }
  function b(x,y,width,height,c){
    for(let i=0;i<height;i++)for(let j=0;j<width;j++)p(x+j,y+i,c)
  }
  function l(x,y,u,t,c){
    const n=Math.max(Math.abs(x-u),Math.abs(y-t),1)
    for(let i=0;i<=n;i++)p(round(x+(u-x)*i/n),round(y+(t-y)*i/n),c)
  }
  function oval(x,y,a,d,c){
    for(let j=-d;j<=d;j++){
      const n=floor((a+.5)*Math.sqrt(1-(j/(d+.5))**2))
      b(x-n,y+j,n*2+1,1,c)
    }
  }
  function bar(x,y,width,pal=wood){
    b(x,y,width,4,ink);b(x+1,y+1,width-2,2,pal[2]);b(x+1,y+3,width-2,1,pal[4])
    b(x+1,y+2,2,1,pal[3]);p(x+2,y+2,pal[5]);p(x+width-3,y+2,pal[5])
  }
  function post(x,y,height,pal=wood){
    b(x-2,y,5,height,ink);b(x-1,y,3,height,pal[1]);b(x-1,y,1,height,pal[3])
    b(x-2,y+2,5,1,pal[4]);p(x-1,y+4,pal[5])
  }
  function wall(x,y,a,height,pal=stonework){
    b(x-a,y,a*2+1,height,ink)
    for(let j=1;j<height;j+=4){
      const size=Math.min(height-j,4)
      b(x-a+1,y+j,2*a-1,size,pal[2])
      for(let i=-a+1-(j%8===1?0:4);i<a;i+=9){
        const left=Math.max(i,1-a),right=Math.min(i+7,a-1)
        const shade=(i<a*.56?4:3)-(roll(5)===0?1:0)
        b(x+left,y+j+1,right-left+1,size-1,pal[shade])
        b(x+left,y+j+size-1,Math.min(4,right-left+1),1,pal[shade+1])
      }
    }
    bar(x-a-1,y,2*a+3,pal)
  }
  function arch(x,y,a,height,c){
    b(x-a,y,2*a+1,height-a,c)
    oval(x,y+height-a,a,a,c)
  }
  function windowAt(x,y,a=4,height=12){
    arch(x,y,a+1,height+1,ink);arch(x,y+1,a,height-1,wood[2])
    arch(x,y+2,a-1,height-3,gold[2])
    b(x-a+1,y+2,2*a-1,height-a-2,gold[4])
    b(x-a+1,y+3,a-1,3,cream)
    b(x,y+1,1,height-1,wood[0]);b(x-a,y+height-a-2,2*a+1,1,wood[0])
    bar(x-a-2,y-2,a*2+5)
  }
  function door(x,y=1,a=7,height=22){
    arch(x,y,a+2,height+2,ink);arch(x,y,a+1,height+1,wood[3])
    arch(x,y,a,height,ink);arch(x,y+1,a-1,height-2,wood[1])
    for(let i=1-a;i<a;i+=3)b(x+i,y+1,2,height-a-2,wood[2])
    oval(x,y+height-a,a-2,a-2,gold[3]);b(x-a,y+height-2*a,2*a+1,a,wood[1])
    b(x,y+height-a,1,a-1,wood[1]);b(x-a,y+height-a,2*a+1,1,ink)
    b(x,y+1,1,height-a,ink)
    for(const d of [-1,1]){
      for(const j of [3,11])b(x+d*(a-2)-2,y+j,5,2,ink)
      p(x+d*2,y+7,cream);p(x+d*2,y+6,gold[3])
    }
    bar(x-a-3,y-1,a*2+7,stonework)
  }
  // Each shingle has a lit upper lip, a dark joint and a staggered scallop.
  // A steep concave edge turns the same roof profile into a pointed turret.
  function roof(x,y,a,height,top=0,pal=tiles,curve=.32){
    b(x-a,y-2,2*a+1,3,ink)
    bar(x-a+2,y-3,2*a-3)
    const span=j=>top+round((a-top)*(1-j/height)*(1-curve*j/height))
    for(let j=0;j<=height;j++){
      const d=span(j), row=floor(j/5)
      for(let i=-d;i<=d;i++){
        const s=i+100+(row%2)*4, split=s%8
        let key=i<-d*.45?4:i<d*.45?3:2
        if((floor(s/8)*37+row*13+v)%11<2)key--
        if(split===0||j%5===0)key--
        if(j%5===1&&(split===1||split===7))key--
        if(j%5===2&&split>=2&&split<=4)key++
        p(x+i,y+j,pal[Math.max(0,key)])
      }
      p(x-d,y+j,ink);p(x+d,y+j,ink)
      if(d>1){p(x-d+1,y+j,pal[5]);p(x+d-1,y+j,pal[1])}
    }
    if(top)bar(x-top-1,y+height-1,top*2+3,pal)
    for(const k of [-1,1]){
      l(x+k*(a-4),y,x+k*a,y+2,gold[3])
      p(x+k*a,y+3,gold[5])
      p(x+k*(a-2),y-1,gold[4])
    }
  }
  function peak(x,y){
    b(x,y,1,8,gold[2]);oval(x,y+3,2,2,gold[1]);oval(x,y+4,1,1,gold[4]);p(x,y+5,cream)
  }
  function gable(x,y,a,height,pal=tiles){
    for(let j=0;j<=height;j++){
      const n=round(a*(1-j/height))
      b(x-n,y+j,n*2+1,1,j<height*.55?stone[4]:stone[3])
      for(const d of [-1,1]){
        const u=x+d*n
        b(u-3,y+j,7,1,ink);b(u-2,y+j,5,1,d===1?pal[2]:pal[3]);p(u+d*2,y+j,pal[4])
      }
    }
    post(x,y,height-3);bar(x-a,y-1,2*a+1)
    windowAt(x,y+2,4,11);peak(x,y+height-1)
  }
  function pennant(x,y,span=15,height=10,pal=flag){
    b(x-1,y-12,3,15,ink);b(x,y-12,1,15,gold[3]);oval(x,y+2,1,1,gold[4])
    for(let i=1;i<=span;i++){
      const u=x+i,t=y+round(sin(i*.32+f*1.57)*i/span*2)
      const cut=Math.max(0,6-span+i)
      b(u,t-height,1,height+1,pal[1])
      b(u,t-height+1,1,height-1,pal[3])
      if(cut)b(u,t-floor(height/2)-floor(cut/2),1,cut,0)
      p(u,t,pal[5]);if(i===3)b(u,t-height,1,height,pal[4])
    }
  }
  function chimney(x,y,height,a=5){
    wall(x,y,a,height,slate);bar(x-a-2,y+height-2,2*a+5,stone)
    b(x-a,y+height+1,2*a+1,1,ink)
    for(let i=0;i<3;i++){
      const j=(4*i+f)%12,u=x+round(j*j*.043+sin(j*.8)),t=y+height+5+j
      oval(u,t,j>8?1:2,1,slate[3]);b(u-1,t+1,2,1,slate[4])
    }
  }
  function bloom(x,y,width){
    for(let j=0;j<width*1.5;j++){
      const u=x+roll(width),t=y+roll(4)
      oval(u,t,2,1,plants[roll(3)+1]);p(u-1,t+1,plants[4])
      if(j%3===0){b(u-1,t+1,3,2,j%2?cloth[3]:gold[4]);p(u,t+2,cream)}
    }
    for(let i=1;i<width;i+=5){
      const u=x+i+wave,t=y+4+roll(2)
      b(u-1,t,3,1,cloth[3]);b(u,t-1,1,3,cloth[4]);p(u,t,gold[5])
    }
  }
  function ivy(x,y,n){
    for(let i=0;i<n;i++){
      const u=x+round(1.7*sin(i*.7))
      b(u-1,y-i,3,2,plants[1])
      if(i%3===0){
        const k=i%2?2:-2
        oval(u+k,y-i,2,1,plants[2]);b(u+k-1,y-i,2,1,plants[3]);p(u+k-1,y-i+1,plants[4])
      }
    }
  }
  function light(x,y){
    b(x-3,y-4,7,9,ink);b(x-2,y-3,5,7,gold[2]);b(x-1,y-3,3,6,gold[4])
    b(x-1,y-2,2,4+wave,cream);p(x+1,y+f-2,cream);b(x-4,y+3,9,1,wood[2]);b(x-2,y+4,5,1,gold[3])
    p(x,y+5,gold[5]);b(x-1,y-5,3,1,gold[3])
  }
  function canopy(x,y,a,pal=flag){
    for(let j=0;j<10;j++){
      const d=a-floor(j/2)
      for(let i=-d;i<=d;i++){
        const q=floor(4.5+i*4.5/(d+.5))
        p(x+i,y+j,q%2?j<2?stone[4]:cream:pal[j<2?2:j>7?4:3])
      }
    }
    for(let i=0;i<9;i++){
      const u=x-a+round((i+.5)*(a*2+1)/9)-1
      oval(u,y-1,floor(a/9),2,i%2?stone[4]:pal[2])
      b(u-1,y,3,1,i%2?cream:pal[4])
    }
    bar(x-a+3,y+9,a*2-5)
  }
  function emblem(x,y,type){
    oval(x,y-1,9,9,ink);oval(x,y,9,9,gold[1]);oval(x,y,8,8,gold[4]);oval(x,y,7,7,wood[0])
    if(type==='beer'){
      b(x+2,y-3,4,6,gold[4]);b(x+2,y-2,3,4,wood[0]);b(x-4,y-4,7,8,gold[2])
      b(x-3,y-4,2,8,gold[4]);b(x-4,y-5,7,1,cream)
      for(let i=-3;i<3;i+=2)oval(x+i,y+3+(i===-1?1:0),2,1,cream)
      b(x,y+1,1,3,cream)
    }else if(type==='anvil'){
      b(x-6,y+1,12,3,slate[4]);b(x-4,y,8,2,slate[3]);b(x-2,y-3,5,4,slate[3])
      b(x-4,y-4,9,2,slate[4]);b(x-6,y+3,12,1,cream)
    }else if(type==='book'){
      for(const d of [-1,1])for(let i=1;i<=5;i++){
        b(x+i*d,y-4+floor(i/3),1,8,gold[3]);b(x+i*d,y-3+floor(i/3),1,7,cream)
        if(i>1)p(x+i*d,y+1+floor(i/3),stone[3])
      }
    }else{
      oval(x,y,6,4,gold[2]);oval(x-1,y+1,5,3,gold[4])
      for(const i of [-4,-1,2])l(x+i,y+3,x+i+2,y,gold[2])
    }
    if(f===1){b(x-7,y+6,3,1,cream);b(x-6,y+5,1,3,cream)}
  }
  function storefront(a,height){
    wall(0,1,a,height)
    for(const x of [-a+1,-11,11,a-1])post(x,2,height)
    for(const d of [-1,1]){
      l(12*d,17,(a-1)*d,31,wood[1]);l(12*d,16,(a-1)*d,30,wood[2])
      windowAt(d*round((a+10)/2),9,6,15)
      bloom(d*round((a+10)/2)-6,6,13)
    }
    door(0);bar(-a-1,27,a*2+3)
  }
  function spire(x,y,a,height){
    wall(x,y,a,height)
    windowAt(x,y+height-15,3,11)
    roof(x,y+height,a+4,24,1,tiles,.65);peak(x,y+height+23)
  }
  function shield(x,y){
    for(let j=0;j<=17;j++){
      const a=Math.min(9,1+floor(j*1.2))
      b(x-a,y+j,2*a+1,1,gold[4])
      if(j>1&&j<17)b(x-a+1,y+j,2*a-1,1,flag[2])
      if(a>2)b(x-a+2,y+j,a-2,1,flag[3])
    }
    b(x-1,y+4,3,10,cream);b(x-4,y+10,9,2,cream);p(x,y+14,cream)
  }
  function flame(x,y){
    oval(x,y+3,6,4,cloth[2])
    for(let i=-4;i<=4;i++){
      const a=(i*3+f*2+16)%7
      b(x+i,y,1,4+a,gold[2]);b(x+i,y,1,3+floor(a/2),gold[4]);p(x+i,y+1,cream)
    }
    p(x+wave,y+12,gold[3]);p(x+3-wave,y+13+wave,gold[4])
  }
  function wheel(x,y){
    oval(x,y,6,6,ink);oval(x,y,5,5,wood[3]);oval(x,y,4,4,wood[0])
    for(let i=0;i<8;i++)l(x,y,x+round(cos(i*.785)*4),y+round(sin(i*.785)*4),wood[2])
    oval(x,y,2,2,ink);oval(x,y,1,1,gold[3]);p(x,y+1,gold[5])
  }
  function balcony(x,y,a,pal){
    // Brackets, turned balusters and a cloth draped over the railing.
    for(const d of [-1,1]){
      const u=x+d*(a-3)
      l(u,y-5,u-d*5,y,ink);l(u,y-4,u-d*4,y,wood[3])
      post(u,y,10);oval(u,y+10,1,1,gold[3]);p(u,y+11,cream)
    }
    for(let i=x-a+6;i<x+a-3;i+=4){
      b(i,y+2,2,6,wood[0]);b(i,y+3,1,4,wood[3]);p(i,y+5,gold[4])
    }
    bar(x-a,y,a*2+1);bar(x-a+1,y+7,a*2-1)
    for(let i=-4;i<=4;i++){
      const t=y-2+Math.abs(i)
      b(x+i,t,1,y+11-t,pal[Math.abs(i)===4?1:3])
      p(x+i,t+1,gold[4]);p(x+i,y+10,pal[4])
    }
    oval(x,y+6,2,2,gold[4]);oval(x,y+6,1,1,pal[1]);p(x,y+6,cream)
  }
  function pickets(x,y,n){
    for(let i=0;i<n;i++){
      const u=x+i*5,t=y+7+i%2
      b(u-2,y,5,t-y,ink);b(u-1,y+1,3,t-y-1,wood[2]);b(u-1,y+1,1,t-y-1,wood[4])
      b(u-1,t,3,1,wood[4]);p(u,t+1,wood[5])
      p(u,t-2,ink)
    }
    b(x-2,y+2,5*n,2,wood[1]);b(x-2,y+3,5*n,1,wood[3])
  }
  switch(kind){
    case 'inn':
      chimney(24,49,26)
      storefront(34,33)
      wall(0,32,35,20);bar(-36,31,73)
      for(const x of [-33,-17,0,17,33])post(x,33,19)
      for(const x of [-25,-9,9,25])windowAt(x,35,4,12)
      roof(0,50,41,23,23)
      gable(-10,48,21,36)
      roof(-11,27,30,7,24)
      balcony(-11,30,24,flag);bloom(-31,40,11);bloom(-3,40,11)
      for(const d of [-1,1]){
        pickets(d*32-8,0,4)
        bloom(d*33-4,7,9)
      }
      bar(16,42,26);b(28,37,1,6,ink);b(35,37,1,6,ink)
      emblem(31,30,'beer');light(11,17);ivy(-33,25,11)
      break
    case 'forge':
      chimney(-12,39,22);chimney(23,23,39,8)
      wall(-11,1,24,33,slate);roof(-12,31,29,17,17,cloth)
      for(let x=-32;x<=7;x+=13)post(x,3,28)
      door(-6,1,7,21);windowAt(-24,11,5,11)
      wall(23,1,14,30,slate)
      for(let i=0;i<9;i++)b(9+floor(i*.7),31+i,29-2*floor(i*.7),1,slate[i%3===0?1:2])
      arch(23,4,12,22,wood[2]);arch(23,4,10,20,ink);arch(23,5,8,17,cloth[1])
      flame(23,7);bar(10,4,27,slate);b(14,7,19,1,gold[3])
      for(const x of [18,23,28])b(x,7,1,7,ink)
      bar(-40,35,26);b(-33,27,1,9,ink);emblem(-31,23,'anvil')
      bar(-39,2,19);bar(-38,6,17);b(-34,10,8,3,slate[3]);b(-39,13,16,3,slate[4])
      b(-39,16,16,1,cream)
      break
    case 'chapel':
      for(const s of [-1,1])spire(s*27,1,7,31)
      wall(0,1,21,43);roof(0,41,26,17,11)
      wall(0,51,10,17);arch(0,51,6,14,ink)
      b(wave-3,55,7,6,gold[3]);b(wave-4,55,9,2,gold[4]);b(wave-2,57,2,5,cream)
      p(wave,54,gold[4]);b(0,61,1,4,gold[3])
      roof(0,67,15,20,1,tiles,.45);peak(0,86)
      for(let j=0;j<19;j++){
        const a=20-j
        b(-a,34+j,2*a+1,1,stone[4])
        for(const d of [-1,1])b(d*a-1,34+j,3,1,wood[1])
      }
      oval(0,38,12,12,ink);oval(0,38,11,11,gold[4]);oval(0,38,10,10,slate[1])
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4,x=round(7*cos(a)),y=38+round(7*sin(a))
        oval(x,y,2,2,i%2?amethyst[4]:sea[3]);p(x,y,i===2*f?cream:sea[4])
      }
      oval(0,38,4,4,gold[3]);oval(0,38,2,2,cream)
      for(const d of [-1,1]){post(d*19,3,35,stone);windowAt(d*15,9,3,16);bloom(d*29-6,4,12)}
      door(0,2,8,21);bar(-15,0,31,stone)
      break
    case 'library':
      storefront(33,40)
      wall(0,36,26,18)
      oval(0,54,24,26,ink)
      for(let j=0;j<=25;j++){
        const a=floor(23*Math.sqrt(1-(j/26)**2))
        for(let i=-a;i<=a;i++)p(i,j+54,amethyst[i<-.45*a?4:i<.45*a?3:i<.8*a?2:1])
        for(const i of [-a,-floor(a/2),floor(a/2),a])p(i,j+54,gold[3])
      }
      for(const x of [-15,0,15]){
        const y=x?62:68
        b(x-2,y,5,1,gold[4]);b(x,y-3,1,7,gold[4]);p(x,y,cream)
        p(x-3,y+3,cream);p(x+3,y-3,cream)
        if(f===x/15+1){b(x-4,y+3,3,1,cream);b(x-3,y+2,1,3,cream)}
      }
      for(let x=-19;x<=19;x+=2)p(x,57+(x%4===1?1:0),gold[4])
      bar(-27,52,55,gold);peak(0,80)
      oval(0,86,5,5,gold[4]);oval(2,88,4,4,0)
      for(const d of [-1,1])spire(30*d,1,9,38)
      for(const x of [-14,0,14])windowAt(x,35,4,13)
      roof(0,26,24,8,17,amethyst);emblem(0,32,'book')
      for(const d of [-1,1]){
        bar(16*d-6,33,13);bloom(16*d-5,36,11)
        ivy(21*d,34,8)
      }
      for(const d of [-1,1]){
        b(d*16-4,5,9,18,ink)
        for(let j=0;j<3;j++){
          for(let i=-4;i<=4;i+=2)b(d*16+i,6+j*6,1,3+roll(3),[cloth,sea,gold,amethyst][roll(4)][4])
          b(d*16-5,5+j*6,11,1,wood[3])
        }
      }
      ivy(-37,28,21);ivy(36,36,13)
      break
    case 'bakery':
      chimney(-24,34,25)
      storefront(32,34);roof(0,33,38,20,22,cloth)
      gable(6,34,18,29,cloth);emblem(6,44,'bread')
      canopy(0,22,35,cloth)
      for(const d of [-1,1]){
        bar(d*23-10,2,21);bar(d*23-10,6,21)
        for(const i of [-7,0,7]){oval(d*23+i,11,3,2,gold[2]);oval(d*23+i-1,12,2,1,gold[4]);p(d*23+i,13,cream)}
        const x=d*36
        b(x-4,1,9,6,ink);b(x-3,2,7,4,wood[3]);bar(x-5,5,11)
        bloom(x-3,9,7)
      }
      break
    case 'guild':
      wall(0,2,32,55)
      for(const i of [-1,1])pennant(i*27,72,14)
      for(const x of [-27,27]){
        wall(x,1,11,57)
        for(let j=0;j<2;j++)windowAt(x,13+22*j,4,13)
        balcony(x,29,12,flag)
        bar(x-13,55,27,stone)
        for(let i=-10;i<=10;i+=8)wall(x+i,58,3,6)
      }
      roof(0,50,22,28,8)
      pennant(0,90,19);post(0,78,13)
      wall(0,1,17,48)
      for(const d of [-1,1]){
        post(d*15,2,47,stone);b(d*13-2,22,5,24,flag[2]);b(d*13-1,23,3,23,flag[3])
        light(d*13,14)
      }
      bar(-19,48,39,stone);shield(0,31);door(0,1,9,26)
      break
    case 'fountain':
      for(let j=0;j<7;j++)oval(0,8+j,24,7,stonework[j===6?5:j>3?3:j>1?2:1])
      oval(0,14,22,6,stonework[1]);oval(0,13,21,5,sea[2]);oval(0,12,19,4,sea[3])
      for(let i=0;i<16;i++){
        const x=roll(34)-17,y=11+roll(4)
        b(x,y,2,1,sea[(i+f)%4===0?5:4])
      }
      oval(0,14,8,3,stonework[1]);post(0,14,12,stonework);bar(-6,15,13,stonework)
      for(let i=0;i<=6;i++)oval(0,22+i,5+i,3,stonework[i===6?5:i>2?3:2])
      oval(0,28,10,2,sea[3]);post(0,28,8,stonework)
      oval(0,36,5,4,gold[2]);oval(-1,37,3,3,gold[4]);p(-2,38,cream)
      for(const d of [-1,1]){
        for(let i=0;i<=16;i++){
          const x=d*(10+round(Math.sqrt(2*i))),y=29-i
          b(x-1,y,3,1,sea[3]);p(x,y,sea[(i+f)%4?4:5])
        }
        for(let i=0;i<=16;i++){
          const x=d*i,y=39+round(i*.95-i*i*.15)
          b(x,y,1,3,sea[3]);p(x,y+2,sea[(i+f)%4?4:5])
        }
        oval(d*16,13,4,1,sea[4]);p(d*19,15+wave,cream);p(d*13,16-wave,cream)
      }
      break
    case 'lantern':
      post(-4,1,32,slate);bar(-8,1,10,stone)
      l(-4,26,3,33,gold[2]);bar(-8,31,16,slate);b(4,26,1,6,ink)
      light(4,22);oval(-4,35,2,2,gold[3]);p(-5,36,cream)
      break
    case 'wagon':
      post(-13,10,14);post(13,10,14)
      for(let y=0;y<18;y++){
        const a=y<8?16:floor(16*Math.sqrt(1-((y-8)/10)**2))
        b(-a,12+y,2*a+1,1,cream)
      }
      b(-15,12,31,9,stone[4]);arch(-8,12,7,16,wood[0])
      for(let i=-1;i<=13;i+=6){b(i,14,2,15,cloth[2]);b(i,21,1,9,cloth[3])}
      bar(-19,7,37);bar(-18,11,35);bar(14,7,8)
      for(const x of [-11,10])wheel(x,7)
      light(-15,21)
      break
    case 'well':
      wall(0,1,12,10);oval(0,11,13,4,stone[5]);oval(0,11,11,3,stone[1]);oval(0,10,10,2,sea[2])
      for(const x of [-10,10])post(x,7,20)
      bar(-13,18,27);b(wave,11,1,11,wood[4])
      bar(wave-3,10,7);roof(0,25,16,9,7);ivy(-11,21,9)
      break
    case 'garden':
      pickets(-19,12,9)
      for(let y=2;y<=14;y+=6){
        bar(-21,y,42)
        for(let i=-17;i<18;i+=7){
          oval(i,y+3,3,2,plants[2]);oval(i-1,y+4,2,1,plants[4]);oval(i+1,y+4,2,2,(v+roll(5))%2?gold[3]:cloth[3]);p(i,y+5,cream)
          l(i+1,y+6,i+wave,y+7,plants[3])
        }
      }
      break
    case 'bench':
      for(const x of [-12,12])post(x,1,13)
      bar(-15,10,31);bar(-15,5,31)
      break
    case 'awning':
      for(const x of [-16,16])post(x,1,24)
      bar(-19,1,39);bar(-19,5,39)
      for(let i=-15;i<=15;i+=3)oval(i,10+roll(2),2,2,[plants,gold,cloth][roll(3)][4])
      canopy(0,16,20)
      break
    case 'banner':
      post(-6,1,33);bar(-9,1,9,stone);pennant(-6,34,14,16)
      break
    case 'fence':
      if(v%2)pickets(-19,3,9)
      bar(-21,4,43);bar(-21,9,43)
      for(const i of [-17,0,17]){post(i,1,13);p(i,14,wood[4])}
      if(v!==2)bloom(v===1?7:-19,2,12)
      break
    case 'hay':
      for(const [x,y,a] of [[-5,6,8],[6,5,7],[0,13,6]]){
        oval(x,y,a,4,gold[1]);oval(x,y+1,a-1,3,gold[3])
        for(let i=0;i<10;i++)b(x+roll(2*a-4)-a+2,y+roll(5)-1,2,1,gold[4])
        for(const d of [-1,1])b(x+d*3,y-3,1,8,wood[2])
      }
      break
    case 'crates':
      for(const [x,y] of [[-8,1],[6,1],[-3,12]]){
        b(x-6,y,13,11,ink);b(x-5,y+1,11,9,wood[2])
        for(const d of [-1,1])l(x+d*5,y+1,x-d*5,y+9,wood[4])
        b(x-5,y+9,11,1,wood[5]);p(x-5,y+1,gold[4])
      }
      break
    case 'flowers':
      oval(0,4,9,3,plants[1]);bloom(-9,5,18)
      break
    case 'statue':
      wall(0,1,10,9);bar(-12,8,25,stone)
      for(const d of [-1,1])for(let i=0;i<10;i++){
        b(d*(i+3),21+i,1,11-floor(i/3),slate[2]);p(d*(i+3),31+i-floor(i/3),slate[5])
      }
      for(let y=0;y<15;y++){
        const a=7-floor(y/3)
        b(-a,12+y,2*a+1,1,slate[3]);b(-a,12+y,2,1,slate[4]);p(1,12+y,slate[2])
      }
      oval(0,30,5,6,slate[3]);oval(-1,31,4,5,slate[4]);b(-3,30,2,1,slate[1]);p(1,30,slate[1])
      oval(0,38,7,1,gold[4]);b(-3,21,7,3,gold[3]);p(wave,23,cream)
      break
    case 'gate':
      for(const d of [-1,1]){
        wall(d*28,1,10,43)
        windowAt(d*28,23,4,12)
        roof(d*28,42,12,18,2)
        light(d*28,13)
      }
      wall(0,33,18,11);bar(-22,43,45,stone)
      for(let i=-15;i<16;i+=10)wall(i,46,3,6)
      shield(0,35)
      break
  }
  // One-pixel exterior contour, without thickening the internal detailing.
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const g=canvas.getContext('2d'),image=g.createImageData(w,h),data=image.data
  for(let i=0;i<pixels.length;i++){
    let c=pixels[i]
    if(!c&&(pixels[i-w]||pixels[i+w]||i%w&&pixels[i-1]||i%w!==w-1&&pixels[i+1]))c=ink
    if(!c)continue
    data[i*4]=c>>16;data[i*4+1]=(c>>8)&255;data[i*4+2]=c&255;data[i*4+3]=255
  }
  g.putImageData(image,0,0)
  return canvas
}
