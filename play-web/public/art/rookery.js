import {icon} from './icons.js'
import {actor,ship,surface} from './actors.js'
import {heroPose,swingFrame} from './motion.js'
import {projectile} from './ballistics.js'
import {harvestFX} from './harvest-motion.js'
import {companionArt} from '../companions.js'
import {scenery} from './scenery.js'
import {townscape} from './townscape.js'
import {townSprite} from './town-life.js'
import {coastline,oval,random} from './rookery-coast.js'

const {sin,cos,abs,min,max,floor,round,hypot}=Math
const ink='#221931',cream='#fff9cf',gold='#ffcf42',amber='#ec872d',teal='#50e6be'
const terrain=new Set(['tree','bush','ore','rock','log','flower','stump','shroom','market','house'])
const creatures=new Set(['cow','fire','slime','shrine','ship'])
const hostiles=new Set(['slime','bat','guardian'])
const at=(a,b)=>a?.x===b.x&&a?.y===b.y
const animated=new Set(['tree','banner','lantern','fountain','forge','guild','gate','house','market',
  'mentor','cow','fire','ferry','beacon','slime','shrine','ship','bunting','beetle','wisp','ring','chest','pilot'])

// The two docks share the same packet boat. Mirror her hull at the far pier.
function ferry(frame,east){
  const s=surface(92,85,east,true)
  const {box:b,line:l,poly:p,oval:o}=s,d=[0,1,0,-1][frame]
  b('P',38,6,4,62);b('t',39,6,2,60);b('i',39,7,1,55);o('Y',40,6,2,2)
  p('B',38,6,25,4+d,13,7+d,19,10+d,14,14+d,38,12)
  p('R',38,6,25,4+d,13,7+d,25,9+d,38,9)
  l('F',27,6+d,29,8+d,27,10+d,25,8+d,27,6+d)
  l('D',6,57,39,10,87,57);l('h',8,56,39,11,82,54)
  // Twin cream sails and a coral sun over a teal swell.
  p('M',37,14,21,29,14,50,36,53)
  p('W',36,14,23,30,17,47,36,50)
  p('G',19,40,36,44,36,50,17,47)
  p('T',19,40,36,44,36,46,18,42)
  p('M',43,11,66,25,76,50,61,50,43,55)
  p('I',43,11,62,24,70,47,59,47,43,51)
  p('W',43,11,57,24,63,46,43,50)
  o('B',54,33,8,8);o('R',53,32,7,7);o('A',52,30,5,4)
  p('F',53,26,55,30,59,32,55,34,53,38,51,34,47,32,51,30)
  p('G',43,43,53,44,65,41,72,42,75,48,61,48,43,53)
  l('T',43,43,53,44,65,41,72,42);l('Z',43,44,53,45,65,42,72,43)
  b('j',11,53,19,11);b('t',12,54,17,9);b('i',10,53,21,2)
  for(let i=13;i<29;i+=5)b('K',i,56,4,5)
  p('P',3,56,15,59,38,62,64,61,90,52,82,69,67,79,24,79,12,73)
  p('h',5,57,35,62,64,61,87,54,79,69,64,76,21,76,10,68)
  for(let y of [0,3,10])l(y?'t':'Y',5+y,57+y,35,62+y,64,61+y,87-y,54+y)
  l('F',5,56,35,61,64,60,88,53)
  l('G',18,72,31,75,65,75,79,68);l('T',19,72,31,74,65,74,79,67)
  for(let x=19;x<79;x+=11){
    const y=69-round(abs(x-42)/8)
    o('D',x,y,4,4);o('Y',x,y,3,3);o('K',x,y,2,2);b('Z',x-1,y-1,2)
  }
  b('P',78,43,2,15);b('Y',76,45,6,7);b('W',77,46,3,4);b('D',75,44,8,2)
  l('Z',5+d,77,25,80,71,80,87+d,76);l('T',12,80,32+d,82,65,81)
  return s.finish()
}
function wreck(dry){
  const s=surface(60,45,!dry,true)
  const {box:b,line:l,poly:p,oval:o}=s
  l('G',1,41,26,43,56,40)
  l('h',9,35,34,20,51,16);l('i',10,34,33,20)
  p('P',26,33,34,5,36,3,37,7,31,35);l('t',27,33,35,6);l('i',26,33,34,6)
  if(dry){
    p('M',35,8,22,13,13,24,20,23,23,28,30,26)
    p('I',34,8,22,13,14,22,20,21,24,26,29,24)
    l('W',34,8,24,14,16,21);l('W',23,23,27,15)
    l('R',19,19,24,20,30,19)
  }
  p('h',5,24,18,29,16,33,24,31,30,35,32,30,39,34,54,31,43,40,10,40)
  l('i',5,24,18,29,15,32);l('t',21,33,29,36);l('i',32,30,39,34,54,31)
  l('j',6,27,11,39,42,40,53,32);l('t',9,31,23,36,43,37)
  for(const x of [14,22,35]){
    o('t',x,33+floor(x/10),3,3);o('D',x,33+floor(x/10),2,2)
  }
  b('g',26,37,5,5);b('s',26,37,2,3)
  l('Z',1,39,13,39,29,41,52,38);l('T',15,41,32,42,57,39)
  return s.finish()
}
function beacon(frame,lit){
  const s=surface(55,97,false,true)
  const {box:b,line:l,oval:o,poly:p}=s
  for(let i=0;i<58;i++){
    const r=12+floor(i/9)
    const col=floor(i/15)%2?['B','A','R']:['M','W','I']
    b(col[0],27-r,30+i,r*2+1);b(col[2],28-r,30+i,r*2-5);b(col[1],29-r,30+i,9)
    if(i%15===14)b('h',28-r,30+i,r*2-1)
  }
  for(let i of [37,53,70]){
    const w=i===70?7:4
    o('D',27,i,w,w);b('D',27-w,i,w*2+1,w*2+2)
    b(i===70?'h':'Y',28-w,i,w*2-1,w*2+1)
    b(i===70?'t':'F',29-w,i,w-1,w*2)
  }
  for(let i of [27,84,89]){
    b('D',5,i,45,5);b('J',6,i+1,43,2);b('Z',7,i+1,38)
  }
  b('P',13,14,29,13)
  if(lit){
    b('O',15,14,25,12);b('Y',18,14,19,12);b('F',22,14,11,12)
    b('W',23+frame,15,5,10)
  }else{
    b('K',15,14,25,12);b('U',22,15,11,10)
    l('G',22,21,28,15);l('J',24,23,30,17)
  }
  for(const x of [19,34])b('j',x,14,2,13)
  p('B',10,14,27,4,44,14);p('R',10,14,27,4,36,14);p('A',13,13,27,4,22,13)
  b('N',9,13,37,2);b('Y',26,1,3,6)
  return s.finish()
}
function bullseye(){
  const s=surface(29,37,false,true)
  for(const d of [-1,1])for(let i=-2;i<=2;i++)s.line(i===-2?'i':'h',14+i,12,14+i+d*10,35)
  for(const [r,c] of [[13,'P'],[12,'i'],[10,'R'],[7,'W'],[4,'B'],[2,'Y']])s.oval(c,14,14,r,r)
  s.line('D',14,14,22,5);s.line('T',20,7,20,3,24,1,23,5,20,7)
  return s.finish()
}
function rubble(){
  const s=surface(24,10)
  for(const [x,y,r] of [[5,6,3],[11,5,4],[18,5,2],[20,7,1],[15,8,1]]){
    s.oval('P',x,y,r,r-1||1)
    s.oval('V',x,y-1,r,1)
    s.box('L',x-r,y-2,r)
    s.put('Z',x-1,y-2)
  }
  return s.finish()
}
function seedbed(ripe){
  const s=surface(39,23)
  s.box('h',2,14,35,7);s.box('i',1,13,37,5);s.box('D',3,14,33,3)
  for(const x of [3,32]){s.box('j',x,17,4,5);s.box('Y',x+1,18,2)}
  for(const x of [8,19,30]){
    const y=ripe?6:14
    s.box('g',x,y,2,16-y)
    for(const d of [-1,1]){
      s.line('g',x,15,x+4*d,12)
      s.oval('s',x+3*d,12,2,1);s.box('m',x+3*d,11,2)
    }
    if(ripe){
      s.oval('O',x,y,3,4);s.oval('F',x,y,4,2)
      s.oval('Y',x,y,2,4);s.oval('H',x,y,2,2);s.put('W',x-1,y-1)
    }
  }
  return s.finish()
}
function landingPad(){
  const s=surface(46,23)
  s.oval('P',23,12,21,10);s.oval('G',23,10,21,9)
  s.oval('Z',23,10,18,8);s.oval('K',23,10,16,7)
  for(const x of [16,27])s.box('W',x,6,4,9)
  s.box('W',18,9,12,3)
  for(const x of [4,39])s.box('Y',x,8,3,5)
  return s.finish()
}
function hoop(frame,airborne){
  const cy=airborne?22:10,r=airborne?18:8
  const s=surface(47,cy*2+1)
  for(let i=0;i<80;i++){
    const a=i*Math.PI/40
    const u=23+round(20*cos(a)),v=cy+round(r*sin(a))
    s.box('G',u-1,v-1,3,3)
    s.box((i+frame*5)%20<5?'W':'T',u,v-1,2,2)
  }
  for(const d of [-1,1]){
    s.oval('K',23+d*20,cy,2,3);s.box('Y',22+d*20,cy-1,3,3)
    s.put('F',22+d*20,cy-1)
  }
  return s.finish()
}
function firePit(){
  const s=surface(26,14)
  s.oval('P',13,8,11,4)
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5,x=13+round(cos(a)*10),y=8+round(sin(a)*3)
    s.oval('V',x,y,2,1);s.box('L',x-1,y-1,2)
  }
  for(const d of [1,-1]){
    s.line('h',6,6+d*3,20,6-d*3)
    s.line('t',6,5+d*3,20,5-d*3)
    s.line('i',6,4+d*3,20,4-d*3)
  }
  return s.finish()
}
function bunting(frame){
  const s=surface(82,43)
  for(const x of [3,78]){
    s.box('h',x-1,3,3,38);s.box('i',x-1,3,1,36)
    s.oval('Y',x,3,2,2)
  }
  for(let i=0;i<75;i++){
    const x=3+i,y=5+round(8*sin(Math.PI*i/75))
    s.put('i',x,y)
    if(i%10===7){
      const d=round(sin(i+frame*1.57))
      const c=['R','Y','G'][floor(i/10)%3]
      s.poly(c,x-4,y,x+4,y,x+d,y+9);s.box('W',x-2,y+2,5)
    }
  }
  return s.finish()
}

// Foot positions are shared with the interaction map. The approaches on the
// right and left of the island stay open where the path turns north.
const places=[
  ['tree',56,281,1],['gate',106,274],['bunting',107,292],['crates',50,304],['flowers',76,297],
  ['lantern',24,315],['banner',144,299],['wagon',173,289],['bush',165,306,1],['flower',152,308],
  ['tree',208,276,3],['tree',236,284,0],['tree',283,282,2],['bush',211,295,1],
  ['stump',225,307],['log',200,304],['shroom',273,298,0,1],['flower',298,302,1],['bush',305,293,0],
  ['tree',316,270,1],['rock',332,287],['fire',363,303],['log',388,282],
  ['crates',420,280,1],['bench',432,305],['tree',446,269,2],['flowers',452,287],
  ['fence',479,259],['garden',483,281],['garden',483,302,1],['hay',510,268],
  ['cow',510,294,1],['cow',559,278,0],['fence',576,303],['bush',587,259,1],
  ['rock',584,224],['ore',568,211,0,2],['ore',578,193,2,1],['forge',557,167,0,1],
  ['crates',578,172,2],['rock',498,166,0,1],['ore',492,181,1,1],['ore',471,175,2],
  ['tree',457,157,3,1],['house',395,159,1],['log',438,171],['stump',437,184],
  ['wagon',353,177,2],['flowers',414,178],['bench',315,183],['fence',290,150],
  ['target',288,175],['target',260,156],['banner',221,175,1,1],['hay',235,179],
  ['tree',189,152,2,2],['bush',201,180,0,1],['tree',150,174,0,3],['shroom',154,185,1,3],
  ['shrine',128,168,1],['statue',71,173,0,3],['slime',137,185,2],['tree',59,148,1,3],
  ['bench',62,113],['bank',80,57],['market',148,62,0,1],['flowers',56,73],['crates',177,76],
  ['tree',191,53,2],['guild',254,50],['flowers',222,66],['banner',291,66],['fountain',325,62,1,2],
  ['ship',396,51],['crates',434,67],['tree',464,59,0,2],['bush',487,59],
  ['beacon',561,57],['lantern',609,69],['flowers',579,71],['banner',503,68,1,2],['ferry',654,62,1],
  ['ferry',-25,312],['wreck',-48,404],['wreck',171,441,1],
  ['rock',40,374,0,2],['rock',175,376,1,2],
  ['bush',140,365],['flowers',155,366],['lantern',180,364],['bush',194,362,1],
  ['log',286,369],['rock',323,372,2,2],['flowers',416,362],['bush',432,366,1],
  ['rock',547,375,1,2],['flowers',568,362],['lantern',583,356],
  ['bush',58,229,2,3],['rock',52,241,2],['bush',584,127],['lantern',179,224],
  ['flowers',192,227],['flowers',322,232],['lantern',462,228],['flowers',477,231],
  ['flowers',221,114],['lantern',181,114],['flowers',340,111],['bush',474,112]
]
// Distinct regional dress and an occupation prop for each mentor.
const tutors=[
  [15,'Surveying'],[10,'At market'],[4,'Supper'],[0,'Tending beds'],
  [1,'Mending tools'],[7,'Hauling cargo'],[2,'On patrol'],[3,'Tuning bells'],
  [6,'At market'],[12,'Surveying'],[19,'Blowing glass'],[16,'Night watch']
].map(([id,activity],i)=>({kind:'villager',activity,citizen:{id,variant:i*1039+7}}))

function sprite(kind,v,r,f){
  switch(kind){
    case 'mentor':return townSprite(actor('villager',v,f),tutors[v],{s:{minutes:720}},f)
    case 'target':return bullseye()
    case 'chest':return actor('chest',v,f)
    case 'beetle':case 'wisp':return companionArt(kind,f,!!v)
    case 'pilot':return sprite('mentor',v,r,f)
    case 'seed':case 'crop':return seedbed(kind==='crop')
    case 'rubble':return rubble()
    case 'pad':return landingPad()
    case 'ring':return hoop(f,v)
    case 'fire':return v?actor('fire',0,f):firePit()
    case 'beacon':return beacon(f,v)
    case 'wreck':return wreck(v)
    case 'bunting':return bunting(f)
    case 'ferry':return ferry(f,v)
  }
  if(terrain.has(kind))return scenery(kind,v,r,f)
  if(creatures.has(kind))return actor(kind,v,f,v%2?3:1)
  return townscape(kind,r,v,f)
}

function glint(g,x,y,color,size=2){
  g.fillStyle=color
  g.fillRect(x-size,y,2*size+1,1);g.fillRect(x,y-size,1,2*size+1)
  g.fillStyle=cream;g.fillRect(x,y,1,1)
}
function water(g,ripples,left,top,w,h,time){
  const t=floor(time*9)
  for(const {x,y,phase,crest} of ripples){
    if(x<left-10||x>left+w||y<top||y>top+h)continue
    const k=(phase+t)%22
    if(k>12)continue
    g.fillStyle=crest?'#edffdc':'#57ced9'
    g.fillRect(x+(k>>2),y,7-abs(k-6),1)
    if(k===6&&phase%5===0)glint(g,x+3,y,cream,1)
  }
  // A second current, well beyond the shoals, breaks up the repeating sea.
  for(let row=floor(top/22);row<=(top+h)/22;row++)for(let col=floor(left/60);col<=(left+w)/60;col++){
    const phase=abs(row*23+col*7+row*col*3)
    const x=col*60+phase%47,y=row*22+phase%18
    if(x>2&&x<638&&y>0&&y<416)continue
    const k=(phase+t)%24
    if(k>14)continue
    g.fillStyle='#2989b5';g.fillRect(x+(k>>1),y,9-abs(k-7),1)
    if(k===7)glint(g,x+9,y,'#93e7f9',1)
  }
}
function gulls(g,time){
  // The flock banks out to sea behind the village.
  for(let i=0;i<7;i++){
    const x=round((time*21+i*173)%1050)-210,y=round(24+i*69+16*sin(time*.7+i))
    if(x>16&&x<624&&y>11&&y<408)continue
    const wing=[-2,-1,1,0,-1,-2,-2,-2][floor(time*5+i)%8]
    for(let j=-5;j<=5;j++){
      const v=y+round(abs(j)*wing/5)
      g.fillStyle='#183353';g.fillRect(x+j,v+1,1,1)
      g.fillStyle='#fffbe1';g.fillRect(x+j,v,1,1)
    }
    g.fillStyle=amber;g.fillRect(x+1,y,2,1)
  }
}
function tidePool(g,time,line){
  const y=265+round(sin(time*5))
  for(let j=0;j<3;j++){
    const x=364+round(sin(time+j*4)*7),v=262+j*6
    g.fillStyle='#166781'
    g.fillRect(x,v,6,2);g.fillRect(x-1,v-1,1,4)
    g.fillStyle='#53d4c5';g.fillRect(x+3,v,2,1)
  }
  const width=2+floor((time*8)%7)
  for(let d of [-1,1]){
    g.fillStyle='#a4f7db';g.fillRect(365+width*d,y,2,1)
    g.fillRect(366-floor(width/2),y+d*round(width/3),width,1)
  }
  if(line){
    g.fillStyle='#bcebc3';g.fillRect(365,y-5,2,5)
    g.fillStyle='#ff6156';g.fillRect(364,y-5,4,3)
    for(let i=0;i<23;i++){
      g.fillStyle='#54394a';g.fillRect(375+i,256+i,1,2)
      g.fillStyle='#ffd17e';g.fillRect(375+i,256+i,1,1)
      g.fillStyle='#f5eabc';g.fillRect(366+round(i*.4),y-4-round(i*.26),1,1)
    }
  }
}
function beam(g,x,y,time){
  // The lens turns through a shallow ellipse. The light narrows as it
  // sweeps toward the viewer, then fans out on the open sea.
  const u=cos(time*1.55),v=sin(time*1.55)*.35
  const reach=round(112*abs(u))
  for(let i=1;i<=reach;i++){
    const t=i/reach,r=2+floor(t*13)
    g.fillStyle=t<.3?'#fff58e48':t<.7?'#ffe77835':'#fff1941c'
    g.fillRect(x+Math.sign(u)*i,y+round(v*t*112)-r,1,2*r+1)
  }
  for(const r of [17,12,8])oval(g,x,y,r,r,'#ffcd413c')
  glint(g,x+round(u*4),y,'#fffed7',6)
}
function butterflies(g,time){
  for(const [x,y] of [[152,306],[234,303],[298,296],[439,357],[227,116],[488,155],[498,277]]){
    const t=time+x,u=x+round(11*sin(1.1*t)),v=y-8+round(5*cos(2*t)+3*sin(t*.8))
    const w=1+(floor(time*9+x)&1)
    g.fillStyle='#783749';g.fillRect(u,v,1,3)
    g.fillStyle=x%3?'#fff3ae':'#ffada9';g.fillRect(u-w,v-1,w,2);g.fillRect(u+1,v-2,w,3)
  }
}
function ring(g,x,y,time,active,hx,hy){
  const size=active?16:8
  const front=hx!=null
  if(active&&!front)oval(g,x,y,size,7,'#f6a32980')
  for(const edge of [true,false])for(let i=0;i<32;i++){
    const a=i*Math.PI/16+time*.65
    if((i&7)>5||front&&sin(a)<0)continue
    const u=x+round(size*cos(a)),v=y+round(size*sin(a)*.45)
    // Restore only the near rim over foreground props, clear of the courier.
    if(front&&abs(u-hx)<12&&v>hy-32&&v<hy+1)continue
    if(edge){
      g.fillStyle=active?'#754029':'#225068';g.fillRect(u-2,v-2,5,4)
    }else{
      g.fillStyle=i%8<3?cream:active?gold:teal;g.fillRect(u-1,v-1,3,2)
    }
  }
}
function diamond(g,x,y,time){
  y+=round(sin(time*3)*2)
  for(let j=-12;j<=12;j++){
    const width=round((12-abs(j))*.8)
    g.fillStyle=ink;g.fillRect(x-width-1,y+j,2*width+3,1)
    if(width<1)continue
    g.fillStyle=j<0?cream:amber;g.fillRect(x-width+1,y+j,2*width-1,1)
    if(width>=3){
      g.fillStyle=gold;g.fillRect(x-width+2,y+j,2*width-3,1)
    }
  }
  g.fillStyle=ink;g.fillRect(x-1,y-5,3,7);g.fillRect(x-1,y+3,3,2)
  glint(g,x+7,y-5,cream,1+(floor(time*3)&1))
}
function pennant(g,x,y){
  g.fillStyle=ink;g.fillRect(x-1,y-17,3,17);g.fillRect(x,y-16,13,10)
  g.fillStyle='#399b83';g.fillRect(x+1,y-15,11,8)
  g.fillStyle=teal;g.fillRect(x,y-17,1,16);g.fillRect(x+1,y-15,11,1)
  g.fillStyle=cream
  for(let j=0;j<6;j++)g.fillRect(x+3+j,y-11+(j<=2?j:4-j),2,2)
}
function pointer(g,x,y,dx,dy,time){
  const angle=Math.atan2(dy,dx)
  g.save();g.translate(x,y);g.rotate(angle)
  for(let j=-9;j<=9;j++){
    const a=abs(j),u=-9+floor((9-a)*.6),n=13-a-u
    g.fillStyle=ink;g.fillRect(u,j,n,1)
    if(a<8){
      g.fillStyle=j<0?cream:gold;g.fillRect(u+3,j,n-6,1)
    }
  }
  g.restore()
  if(sin(time*5)>0)glint(g,x-9,y-7,gold,1)
}
function number(g,x,y,n){
  oval(g,x,y+2,14,14,ink);oval(g,x,y,14,14,ink)
  oval(g,x,y,13,13,gold);oval(g,x,y,11,11,'#272340')
  g.fillStyle=cream;g.font='bold 15px sans-serif'
  g.textAlign='center';g.textBaseline='middle';g.fillText(n,x,y+1)
}

// Wind-up and impact have the same world-space origin as the sparring foe.
// The outside rim marks the range. The inner rim closes as the hit approaches.
function warning(g,foe,windup){
  const x=round(foe.x),y=round(foe.y),r=42
  oval(g,x,y,r,r,'#e735453f')
  for(let i=0;i<96;i++){
    const a=i*Math.PI/48,u=cos(a),v=sin(a)
    g.fillStyle=i%4?'#d62747':'#ff9c74'
    g.fillRect(x+round(r*u)-1,y+round(r*v)-1,3,3)
    g.fillStyle=windup>.25?'#ff996e':'#fff9cf'
    g.fillRect(x+round(windup*r*u)-1,y+round(windup*r*v)-1,2,2)
  }
}
function shots(g,shots,x,y,time){
  const rect=(u,v,w,h,c)=>{g.fillStyle=c;g.fillRect(round(u),round(v),w,h)}
  const glow=(u,v,r,c)=>oval(g,round(u),round(v),r>>1,r>>1,c)
  for(const {kind,x:u,y:v,dx,dy} of shots){
    const d=hypot(u-x,v-y)||1
    const color=kind==='bow'?gold:kind==='gun'?'#ff8860':'#63e8ff'
    const shot={tool:kind,color,speed:d,element:kind==='staff'?'air':null,art:{id:kind}}
    projectile(rect,glow,{shot,dx:dx??(u-x)/d,dy:dy??(v-y)/d,ttl:1,life:0},u,v-12,time)
  }
}
function health(g,x,y,hp,total,shielded){
  g.fillStyle=ink;g.fillRect(x-14,y-1,29,5)
  g.fillStyle='#713244';g.fillRect(x-13,y,27,3)
  const size=round(27*min(1,max(0,hp/total)))
  g.fillStyle=shielded?'#6583e2':'#f14f53';g.fillRect(x-13,y,size,3)
  g.fillStyle=shielded?'#bdffff':'#ffb277';g.fillRect(x-13,y,size,1)
}
function cuts(g,x,y,count,total){
  const start=x-total*4
  g.fillStyle=ink;g.fillRect(start-1,y-1,total*8+1,6)
  for(let i=0;i<total;i++){
    g.fillStyle=i<count?gold:'#80534b';g.fillRect(start+i*8,y,7,4)
    g.fillStyle=i<count?cream:'#c48860';g.fillRect(start+i*8,y,7,1)
  }
}
function shield(g,x,y,time){
  for(let i=0;i<64;i++){
    const a=i*Math.PI/32+time*.45
    const u=x+round(cos(a)*30),v=y-27+round(sin(a)*31)
    g.fillStyle=i%4?'#58c4ff':'#ebffff';g.fillRect(u-1,v,3,2)
    if(!(i%16))glint(g,u,v,'#87efff',3)
  }
}

// The portrait, walking animation and actions all use the game's outfit key.
// Only temporary gear is represented here. There is no inventory mutation.
function pose(action,walking,weapon){
  switch(action){
    case 'axe':case 'pick':case 'bow':case 'sword':case 'gun':case 'staff':return ['strike',action]
    case 'air':case 'moon':case 'charm':return ['special','staff']
    case 'shield':return ['parry','shield']
    case 'bait':return ['cast','hands']
    case 'fish':return ['reel','hands']
    case 'flower':case 'seed':return ['strike','gather']
    case 'jump':return ['jump','hands']
    case 'boots':return ['roll','hands']
    case '':return [walking?'walk':'idle',weapon]
    default:return ['reel','hands']
  }
}
export function islandScene(canvas,stations,hero){
  const g=canvas.getContext('2d',{alpha:false})
  const {ground,sea,ripples}=coastline(stations)
  const ocean=g.createPattern(sea,'repeat'),cache=new Map()
  function cached(key,paint){
    if(!cache.has(key))cache.set(key,paint())
    return cache.get(key)
  }
  // Cache only finite poses and variants, never the position of a moving foe.
  function fieldImage(o,time,hx,field,attacker){
    let {kind,v=0,icon:art,x}=o
    if(kind==='drop')return cached('icon/'+art,()=>icon(art))
    if(hostiles.has(kind)){
      const pose=at(attacker,o)?'windup':'chase',dir=x>hx?3:1
      const f=pose==='windup'?round((1-field.windup)*11):floor(time*9)%12
      return cached([kind,v,dir,pose,f].join('/'),()=>actor(kind,v,f,dir,pose))
    }
    if(kind==='ring')v=Number(!!field.flying)
    const f=animated.has(kind)?floor(time*(kind==='tree'?1.4:5))&3:0
    return cached([kind,v,0,f].join('/'),()=>sprite(kind,v,0,f))
  }
  const rand=random(719)
  const objects=[...places,...stations.map(({x,y},i)=>['mentor',x,y-29,i])]
    .sort((a,b)=>a[2]-b[2])
    .map(([kind,x,y,v=0,r=0])=>{
      const phase=rand(4)
      const frames=[]
      const image=(time,beaconLit,campLit)=>{
        const f=animated.has(kind)?(floor(time*(kind==='fire'?7:kind==='tree'?1.4:3))+phase)&3:0
        const variant=kind==='beacon'?Number(beaconLit):kind==='fire'?Number(campLit):v
        const key=variant*4+f
        return frames[key]??=cached([kind,variant,r,f].join('/'),()=>sprite(kind,variant,r,f))
      }
      return {kind,x,y,image}
    })
  let left=0,top=0,lastAction='',started=0,prevX,prevY,stride=0,marker,body,facing=1
  const point=(rx,ry)=>({x:left+rx*canvas.width,y:top+ry*canvas.height})
  function onMarker(p){
    if(!marker)return false
    if(hypot(p.x-marker.x,p.y-marker.y)<=20)return true
    return !!body&&abs(p.x-body.x)<=body.radius&&p.y>=body.top&&p.y<=body.bottom
  }
  function draw({x=66,y=334,dir=1,walking=false,station=0,step=0,action='',time=0,target=null,
    inLesson=false,overview=false,flyover=false,focus=null,field=null}){
    const width=canvas.clientWidth,height=canvas.clientHeight
    const scale=min(3,max(1.6,min(width/242,height/191)))
    // Leave open sea around the unnumbered island for the arrival camera.
    const w=flyover?2048:overview?800:max(1,round(width/scale))
    const h=flyover?1024:overview?520:max(1,round(height/scale))
    if(canvas.width!==w||canvas.height!==h){
      canvas.width=w;canvas.height=h
      g.imageSmoothingEnabled=false
    }
    const center=inLesson ? .30 : .5+(x-320)*.00024
    left=flyover?320-w/2:overview?-80:round(x-w*center)
    // Reserve room above the courier for the guide, the floating diamond
    // and tall rooftops even on short landscape phones.
    top=flyover?208-h/2:overview?-60:round(y-max(h*.57,min(h*.66,128)))
    g.setTransform(1,0,0,1,-left,-top)
    g.fillStyle=ocean;g.fillRect(left,top,w,h)
    g.drawImage(ground,-32,-32)
    water(g,ripples,left,top,w,h,time)
    const current=flyover?null:field?focus:focus||stations[station]
    const beaconLit=overview||(field?!!field.lit:station>11||station===11&&step>=3)
    const campLit=overview||(field?!!field.fire:station>2||station===2&&step>=2)
    tidePool(g,time,field?field.line:station===2&&step>0&&step<3)
    const hx=round(x),hy=round(y)
    body=null
    if(dir===1||dir===3)facing=dir
    const live=field?.objects||[],removed=field?.removed||[]
    const flying=field?.flying,sailing=field?.sailing
    // A guardian can close directly underneath the courier. Preserve the
    // player's silhouette when both fighters occupy the same screen space.
    const playerOnTop=flying||live.some(o=>o.kind==='guardian'&&o.y>hy&&o.y-hy<52&&abs(o.x-hx)<27)
    const shielded=live.some(o=>o.kind==='bat'&&o.hp>0)
    const attacker=field?.alert&&current
    if(attacker)warning(g,attacker,field.windup)
    if(!overview&&current){
      if(flying||current.kind!=='ring')ring(g,round(current.x),round(current.y),time,true)
      if(target&&hypot(target.x-current.x,target.y-current.y)>12)ring(g,round(target.x),round(target.y),time,false)
    }
    const cue=action&&[station,step,action,field?.swing].join('/')
    if(cue!==lastAction){lastAction=cue;started=time}
    if(walking&&prevX!=null)stride+=min(6,hypot(x-prevX,y-prevY))
    prevX=x;prevY=y
    const wet=((x-364)/33)**2+((y-269)/16)**2<1
    const gear=field?.hits&&focus?.kind==='tree'?'axe':field?.hits&&focus?.kind==='ore'?'pick':
      field?.line?'hands':field?.weapon||'sword'
    const [name,weapon]=wet&&!action?[walking?'wade':'soak',gear]:pose(action,walking,gear)
    const phase=action?swingFrame({tool:weapon,ttl:field ? .36 : .6},time-started):floor(walking?stride*.42:time*4)%12
    const stance=field?.sneak&&!action&&!wet?'sneak':name
    const look=heroPose({hero},stance,weapon)+((field?field.vest:station>3)?'|armor,uhide':'')+
      (field?.buckler?'|shield,0,0,0':'')
    const lift=name==='jump'?round(18*sin(phase*Math.PI/11)):0
    let courier=!overview
    function player(){
      courier=false
      if(flying||sailing){
        const f=floor(time*6)&3
        const image=flying?cached('flight/'+f,()=>ship(f,0)):cached('boat/'+f,()=>ferry(f,0))
        const bob=round(sin(time*4)*2)
        oval(g,hx,hy,18,4,'#251c435f')
        g.save()
        g.translate(hx,hy+bob)
        g.scale(facing===(flying?1:3)?-1:1,1)
        if(flying)g.drawImage(image,-24,-42,48,40)
        else{
          g.drawImage(image,-21,-37,42,39)
          if(walking)for(let i=0;i<4;i++){
            const d=floor(stride+i*6)%24
            g.fillStyle=i%2?'#bffff2':'#40c8d7';g.fillRect(-12-floor(d/2),i*2-3,-10+floor(d/4),1)
          }
        }
        g.restore()
        return
      }
      const image=cached([look,phase,dir].join('/'),()=>actor('hero',0,phase,dir,look))
      oval(g,hx,hy-1,10,3,'#351c3870')
      if(walking&&!wet){
        const dx=[0,-1,0,1][dir],dy=[-1,0,1,0][dir]
        for(let j=0;j<2;j++){
          const d=floor(stride+j*9)%18
          g.fillStyle=d<9?'#fff7b3c4':'#f3cd7da0'
          g.fillRect(hx+d*dx+(j?3:-3),hy+d*dy-floor(d/5),d<12?3:1,2)
        }
      }
      g.drawImage(image,hx-(image.width>>1),hy-image.height-lift)
      if(wet){
        g.fillStyle='#1fa8bd9c';g.fillRect(hx-10,hy-4,21,5)
        g.fillStyle='#e9ffdf';g.fillRect(hx-6,hy-3,12,1)
      }
    }
    // Keep completed harvests visible. A moving foe or growing seedbed can
    // also take the place of a prop in the illustrated guide at the same feet.
    const visible=[]
    for(const o of objects){
      const {kind,x:u,y:v}=o
      if(u<left-50||u>left+w+50||v<top-3||v>top+h+99)continue
      if(field){
        if(kind==='slime'||flying&&kind==='ship'||sailing&&kind==='ferry'&&u>0)continue
        if(removed.some(p=>at(p,o)))continue
        if(live.some(p=>p.kind!=='drop'&&at(p,o)))continue
      }
      visible.push(o)
    }
    if(field){
      for(const p of removed){
        const kind=p.kind||objects.find(o=>at(p,o))?.kind
        if(kind==='tree'||kind==='ore')visible.push({kind:kind==='tree'?'stump':'rubble',x:p.x,y:p.y})
      }
      if(field.companion&&!flying&&!sailing){
        const side=facing===3?1:-1
        visible.push({kind:field.companion==='beetle'?'beetle':'wisp',v:Number(side>0),x:hx+side*24,y:hy+3})
      }
      // The airborne gates and trainer pass above the rooftops.
      if(!flying)visible.push(...live)
      visible.sort((a,b)=>a.y-b.y)
      if(flying)visible.push(...live)
    }
    let clearance=focus?29:72
    const progress=(time-started)/.36
    for(const o of visible){
      const {kind,image}=o,u=round(o.x),v=round(o.y)
      const img=image?image(time,beaconLit,campLit):fieldImage(o,time,hx,field,attacker)
      const selected=at(focus,o)
      const working=action&&at(field?.working,o)&&progress<1
      const shake=working?round(2*sin((progress-.18)*29)*(1-progress)):0
      const open=kind==='ferry'||kind==='bunting'||kind==='wreck'
      if(!open&&kind!=='ring'){
        const shade=round(img.width*.39)
        oval(g,u+2,v-2,shade,min(7,round(shade*.32)),'#251c4339')
      }
      if(courier&&v>hy&&!playerOnTop)player()
      const obscures=(x,y)=>v>y&&v-y<img.height-2&&abs(x-u)<img.width*.43+5
      const fade=!overview&&!open&&!flying&&image&&(obscures(hx,hy)||focus&&obscures(focus.x,focus.y))
      if(fade)g.globalAlpha=.41
      const bob=kind==='ferry'?round(1.6*sin(time*2)):
        kind==='drop'||kind==='wisp'?-4+round(2*sin(time*5)):0
      const base=v-img.height+bob+(kind==='ring'&&!flying?11:0)
      g.drawImage(img,u-(img.width>>1)+shake,base)
      if(kind==='beacon'&&beaconLit&&!overview)beam(g,u,v-77,time)
      if(fade)g.globalAlpha=1
      if(kind==='drop')glint(g,u+8,base+5,cream,1+(floor(time*4)&1))
      if(kind==='guardian'&&shielded)shield(g,u,v,time)
      if(o.max>0)health(g,u,base-5,o.hp,o.max,kind==='guardian'&&shielded)
      if(selected){
        clearance=img.height+16+(o.max>0||field?.hits?8:0)
        body={x:u,radius:max(16,img.width>>1),top:base-4,bottom:v+10}
      }
    }
    if(courier)player()
    if(action&&field?.working&&(action==='axe'||action==='pick')){
      const {x:u,y:v}=field.working
      harvestFX(g,u,v-9,{tree:action==='axe'?{r:0}:null,breaking:removed.some(p=>at(p,field.working)),
        side:hx>u?-1:1},progress,2)
    }
    if(field?.shots?.length)shots(g,field.shots,hx,hy,time)
    gulls(g,time)
    butterflies(g,time)
    for(const [i,s] of stations.entries()){
      if(overview&&!flyover)number(g,s.x,s.y,i+1)
      else if(!overview&&i<station)pennant(g,s.x+15,s.y-12)
    }
    marker=null
    if(overview)return
    if(current&&!inLesson){
      const tx=round(current.x),foot=round(current.y)
      // A pool or a boarding point on the dock has no separate sprite.
      if(focus&&!body)body={x:tx,radius:18,top:foot-18,bottom:foot+10}
      if(focus&&focus.kind!=='ring')ring(g,tx,foot,time,true,hx,hy)
      // A tree can be taller than the space above a nearby player on a
      // landscape phone. Keep its diamond on the crown, never off the map.
      if(focus?.kind==='tree')clearance=max(clearance,77)
      let ty=foot-clearance
      if(abs(tx-hx)<22&&ty>hy-44&&ty<hy+15)ty=hy-46
      const atLeft=tx<left+w*.32,atRight=tx>left+w*.68
      const safe=top+round((atLeft ? .23 : atRight ? .15 : 0)*min(h,204))+15
      if(tx>left+12&&tx<left+w-12&&foot>safe+12&&foot<top+h){
        marker={x:tx,y:max(ty,safe)}
        diamond(g,marker.x,marker.y,time)
        if(field?.hits)cuts(g,tx,marker.y+16,field.cuts||0,field.hits)
      }
      else{
        // Keep navigation away from top objectives and bottom touch controls.
        const dx=tx-hx,dy=current.y-hy
        const k=min((dx<0?hx-left-24:left+w-24-hx)/abs(dx||.001),
          (dy<0?hy-top-h*.25:top+h*.73-hy)/abs(dy||.001))
        if(hypot(dx,dy)>27){
          marker={x:round(hx+dx*k),y:round(hy+dy*k)}
          pointer(g,marker.x,marker.y,dx,dy,time)
        }
      }
    }
    if(attacker&&hypot(hx-attacker.x,hy-attacker.y)<=42){
      const art=field.alert==='dodge'?'boots':'shield'
      const warning=cached('icon/'+art,()=>icon(art))
      const u=hx+(attacker.x<hx?20:-20),v=hy-29
      oval(g,u,v,11,11,ink)
      oval(g,u,v,10,10,field.windup>.25?'#cf3247':'#ff9933')
      g.drawImage(warning,u-9,v-9,18,18)
    }
    if(action&&!flying&&!sailing&&(!field||name==='reel')){
      const t=(time-started)/.6
      if(t>=0&&t<1){
        const shine=cached('icon/'+action,()=>icon(action))
        const u=hx+20,v=hy-25-round(19*t)
        g.globalAlpha=min(1,4*(1-t))
        g.drawImage(shine,u-11,v-11)
        for(let j=0;j<6;j++){
          const a=j*Math.PI/3+.3+step
          glint(g,u+round((9+14*t)*cos(a)),v+round((9+14*t)*sin(a)),gold,1)
        }
        g.globalAlpha=1
      }
    }
  }
  return {draw,point,onMarker}
}
