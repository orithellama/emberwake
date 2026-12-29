// Each pose has twelve native pixel frames. Motion happens at the joints
// before the shared hit flash, wind-up marks and outline are applied.
const {floor,round}=Math
const pulse=[0,0,1,2,1,0,0,0,1,2,1,0]
const stride=[3,2,1,0,-1,-2,-3,-2,-1,0,1,2]
const lift=[0,0,0,0,0,0,1,2,3,3,2,1]
const shake=[0,1,2,2,2,1,0,-1,-1,0,0,0]
const greens=['#215454','#298466','#60b769','#a8df72','#ebff9b']
const travel=pose=>!pose||pose==='chase'||pose==='patrol'
const settle=[0,1,2,2,1,0,-1,-1,0,0,0,0]

function thornling(surface,f,dir,pose){
  const {stamp,box,put,poly,line,finish}=surface(29,32,dir===3)
  const wind=pose==='windup',cast=pose==='rush'||pose==='land'
  const walk=travel(pose)
  const y=10-(pose==='hit'?shake[f]:cast?settle[f]:pulse[f]),x=wind?13:cast?15:14
  for(const s of [-1,1]){
    const step=(f+(s<0?6:0))%12,u=walk?x+4*s+stride[step]:14+5*s,v=walk?28-lift[step]:28
    line('h',x+2*s,y+9,u-1,v,u+2,v+1)
    line('i',x+3*s,y+9,u,v-1,u+2,v)
    const elbow=x+7*s,hand=x+9*s
    const h=wind?19-f:cast?11+f:21+stride[step]
    line('h',x,y+7,elbow,y+10,hand,h)
    line('t',x,y+6,elbow,y+9,hand,h-1)
    poly(greens[1],hand-2,h,hand+s,h+2,hand+2*s,h-5)
    line(greens[3],hand-s,h,hand+2*s,h-5)
    put(wind?'Y':'I',hand+2*s,h-5)
  }
  stamp(x-5,y+6,['gssggtggggg','sggtiggggg.','.gthhtthg..','.htihhtth..','.htihhtth..','..htttthh..','...hhhh....'])
  // The brambles flare as it prepares the three-way volley.
  for(const s of [-1,1]){
    const u=x+s*8,v=y-(wind?floor(f/4):0)
    poly(greens[0],x,y+4,u,v+1,u+s*3,v-4,u+s*2,v+5,x,y+9)
    line(greens[3],x,y+3,u,v+1,u+s*3,v-4)
    line(greens[1],u,v+5,u+s*2,v+4,u+s*3,v-2)
    put(greens[4],u+s*3,v-4)
  }
  stamp(x-8,y-7,[
    '......ee...e.....','.....edc..ed..ed.','..ed.ddcbddccdd..',
    '...dccbccabcdbb..','.dcdccddccbcbab..','..cbdbccbbacaabc.',
    '..bbbcbbbaaaabb..','..caabaaaaaaabb..','...aaNNNNNNNaa...',
    '..acNNNNNNNNNbc..','..abNNOFNNFONab..','...aNNIYNNYINa...',
    '....aNNNNNNNa....','.....abNNNba.....','......cbbbc......'
  ],{a:greens[0],b:greens[1],c:greens[2],d:greens[3],e:greens[4],O:wind?'R':'O',F:wind?'W':'F'})
  for(const [u,v] of [[-4,-3],[-7,-1],[-4,0],[5,-1]]){
    box('B',x+u,y+v,3,3);box('R',x+u,y+v,2,2);put('I',x+u,y+v)
  }
  return finish()
}

function tuskboar(surface,f,dir,pose){
  const {stamp,box,put,poly,line,oval,finish}=surface(41,30,dir===3)
  const wind=pose==='windup',charge=pose==='rush'
  const walk=travel(pose),landing=pose==='land'
  const y=14-(pose==='hit'?shake[f]:landing?-settle[f]:pulse[f]),snout=y+(wind?round(f/3):charge?2:0)
  const tail=y-stride[f]
  line('h',8,y-2,4,tail,2,tail-1,2,tail-3,4,tail-3,4,tail-2)
  // Far hooves strike half a cycle after the near pair.
  for(const rear of [true,false])for(const far of [true,false]){
    const step=(f+(far?6:0)+(rear?2:0))%12,x=(rear?10:23)+(far?3:0)
    const dig=wind&&!rear&&!far?Math.max(0,stride[step]):0
    const u=x+(charge?round(stride[step]*1.6):walk?stride[step]:rear?-1:1)-dig
    const v=27-(walk||charge?lift[step]:dig)
    poly(far?'P':'h',x-3,y+1,x+3,y+2,u+1,v,u-2,v)
    box('N',u-2,v-1,5,2);box(far?'V':'S',u,v-1,2)
  }
  oval('P',18,y+1,12,9);oval('h',16,y,10,7)
  oval('M',14,y-2,7,5)
  for(let i=0;i<4;i++){
    const u=11+i*4,h=y-7-Math.min(i,2)
    poly('P',u,h+4,u-3,h-2,u+5,h,u+6,h+5)
    line('t',u-3,h-2,u+4,h,u+5,h+2)
    line('j',u,h+3,u+3,h+7)
  }
  for(const [u,v] of [[8,0],[12,2],[14,1],[10,4]])box('t',u,y+v,2)
  stamp(17,snout-9,[
    '...hh........th..','..ithhh....hthP..','..tihtthhhthhPP..',
    '...thBhthhhjPPP..','....hPthhhjPPj...','...Mhhtthhjjjh...',
    '..Mhhhhtthjjhhh..','..hhhhhPPhhjjhh..','.jhhhPPRNPPjjjjh.',
    '.PhhhPNYFNNPjjjh.','.PjjjjNNNNPjjjjj.','.PPjjjjjjjhhhjj..',
    '..PPhhhjjjhhhP...','...PPjjjjjjPP....','.....PPPPPPP.....'
  ])
  stamp(29,snout+1,['..SSSSS..','.SAAMMMS.','AMMNMMNMh','MMhNhhNhh','.hhhhhhh.','..PPPPP..'])
  stamp(19,snout,['.W.......','.WI......','.WIS.....','.IWII...W','..IWII.WI','...IIIIS.','....SSS..'])
  stamp(35,snout-2,['....W','...IW','...IW','..SIW','..SIW','.SII.','SII..','SS...'])
  if(wind){
    put('W',24,snout)
    for(let i=0;i<3;i++){
      const q=(f+i*4)%12
      box('i',21-q,26-round(q*(11-q)*.14),2)
      put('S',37+q%3,snout+4+round(q/3))
    }
  }
  return finish()
}

function sporecap(surface,f,dir,pose){
  const {stamp,box,put,oval,line,finish}=surface(31,32,dir===3)
  const wind=pose==='windup',burst=pose==='rush'
  const y=13-(pose==='hit'?shake[f]:wind?floor(f/4):burst?2:pulse[f])
  const walk=travel(pose),x=walk?15+round(stride[f]/3):15
  for(const side of [-1,1])for(let j=0;j<2;j++){
    const step=(f+j*4+(side>0?6:0))%12
    const u=x+side*(4+j*4)+(walk?stride[step]:0),v=29-(walk?lift[step]:0)-2*j
    line('h',x+side*2,y+8,u-2*side,v-3,u,v,u+side*2,v)
    line('i',x+side*2,y+7,u-2*side,v-4,u,v-1,u+side*2,v)
    put('I',u+side*2,v)
  }
  stamp(x-6,y+1,[
    '...hhhhhhh...','..hiiiiiiih..','..hiiiiiiih..','.hiIIIIIiiih.',
    '.hiNNIIINNih.','hiINRIIINRihh','hiINNIIINNihh','hiIINNNNNIihh',
    '.hiIWNBNWIih.','.hiiINNNIiih.','..hiiiiiiih..','...hhhhhih...'
  ])
  // The luminous gills show between the stem and the domed cap.
  const r=wind?10+floor(f/4):burst?13:11
  oval('B',x,y,r,4);oval('O',x,y,r-1,3)
  for(let i=-r+2;i<=r-2;i+=3)line(wind?'W':'i',x+i,y-1,x+round(i*.7),y+2)
  oval('B',x,y-2,r,5);oval('R',x,y-4,r-2,6)
  for(let i=-r+3;i<r-3;i+=3)line(wind?'W':'O',x+i,y+1,x+round(i*.7),y+3)
  oval('O',x-2,y-6,r-5,4)
  line('A',x-r+1,y-3,x-6,y-7,x-3,y-9,x+2,y-9)
  for(const [a,b,w] of [[-7,-3,2],[-3,-7,2],[2,-4,1],[6,-6,1],[7,-2,2]]){
    oval('i',x+a,y+b,w,w===2?2:1);box('W',x+a-w+1,y+b-1,w+1,2)
  }
  if(wind||burst){
    for(let i=0;i<6;i++){
      const s=i%2?1:-1,u=15+s*(10+i%3+(burst?2:0))
      put(i%3?'Y':'I',u,4+(i*7+24-f*2)%23)
    }
  }
  return finish()
}

function reedstalker(surface,f,dir,pose){
  const {line,poly,oval,put,box,stamp,finish}=surface(41,28,dir===3)
  const wind=pose==='windup',leap=pose==='rush'
  const y=15-(pose==='hit'?shake[f]:pulse[f])+(wind?floor(f/4):0)
  const walk=travel(pose),head=leap?2:wind?-1:0
  const tail=11+stride[f]
  poly('K',18,y-2,9,y+2,5,y+1,1,tail,3,y+4,8,y+6,18,y+5)
  line('s',17,y-2,9,y+2,5,y+1,1,tail)
  for(let i=0;i<4;i++){
    const u=10+i*4,v=y-(leap?4:5+i*2)
    poly('K',u,y+2,u-2,v,u+7,y-1)
    poly('G',u,y,u-1,v+2,u+4,y)
    line('T',u-2,v,u+5,y-3)
  }
  oval('K',20,y+1,10,6);oval('g',19,y,8,5)
  oval('G',19,y-2,7,3);box('s',18,y+3,8,2)
  for(let i=0;i<3;i++)box('m',14+i*3,y-2+i%2,2)
  for(const rear of [true,false]){
    const step=(f+(rear?0:6))%12,s=rear?-1:1
    const u=rear?14:24,v=leap?u+s*8:walk?u+stride[step]:u+s*3,z=leap?21:walk?25-lift[step]:25
    oval('K',u,y+2,4,4)
    line('G',u+2,y+1,u-2,y+5,v,z-1,v+4,z)
    line('s',u+1,y,u-3,y+4,v-1,z,v+3,z)
    put('T',v+4,z);put('m',v+1,z+1)
  }
  stamp(22+head,y-10,[
    '....T.......','...TG...TT..','..TGG.gTYFYG.',
    '.TGGgggYNNYK.','.GggKGGYNNFK.','gKKGGGGGYYGGGs.',
    'KKGGGssTTTGGGKs','ggGGGGTssGGGGGs','KGGKKNNNNNNNNN.',
    '.KggsIImImIIm..','..KKgsssssgg...','..ggggKKK......'
  ],wind?{Y:'R'}:{})
  line('m',25+head,y-3,27+head,y-2,30+head,y-2)
  if(leap||wind){
    const jaw=leap?5:floor(f/3)
    poly('K',25+head,y,35+head,y,35+head,y+jaw,26+head,y+2)
    line('m',25+head,y+1,33+head,y+jaw,35+head,y+jaw)
    line('I',31+head,y,32+head,y+2,33+head,y)
    put('W',35+head,y+1)
  }
  return finish()
}

function duskwing(surface,f,dir,pose){
  const {stamp,line,put,poly,oval,box,finish}=surface(43,33,dir===3)
  const wind=pose==='windup'
  const y=15-(pose==='hit'?shake[f]:round(stride[f]/2))
  const flap=wind?Math.max(0,8-f):[6,4,2,1,1,3,6,9,12,13,12,9][f]
  for(const d of [-1,1]){
    const x=u=>21+d*u
    const high=2+flap,tail=28+round(stride[f]*.6)
    // Lower wings curl into two swallow tails and lag the main beat.
    poly('U',x(2),y,x(14),y+2,x(16),tail-5,x(12),tail,x(7),tail-6,x(2),y+5)
    line('p',x(14),tail-8,x(12),tail-2,x(8),tail-7)
    oval('q',x(9),y+5,4,3)
    poly('U',x(3),y+3,x(5),high+4,x(13),high,x(20),high,x(18),high+7,x(14),y+4,x(9),y+5)
    poly('q',x(3),y,x(7),high+4,x(18),high+1,x(15),high+7,x(10),y+3)
    line('p',x(5),y,x(8),high+4,x(14),high+1,x(19),high+1)
    line('l',x(13),high+1,x(17),high+1)
    const eye=round((y+high)/2)+2
    line('J',x(5),y+2,x(12),tail-5)
    box('l',x(10),tail-6,2,2);put('W',x(10),tail-6)
    put('p',x(7),y+3);put('l',x(17),high+4)
    oval('p',x(12),eye,4,3);oval('P',x(12),eye,3,2)
    box(wind?'Y':'T',x(12)-1,eye-1,3,2);put('W',x(13),eye-1)
    line('j',x(2),y-1,x(5),y-6,x(7),y-6)
    box('l',x(7)-1,y-7,2,2)
  }
  stamp(16,y-4,[
    '..VSSSSV..','.VPPPPPPV.','.PNNNNNNP.','VNTTNNTTNV',
    'VNZTNNTZNV','.PNNNNNNP.','..lSSSSl..','.VSlIIlSV.',
    '..VppppV..','...VqqV...','...VppV...','....VV....','....ll....'
  ],wind?{T:'Y',Z:'W'}:{})
  return finish()
}

function mossguard(surface,f,dir,pose){
  const {stamp,line,put,poly,box,oval,finish}=surface(47,46,dir===3)
  const wind=pose==='windup',slam=pose==='rush'
  const walk=travel(pose),land=pose==='land'
  const y=13-(pose==='hit'?shake[f]:wind?floor(f/3):pulse[f])+(slam?3:land?settle[f]:0)
  const glow=wind?'Y':'T'
  // Bevel each slab separately. The rock armour stays rigid as the arms
  // lift overhead, then hold against the ground for the shock wave.
  function slab(x,y,w,h){
    poly('P',x+2,y,x+w-2,y,x+w,y+2,x+w,y+h-2,x+w-2,y+h,x+1,y+h,x,y+h-3,x,y+2)
    box('V',x+1,y+2,w-3,h-3);box('L',x+2,y+1,w-4,2)
    line('S',x+1,y+4,x+1,y+2,x+3,y+1,x+5,y+1)
    box('j',x+3,y+h-2,w-5,1);put('P',x+w-3,y+3)
  }
  function moss(x,y,w){
    box(greens[0],x,y,w,3)
    for(let i=1;i<w;i+=3){
      const h=(i*5+x)%4
      box(greens[1],x+i-1,y,3,h+1)
      box(greens[2],x+i-1,y-1,3,2);box(greens[3],x+i-1,y-1,2)
    }
  }
  for(const d of [-1,1]){
    const step=(f+(d===1?0:6))%12
    const x=23+6*d+(walk?stride[step]:0),foot=43-(walk?lift[step]:0)
    slab(x-4,y+14,8,10);slab(x-6,foot-7,11,7)
    box('P',x-4,foot-4,2,4);box('P',x,foot-4,2,4)
  }
  slab(12,y+5,22,15);slab(16,y+14,14,8)
  for(const d of [-1,1]){
    const x=23+14*d
    const handY=wind?23-round(f*1.8):slam?32-shake[f]:land?32-round(f*.85):y+10+stride[(f+(d<0?6:0))%12]
    slab(x-5,y+5,10,10);moss(x-5,y+4,10)
    line(greens[1],x-2*d,y+5,x-2*d,y+9,x-3*d,y+10)
    box(greens[3],x+2*d,y+4,2,3)
    slab(x-6,handY,12,10)
    for(let j=-3;j<=3;j+=3)box('P',x+j,handY+6,1,4)
    line(glow,x-3,handY+3,x,handY+5,x+3,handY+3)
    put('W',x,handY+5)
    line('P',23+d*9,y+9,23+d*7,y+13,23+d*9,y+15)
    if(slam)for(let i=0;i<3;i++){
      const q=(f+i*4)%12,h=40-round(q*(11-q)*.46),u=x-round(q*.64)*d
      box('V',u,h,3,2);box('L',u,h,2)
    }
  }
  slab(15,y-5,16,14);moss(15,y-5,16)
  stamp(16,y-2,[
    '...PP.....PP...','.VV.PP...PP.VV.','PPPPPPPPPPPPPPP','PNNTTTNNNTTTNNP',
    '.PNNWTNNNTWNNP.','..PPPNNNNNPPP..','..VVVVPNPVVVV..',
    '..V.P.VPV.P.V..','....P.....P....'
  ],{T:glow})
  oval('N',23,y+14,5,5)
  line(glow,19,y+14,23,y+10,27,y+14,23,y+18,19,y+14)
  box(glow,22,y+13,3,3);put('W',22,y+13)
  for(const x of [18,25]){
    line(greens[2],x,y-6,x+1,y-8)
    box('R',x,y-9,3,2);put('I',x+1,y-9)
  }
  line(greens[1],29,y-5,29,y-2,30,y-1,30,y+2)
  put(greens[2],29,y)
  return finish()
}

export const bloomActors={thornling,tuskboar,sporecap,reedstalker,duskwing,mossguard}
