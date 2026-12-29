// Positional deck art. The origin is at the centre of the walkable floor.
// Hulls share the same six station anchors, but have their own livery, sky,
// deck insignia, upholstery, instrument lighting and reactor core.
const midnight=0x100e23,ink=0x1b1530,white=0xfbfff3
const steel=[0x262241,0x353156,0x504974,0x6a6694,0x8c8db6,0xc0c5de,0xe9eff5]
const brass=[0x491e3e,0x78324a,0xb4523e,0xec8741,0xffbc53,0xffe890,0xfff9cd]
const red=[0x3c1434,0x70203e,0x9b2b47,0xdf3e4d,0xff694e,0xffb870,0xffebad]
const aqua=[0x15223f,0x203c5a,0x206685,0x2698aa,0x33daca,0x9affe0,0xe6ffe9]
const ice=[0x192040,0x28385b,0x406a9a,0x6199c6,0x8ecfed,0xc0f4ff,0xf8fffd]
const jade=[0x112638,0x174655,0x17605b,0x178071,0x55c589,0x94edbc,0xd6ffd7]
const plasma=[0x261430,0x59183e,0x912451,0xd51e62,0xff467e,0xff9aab,0xffe5cf]
const suits=[
  {shell:[0x35223d,0x644059,0x9c626b,0xcd8980,0xf6b89a,0xffe4bd,0xfffbe0], trim:red,light:aqua,
    floor:[0x342b4c,0x41385e,0x524968,0x5c5273,0x665c7d,0x827795,0xa9a2bb]},
  {shell:[0x151d3d,0x233d60,0x256783,0x329595,0x55c6ad,0x95ead0,0xdffff2],trim:aqua,light:brass,
    floor:[0x1a253e,0x263957,0x314866,0x37536e,0x3e5e77,0x588091,0x85a9b5]},
  {shell:[0x311a45,0x503169,0x7546a0,0x9560c9,0xc88fe9,0xeebbf9,0xffe0f6],trim:brass,
    light:[0x321744,0x553064,0x86378c,0xc44eac,0xf879bc,0xffbfda,0xffeef6],
    floor:[0x2d1f45,0x402955,0x4b3562,0x594070,0x694d82,0x8a6da3,0xbd9ac6]},
  {shell:brass,trim:brass,light:red,planet:brass,
    sky:[0x180f29,0x36172f,0x592139,0x8b3338,0xb94932,0xfb8756],
    floor:[0x281e30,0x372437,0x453043,0x533747,0x603f4a,0x8b5e57,0xd59a7d]},
  {shell:ice,trim:aqua,light:aqua,planet:ice,
    sky:[0x0d1c3e,0x122c5a,0x114678,0x11658d,0x1799a3,0x70ecd8],
    floor:[0x192142,0x1f2d52,0x22446b,0x2d517e,0x365d89,0x6098ba,0x95dae1]},
  {shell:[0x180f28,0x281e42,0x352556,0x453473,0x7059a1,0x9c86d3,0xe8c4ed],trim:plasma,light:plasma,planet:plasma,
    sky:[0x110d27,0x1e1237,0x3c1748,0x551554,0x8a236b,0xd34688],
    floor:[0x16152c,0x211c37,0x2b2749,0x322b54,0x3c365e,0x5e557b,0x8b81ab]},
  {shell:jade,trim:brass,light:jade,planet:jade,
    sky:[0x0d112d,0x112742,0x134456,0x11635e,0x368875,0x79c593],
    floor:[0x152234,0x183345,0x214755,0x245457,0x306461,0x679680,0xb6cc98]}
]
const glyphs={
  A:'25755',B:'65656',D:'65556',E:'74647',G:'34453',H:'55755',I:'72227',K:'55655',
  L:'44447',M:'57755',N:'57775',O:'25552',R:'65655',T:'72222',U:'55557',X:'55255'
}

export function cabin(variant=0,frame=0){
  const v=Number.isInteger(variant)&&suits[variant]?variant:0, f=frame&3
  const {shell,trim,light,floor:deck}=suits[v]
  const {abs,sin,cos,round,floor,sqrt}=Math
  const w=442,h=292,px=new Uint32Array(w*h),pulse=[0,1,2,1][f]
  let seed=11957+v*389
  function rand(n){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return floor(n*seed/4294967296)
  }
  function dot(x,y,c){
    if(x>=-221&&x<221&&y>=-146&&y<146)px[(y+146)*w+x+221]=c
  }
  function box(x,y,a,d,c){
    for(let i=0;i<d;i++)for(let j=0;j<a;j++)dot(x+j,y+i,c)
  }
  function line(x,y,x1,y1,c){
    const n=Math.max(1,abs(x1-x),abs(y1-y))
    for(let i=0;i<=n;i++)dot(x+round(i*(x1-x)/n),y+round(i*(y1-y)/n),c)
  }
  function oval(x,y,a,d,c){
    for(let i=-d;i<=d;i++){
      const n=floor((a+.5)*sqrt(1-(i/(d+.5))**2))
      box(x-n,y+i,2*n+1,1,c)
    }
  }
  // Hull plates are centred horizontally. Cut corners snap to the same grid
  // as the navigation console and wall struts.
  function cut(x,y,a,d,k,c){
    for(let i=0;i<d;i++){
      const n=a-Math.max(0,k-i,k-d+i+1)
      box(x-n,y+i,2*n+1,1,c)
    }
  }
  function plate(x,y,a,d,pal=steel,k=3){
    cut(x,y,a,d,k,ink);cut(x,y+1,a-1,d-2,k-1,pal[1])
    cut(x,y+1,a-1,d-4,k-1,pal[4]);cut(x,y+3,a-2,d-7,k-1,pal[3])
    box(x-a+k,y+1,2*a-2*k+1,1,pal[5]);box(x-a+k,y+d-5,2*a-2*k+1,1,pal[2])
    if(a>=9)for(const s of [-1,1]){
      dot(x+s*(a-k),y+4,ink);dot(x+s*(a-k),y+5,pal[5])
    }
  }
  function disc(x,y,a,pal){
    oval(x,y,a,a,ink);oval(x,y,a-1,a-1,pal[1]);oval(x,y-1,a-2,a-2,pal[4])
    oval(x,y,a-3,a-3,pal[2]);box(x-2,y-a+1,5,1,pal[5])
  }
  function led(x,y,c,a=3){
    box(x-1,y-1,a+2,4,ink);box(x,y,a,2,c);dot(x,y,white)
  }
  function cross(x,y,a,c){
    box(x-a,y,a*2+1,1,c);box(x,y-a,1,a*2+1,c);dot(x,y,white)
  }
  function vent(x,y,a,d){
    cut(x,y,a,d,2,ink)
    for(let i=2;i<d-1;i+=3){
      box(x-a+2,y+i,a*2-3,1,steel[2]);box(x-a+2,y+i+1,a*2-3,1,steel[1])
    }
  }
  function label(x,y,name){
    const a=2*name.length+4
    cut(x,y,a,11,2,ink);cut(x,y+1,a-1,8,1,steel[0])
    box(x-a+2,y+9,2*a-3,1,light[2])
    for(let i=0;i<name.length;i++){
      const glyph=glyphs[name[i]]
      for(let j=0;j<5;j++)for(let k=0;k<3;k++){
        if(glyph[j]&(4>>k))dot(x-2*name.length+i*4+k+1,y+2+j,light[5])
      }
    }
    for(const d of [-1,1])dot(x+d*(a-2),y+4,light[3])
  }
  function conduit(x,y,u,t,pal){
    for(const [size,key] of [[4,-1],[3,1],[2,3],[1,4],[0,5]]){
      const n=Math.max(abs(x-u),abs(y-t))
      for(let i=0;i<=n;i++)oval(x+round(i*(u-x)/n),y+round(i*(t-y)/n)-1,size,size,key<0?ink:pal[key])
    }
  }

  // Armour shell and ballast ribs.
  px.fill(midnight)
  for(const [a,y,d,k,c] of [[220,-145,290,38,ink],[217,-143,284,37,steel[1]],
    [213,-142,277,35,steel[3]],[210,-140,271,33,steel[0]],[203,-137,266,30,ink]]){
    cut(0,y,a,d,k,c)
  }
  for(const d of [-1,1]){
    for(let i=-95;i<100;i+=31)plate(d*211,i,8,28,shell)
    conduit(d*201,-93,d*201,108,steel)
    for(let i=-80;i<112;i+=29)plate(201*d,i,6,9,steel,2)
  }

  // A layered nebula, a moving beacon and a ringed body beyond the glass.
  function panorama(){
    const space=suits[v].sky||[
      [0x100f2b,0x19183d,0x2b275a,0x41316d,0x57438b,0x8764b3],
      [0x14102b,0x1a2348,0x233e61,0x255677,0x437e9a,0x86b9c9],
      [0x1d102c,0x331437,0x4e1f4a,0x702659,0x973b64,0xd3667a]
    ][v]
    for(let x=-189;x<=189;x++){
      const drift=sin(x*.037)*8+cos(x*.08)*3
      for(let y=-139;y< -88;y++){
        const d=abs(y+112+drift+sin(x*.016)*12)+rand(5)
        dot(x,y,space[d<4?4:d<8?3:d<13?2:d<21?1:0])
      }
    }
    for(let i=0;i<380;i++){
      const x=rand(373)-186,y=rand(43)-135
      if(i%27===0)cross(x,y,(f+i)%4===1?2:1,light[4])
      else dot(x,y,i%7?steel[3+rand(3)]:white)
    }
    const a=[78,-71,82,-83,71,-76,85][v]
    const planet=suits[v].planet||[aqua,red,brass][v]
    oval(a,-93,41,38,space[4]);oval(a,-93,40,37,planet[5])
    for(let j=-36;j<=4;j++){
      const span=floor(39*sqrt(1-j*j/1333))
      for(let x=-span;x<=span;x++){
        const n=(j+60+floor((x-5)**2/344)+floor(x*.21))%9
        const shade=(x< -12?4:x<13?3:2)-(n<2?1:0)
        dot(a+x,j-93,planet[shade])
      }
    }
    for(let x=-68;x<=68;x++){
      const y=-101+round(x*.24)-round(6*sqrt(1-(x/68)**2))
      if(abs(x)>40)box(a+x,y,1,2,space[5])
      const front=y+round(12*sqrt(1-(x/68)**2))
      box(a+x,front,1,3,brass[3]);dot(a+x,front,brass[5])
    }
    oval(-a,-115,8,8,light[5]);oval(-a+2,-113,7,7,space[3])
    const ship=-31+f*2
    box(ship,-120,6,2,white);box(ship-7,-119,7,1,light[4]);dot(ship+1,-121,white)
    for(const d of [-1,1]){
      for(const i of [35,134,176])conduit(d*i,-140,d*(i+14),-89,steel)
      for(const i of [19,123])line(d*i,-132,d*(i+7),-108,space[4])
      plate(d*167,-95,28,12,shell)
    }
    for(let i=-160;i<=160;i+=40){
      plate(i,-144,20,11,shell,2);led(i-5,-140,i===f*40-80?white:light[4],10)
    }
    for(let i=-176;i<=176;i+=32)plate(i,-94,16,12,steel,2)
    box(-190,-88,381,1,light[4])
  }
  panorama()

  // Slightly offset plate seams, countersunk bolts and recessed aisle strips.
  cut(0,-86,195,205,5,deck[0])
  for(let y=-86;y<=116;y++){
    for(let x=-193;x<=193;x++){
      const u=(x+208)%32,t=(y+110)%22
      const tile=(floor((x+208)/32)*17+floor((y+110)/22)*13)%9
      let c=deck[tile<2?2:tile<7?3:4]
      if(u===0||t===0)c=deck[1]
      else if(u===1||t===1)c=deck[5]
      else if((u===4||u===29)&&(t===4||t===19))c=deck[2]
      else if(t===18&&u>8&&u<23&&tile===3)c=deck[4]
      if(abs(x)>186||y< -79||y>110)c=deck[2]
      dot(x,y,c)
    }
  }
  for(const d of [-1,1]){
    const x=91*d
    for(const k of [-1,1]){
      const y=k<0?-29:79
      box(d<0?-189:93,y,97,5,deck[1])
      box(d<0?-189:93,y+4,97,1,deck[5])
      for(let i=0;i<4;i++)box(d*(103+i*20)-6,y+1,12,1,light[3])
    }
    for(const u of [x,d*38]){
      box(u-2,-83,5,198,deck[1]);box(u+2,-82,1,196,deck[5])
      for(let y=-75;y<112;y+=23){
        box(u-1,y,2,11,light[2]);box(u-1,y,1,10,light[4]);box(u-1,y+14,1,3,deck[4])
      }
    }
    for(let i=-2;i<3;i++){
      const y=i*34+10
      plate(d*190,y,6,25,steel);led(d*190-2,y+4,light[4],5);vent(d*190,y+8,4,11)
    }
    for(const y of [-48,85]){
      cut(d*66,y,12,21,3,deck[2]);vent(d*66,y+2,10,16)
    }
    for(let n=0;n<3;n++){
      line(0,-56-n*6,7*d,-52-n*6,deck[6])
      line(0,84+n*6,7*d,80+n*6,deck[6])
    }
    for(let i=0;i<5;i++){
      line(d*(169-6*i),-34,d*(166-6*i),-31,brass[4])
      line(d*(169-6*i),74,d*(166-6*i),77,brass[4])
    }
  }
  // Each deck carries a different inlaid crest.
  function emblem(){
    oval(0,9,54,39,deck[1]);oval(0,9,52,37,deck[5]);oval(0,9,51,36,deck[3])
    oval(0,9,46,32,deck[1]);oval(0,9,45,31,deck[2])
    for(let i=0;i<64;i++){
      const a=i/32*Math.PI,x=round(cos(a)*49),y=9+round(sin(a)*34)
      if(i%4===0)box(x-1,y-1,3,3,trim[3]);else dot(x,y,deck[5])
    }
    if(v===0){
      for(const d of [-1,1]){
        for(let i=0;i<3;i++){
          for(let k=0;k<4;k++)line(d*14,8+i*4+k,d*(36-i*4),-2+i*6+k,deck[5])
        }
      }
      cut(0,-2,18,23,2,deck[1]);cut(0,0,16,19,1,deck[5])
      for(const d of [-1,1]){
        line(0,10,d*16,0,deck[1]);line(0,11,d*16,1,deck[1])
        line(d*4,9,d*16,18,deck[2])
      }
      oval(0,11,4,4,trim[2]);oval(0,10,3,3,trim[4])
    }else if(v===1){
      for(const d of [-1,1]){
        for(let i=0;i<3;i++)for(let k=0;k<3;k++)
          line(0,11+i*6+k,d*(35-i*7),-6+i*9+k,i?deck[5]:trim[4])
        line(0,-9,10*d,9,deck[6]);line(0,-8,0,10,deck[6])
      }
    }else if(v===2){
      for(let i=0;i<16;i++){
        const x=cos(i*Math.PI/8),y=sin(i*Math.PI/8)
        line(round(x*21),9+round(y*14),round(x*33),9+round(y*23),trim[3])
      }
      oval(0,9,19,13,trim[3]);oval(0,9,17,11,deck[1]);oval(0,9,13,9,trim[3])
      cross(0,9,6,trim[5])
    }else if(v===3){
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6
        box(round(22*cos(a))-4,6+round(16*sin(a)),9,7,trim[3])
      }
      oval(0,9,21,15,trim[4]);oval(0,9,14,10,deck[1])
      for(let i=-1;i<=1;i++)for(let k=0;k<4;k++)line(i*8-3+k,14,i*8+1+k,4,trim[4])
    }else if(v===4){
      for(let i=0;i<300;i++){
        const a=i*.05,r=28-i*.09
        oval(round(cos(a)*r),9+round(sin(a)*r*.71),2,1,i>120?light[4]:deck[6])
      }
      for(let i=0;i<3;i++)line(-30,25+i*4,30,25+i*4,trim[3])
    }else if(v===5){
      for(const d of [-1,1]){
        for(let i=0;i<8;i++)line(0,26-i,d*33,-5-i,i<2?trim[4]:deck[5])
        line(0,11,18*d,2,trim[3])
      }
      oval(0,3,6,6,deck[1]);cross(0,3,4,trim[4])
    }else{
      for(const d of [-1,1]){
        for(let i=0;i<6;i++){
          const gilt=trim[i<2?5:3]
          line(0,-9+i,12*d,9+i,gilt)
          line(12*d,9+i,26*d,-1+i,gilt)
          line(26*d,-1+i,18*d,18+i,gilt)
          line(18*d,18+i,0,18+i,gilt)
        }
        oval(25*d,0,3,3,trim[5])
      }
      oval(0,-8,4,4,trim[4]);cross(0,12,5,light[4]);box(-16,26,33,2,trim[4])
    }
  }
  emblem()

  function pad(x,y,n){
    plate(x,y,n,12,steel,2)
    for(let i=3;i<2*n-2;i+=4){
      const u=x-n+i
      box(u,y+4,3,2,i%5===f?light[5]:steel[1])
      box(u,y+7,3,1,i%3?steel[5]:trim[4])
    }
  }
  function monitor(x,y,a,d){
    plate(x,y,a+4,d+8,shell)
    cut(x,y+3,a+1,d+1,2,ink)
    cut(x,y+4,a,d-1,2,aqua[0])
    for(let i=4;i<d;i+=4)box(x-a+2,y+i,a*2-3,1,aqua[1])
  }
  function chair(x,y){
    oval(x,y+12,13,5,deck[1])
    plate(x,y+1,8,14,steel)
    for(const d of [-1,1])plate(x+10*d,y-1,3,12,shell,2)
    plate(x,y-8,9,17,trim)
    baffle(x,y-6)
  }
  function baffle(x,y){
    box(x-6,y,13,2,trim[4]);box(x-5,y+2,11,1,trim[2])
    led(x-3,y+6,light[4],7)
  }
  function helm(){
    cut(0,-95,52,22,6,deck[1]);plate(0,-102,50,24,shell,6)
    for(const d of [-1,1]){
      const x=34*d
      pad(x,-93,13);monitor(x,-106,8,9)
      for(let i=0;i<5;i++){
        const a=1+(f+i)%5
        box(x-7+i*3,-95-a,2,a,light[4])
      }
      led(d*48-1,-99,trim[4],2)
    }
    monitor(0,-116,15,20)
    for(let i=0;i<60;i++){
      const a=i/30*Math.PI
      dot(round(cos(a)*8),-103+round(sin(a)*7),aqua[3])
    }
    line(0,-103,[-7,0,7,0][f],[-103,-109,-103,-97][f],light[5])
    cross(0,-103,1,white);dot(5,-107,red[4]);box(-13,-100,4,1,aqua[5])
    pad(0,-91,16)
    chair(0,-82)
    label(0,-67,'HELM')
  }
  helm()
  function engine(x){
    cut(x,-80,37,42,6,deck[1]);plate(x,-85,36,43,steel,6)
    for(const d of [-1,1]){
      const u=x+24*d
      conduit(u,-101,u,-64,brass)
      plate(u,-86,8,24,shell);vent(u,-82,6,16)
      for(let i=0;i<3;i++)led(u-5+i*4,-58,i===f?white:brass[3],2)
      pad(u,-53,8)
    }
    plate(x,-98,17,58,shell,5)
    cut(x,-93,13,40,4,ink);cut(x,-91,11,36,3,light[1])
    for(let i=0;i<6;i++)box(x-9,-88+5*i,19,3,light[(i+f)%4===0?5:3])
    disc(x,-73,14,steel);oval(x,-73,9,9,light[1])
    for(let i=0;i<6;i++){
      const a=(i+f/4)*Math.PI/3
      const u=round(cos(a)*7),t=round(sin(a)*7)
      line(x+u,-73+t,x+round(t*.5),-73-round(u*.5),light[4])
    }
    oval(x,-73,4+pulse,4+pulse,light[4]);cross(x,-73,2,white)
    for(const d of [-1,1])led(x+11*d-1,-49,brass[4],3)
    label(x,-49,'ENGINE')
  }
  engine(-143)
  function trade(x){
    cut(x,-79,38,41,5,deck[1]);plate(x,-83,37,41,shell,5)
    monitor(x,-93,26,25)
    for(let i=0;i<9;i++){
      const h=4+(i*9)%13
      const u=x-22+i*3
      box(u,-69-h,2,h,i===f*2?brass[5]:aqua[3])
      dot(u,-70-h,light[5])
    }
    for(const i of [0,1,2,3]){
      const a=x-23+i*7,y=[-79,-84,-77,-87,-84]
      line(a,y[i],a+7,y[i+1],brass[4]);dot(a,y[i],white)
    }
    disc(x+15,-78,9,brass);oval(x+15,-78,6,6,brass[4])
    box(x+14,-82,2,9,brass[1]);box(x+12,-80,6,5,brass[2]);dot(x+11,-84,white)
    for(const d of [-1,1]){
      pad(x+19*d,-58,15)
      led(x+33*d-1,-77,light[4]);led(x+33*d-1,-71,d===1?red[4]:brass[5])
    }
    plate(x,-59,6,12,trim)
    label(x,-49,'TRADE')
  }
  trade(143)

  function bunk(x){
    cut(x,26,37,44,6,deck[1]);plate(x,22,36,43,shell,5)
    cut(x,25,32,31,3,ink);cut(x,26,31,28,2,steel[4])
    cut(x-18,27,11,21,3,steel[2]);cut(x-18,27,10,19,3,white)
    box(x-25,30,14,2,steel[5]);box(x-25,43,14,2,steel[4])
    cut(x+11,26,20,29,3,trim[1]);cut(x+11,27,20,25,2,trim[3])
    box(x-10,27,6,24,trim[5]);box(x-8,27,2,24,trim[4])
    for(let i=0;i<4;i++){
      box(x-1+i*8,28,1,22,trim[2]);box(x+i*8,29,1,20,trim[4])
    }
    box(x-2,28,31,2,trim[4]);box(x-2,48,31,3,trim[2])
    for(const d of [-1,1])led(x+25*d-3,58,light[4],6)
    plate(x-23,13,11,12,shell);led(x-28,17,brass[5],10)
    label(x,59,'BUNK')
  }
  bunk(-145)
  function crate(x,y,a,pal){
    cut(x,y+3,a+1,2*a+1,3,deck[1])
    plate(x,y,a,2*a+1,pal,3)
    box(x-a+3,y+4,2*a-5,2*a-9,pal[2])
    for(const d of [-1,1]){
      line(x-d*(a-4),y+5,x+d*(a-4),y+2*a-7,pal[4])
      box(x+d*(a-3)-1,y+1,3,2*a-3,steel[1])
      box(x+d*(a-3),y+1,1,2*a-4,steel[4])
    }
    led(x-3,y+a-2,light[4],6)
  }
  function hold(x){
    plate(x,25,36,41,steel,4)
    for(let i=0;i<8;i++)box(x-33,28+4*i,67,2,steel[1])
    crate(x-20,21,13,brass);crate(x+6,16,11,trim)
    crate(x+25,25,9,shell);crate(x+18,39,12,brass)
    plate(x-9,37,16,24,shell);box(x-23,48,29,3,ink)
    box(x-14,45,11,9,brass[2]);led(x-11,48,light[5],5)
    label(x,59,'HOLD')
  }
  hold(145)
  for(const d of [-1,1]){
    conduit(d*191,119,d*16,119,steel)
    for(let i=0;i<5;i++){
      const x=d*(43+i*32)
      plate(x,112,16,20,shell);vent(x,116,11,9)
      led(x-6,127,i===f?light[5]:light[2],13)
    }
    plate(191*d,104,10,20,steel)
  }
  plate(0,109,29,34,shell,5);cut(0,111,24,31,3,ink)
  for(let i=0;i<6;i++){
    box(-22,113+i*5,45,4,steel[2]);box(-22,113+i*5,45,1,steel[4])
    box(-20,113+i*5,3,3,brass[i%2?4:2]);box(18,113+i*5,3,3,brass[i%2?4:2])
  }
  for(const d of [-1,1]){
    plate(25*d,104,6,24,steel);led(25*d-2,109,light[5],5)
    line(0,137,d*7,132,light[5]);line(0,136,d*7,131,light[5])
  }
  label(0,106,'EXIT')

  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const g=canvas.getContext('2d'),image=g.createImageData(w,h),data=image.data
  for(let i=0;i<w*h;i++){
    data[4*i]=px[i]>>16;data[4*i+1]=px[i]>>8&255;data[4*i+2]=px[i]&255;data[4*i+3]=255
  }
  g.putImageData(image,0,0)
  return canvas
}
