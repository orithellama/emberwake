import {spriteSize} from './footprints.js'
// All sprites are painted on an integer grid. Layers can be outlined before
// compositing, which keeps the silhouettes readable over any terrain.
const ink = '#231830'
const bark = ['#44263f','#744059','#ab5961','#df8b67','#ffcb86']
const gem = ['#3a376c','#365784','#2b859d','#36cabb','#90f4cd','#f3ffda']
const leaf = [
  ['#302446','#41416d','#366683','#368b95','#43b4ad','#72dcc5','#acf6db','#fffcc9'],
  ['#371934','#6a2149','#982947','#c93e46','#ee5a41','#ff8a43','#ffca66','#fff1ad'],
  ['#50365b','#874f77','#c07c89','#e3a281','#f0c778','#ffe48c','#ffefc2','#fffcee'],
  ['#241839','#382052','#56337b','#664690','#8466bd','#ac83e6','#ceaff8','#ffe4f9'],
  ['#23203a','#392a5a','#50417d','#4d6295','#4586b5','#70b8cb','#7adfd3','#c2fcdb']
]
// The orchard has cooler mature crowns, mint saplings and silver-tipped
// fruit trees. Keep these tints shared across standing and falling poses.
const orchard = [
  ['#202537','#253f46','#245847','#28744a','#439953','#77c25e','#b5df77','#fff5bd'],
  ['#23283d','#263c50','#245360','#206d63','#27876d','#42ad74','#8ed580','#eaf7ba'],
  ['#24243c','#2b414a','#2a634a','#398548','#62aa4d','#90cf58','#d3e67c','#fffab6'],
  ['#292538','#323e4d','#33554a','#466d43','#5d9145','#83b547','#b7d95b','#fff3a5']
]
const stone = ['#39253f','#5b3952','#885066','#b16b71','#e49a79','#ffd090']
const roofs = [gem, ['#512d52','#813354','#b64153','#dc6253','#ffa961','#ffdf97'],
  ['#412b59','#5b417f','#7556ae','#9a7cdd','#c2aaf3','#ffddd1']]
const gold = ['#6c3649','#ad5548','#ed904b','#ffca61','#fff3ad']

function grid(w,h,seed) {
  const cells = new Array(w*h)
  let dx = 0, dy = 0
  function offset(x=0,y=0) { dx=x; dy=y }
  function rand(n) {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
    return Math.floor((seed / 4294967296) * n)
  }
  function dot(x,y,c) {
    x += dx; y += dy
    if(x>=0 && x<w && y>=0 && y<h) cells[x+y*w] = c
  }
  function box(x,y,a,b,c) {
    for(let i=0;i<b;i++) for(let j=0;j<a;j++) dot(x+j,y+i,c)
  }
  function oval(x,y,a,b,c) {
    for(let i=-b;i<=b;i++) {
      const span = Math.floor((a+.5)*Math.sqrt(1-(i/(b+.5))**2))
      box(x-span,y+i,2*span+1,1,c)
    }
  }
  function line(x,y,x2,y2,c) {
    const steps = Math.max(1,Math.abs(x2-x),Math.abs(y2-y))
    for(let i=0;i<=steps;i++) dot(Math.round(x+(x2-x)*i/steps),Math.round(y+(y2-y)*i/steps),c)
  }
  function path(c,...xy) {
    for(let i=0;i<xy.length-2;i+=2) line(xy[i],xy[i+1],xy[i+2],xy[i+3],c)
  }
  function poly(c,...xy) {
    const ys=xy.filter((_,i)=>i%2)
    for(let y=Math.min(...ys);y<=Math.max(...ys);y++) {
      const xs=[]
      for(let i=0,j=xy.length-2;i<xy.length;j=i,i+=2) {
        const x1=xy[j], y1=xy[j+1], x2=xy[i], y2=xy[i+1]
        if((y1>y)!==(y2>y)) xs.push(Math.round(x1+(x2-x1)*(y-y1)/(y2-y1)))
      }
      xs.sort((a,b)=>a-b)
      for(let k=0;k<xs.length;k+=2) box(xs[k],y,xs[k+1]-xs[k]+1,1,c)
    }
    path(c,...xy,xy[0],xy[1])
  }
  function edge() {
    const copy=cells.slice()
    for(let i=0;i<copy.length;i++) if(!copy[i] && (
      (i%w && copy[i-1]) || (i%w!==w-1 && copy[i+1]) || copy[i-w] || copy[i+w]
    )) cells[i]=ink
  }
  function finish() {
    edge()
    const canvas=document.createElement('canvas')
    canvas.width=w; canvas.height=h
    const ctx=canvas.getContext('2d')
    for(let y=0;y<h;y++) for(let x=0;x<w;) {
      const color=cells[y*w+x], start=x++
      while(x<w && cells[y*w+x]===color) x++
      if(color) { ctx.fillStyle=color; ctx.fillRect(start,y,x-start,1) }
    }
    return canvas
  }
  return {w,h,rand,offset,dot,box,oval,line,path,poly,edge,finish}
}

// The glints on harvestable plants match their backpack icons.
const berries=[
  ['#ae3556','#ff654c','#ffde81'],['#c0304b','#ff9c22','#fff386'],
  ['#8884b7','#dfedff','#ffffff'],['#5e338e','#9450cf','#ffcdff'],
]
const cactusTips=[
  ['#289a8c','#73e0ae','#fff386'],['#217fa8','#35d5df','#ffffff'],
  null,['#9450cf','#d98dfa','#ffcdff'],
]
function fruit(g,x,y,tint=berries[0]) {
  const {oval,box,dot}=g
  oval(x,y,2,2,ink)
  box(x-1,y-1,3,3,tint[0])
  box(x-1,y-1,2,2,tint[1])
  dot(x-1,y-1,tint[2])
}

// Scalloped bunches of leaves. Each lobe has a ragged underside, smaller
// leaf clusters on top, and a few individual leaves catching the sunlight.
function tuft(g,x,y,r,tint,shade=0) {
  const {rand,box,dot,oval,line}=g
  const c=n=>tint[Math.min(7,Math.max(0,n+shade))]
  const b=Math.round(r*.68), lobes=[]
  for(let i=0;i<10;i++) {
    const angle=Math.PI*i/5
    const a=Math.min(b-1,2+rand(2)+Math.floor(r/9))
    lobes.push([Math.round(Math.cos(angle)*(r-a)),Math.round(Math.sin(angle)*(b-2))+rand(2),a])
  }
  for(let j=0;j<2;j++) {
    const d=1-j
    oval(x,y+d,r-1+d,b+d,c(j*2))
    for(const [u,v,a] of lobes) {
      oval(x+u,y+v+d,a+d,a-1+d,c(j ? (v<0?4:v>2?1:3) : 0))
    }
  }
  oval(x-1,y-2,r-2,b-2,c(4))
  for(let i=0;i<r*3;i++) {
    const u=rand(r*2)-r,v=rand(2*b)-b
    if((u/(r-1))**2 + (v/(b-1))**2>1) continue
    const k=3+rand(3)-(v>1?2:0)-(u>r/2?1:0)
    oval(x+u,y+v,1+rand(2),1+rand(2),c(k))
  }
  for(let i=0;i<r*2;i++) {
    const u=rand(r*2)-r,v=rand(2*b)-b
    if((u/(r-1))**2 + (v/(b-1))**2>1) continue
    const k=v>1?3:(u+v<0?6:5), side=rand(2)?-1:1
    line(x+u,y+v,x+u+side,y+v-1,c(k))
    dot(x+u+side,y+v,c(k-1))
    if(rand(4)===0) box(x+u-1,y+v-2,2,1,c(k+1))
  }
}

function tree(g,v,tint,frame) {
  const blooming=tint===leaf[0]
  if(blooming)tint=orchard[v]
  const {offset,w,h,poly,path,edge,box,dot,oval,line,rand}=g
  const [a,b,c,d,e]=bark
  offset(Math.floor(w/2),h-2)
  poly(a, -15,-1,-9,-5,-5,-12,-6,-19,-14,-24,-17,-32,-12,-27,-5,-25,
    -8,-37,-2,-37,1,-29,11,-37,14,-34,6,-23,14,-27,11,-21,5,-18,
    4,-13,7,-6,15,-2,7,-2,4,-3,6,0,1,-1,-2,-6,-4,-1,-9,0,-6,-5)
  poly(b, -13,-2,-8,-5,-4,-13,-5,-20,-12,-24,-5,-23,-2,-26,-5,-34,-1,-30,
    1,-26,9,-33,2,-23,3,-17,0,-12,6,-4,2,-6,-1,-10,-3,-5,-7,-1,-5,-7)
  path(c, -14,-1,-9,-5,-4,-12,-5,-20,-13,-24,-15,-28)
  path(d, -12,-2,-8,-5,-5,-11)
  path(c, -7,-1,-2,-9,-2,-14,0,-16,1,-19,0,-22,5,-29)
  path(c, 4,-12,7,-6,11,-4)
  path(b, 5,-1,0,-7,-1,-10)
  path(d, -5,-3,-3,-7,-2,-11)
  path(a, -4,-20,-3,-16,-2,-19,-4,-23)
  path(ink, 3,-4,-1,-9,0,-12,3,-15)
  oval(1,-16,2,3,a); oval(1,-16,1,2,ink)
  path(d, -1,-15,0,-13,2,-13,3,-14)
  box(0,-17,1,2,b); dot(0,-13,e); dot(-7,-6,e)
  line(-4,-9,-5,-7,c)
  path(a, 5,-9,11,-13,12,-16)
  path(c, 5,-10,10,-13,11,-15)
  line(10,-12,14,-12,a); line(11,-13,13,-13,tint[5]); dot(14,-14,tint[6])
  edge()
  const clusters=[
    [[0,31,16],[-16,32,11],[16,34,11],[3,40,14],[-9,43,13],[12,44,12],[-18,39,9],
      [-9,33,10],[6,33,9],[18,37,8],[0,51,13],[-12,51,10],[11,50,9],[-2,56,10]],
    [[0,30,14],[-13,35,10],[12,31,11],[-16,40,8],[15,39,9],[0,41,12],
      [-6,34,10],[9,44,10],[-8,45,11],[3,51,10]],
    [[0,28,12],[-12,31,9],[11,31,10],[-4,34,11],[7,40,11],[-11,41,9],
      [15,36,6],[1,46,9],[-4,48,7]],
    [[1,30,15],[-12,33,11],[14,34,11],[-16,38,10],[4,39,13],[-9,45,12],
      [16,44,11],[0,48,11],[12,50,10],[-8,53,10],[4,59,11]]
  ][v]
  for(const [x,y,r] of clusters) oval(x,-y,r,Math.floor(r*.71),tint[0])
  for(let i=0;i<clusters.length;i++) {
    const [x,y,r]=clusters[i]
    tuft(g,x,-y,r,tint,i===0?-1:i<3?0:i%3===0?0:1)
  }
  for(let i=0;i<clusters.length*2;i++) {
    const [u,v,r]=clusters[rand(clusters.length)]
    const x=u+rand(2*r-4)-r+2, y=-v+rand(r)-Math.floor(r/2)
    const col=rand(2)?6:5
    dot(x,y,tint[col])
    dot(x+1,y-1,tint[col-1])
    box(x+3,y,2,1,tint[col-1])
    dot(x+2,y+2,tint[col])
  }
  // Hanging tendrils, with bright fruit set against the cooler leaves.
  for(let i=0;i<10;i++) {
    const side=i%2?1:-1
    const x=side*(8+rand(Math.floor(w/2)-11))
    let bottom=-60
    for(const [u,y,r] of clusters) {
      const q=1-((u-x)/r)**2
      if(q>0) bottom=Math.max(bottom,-y+Math.floor(Math.sqrt(q)*r*.65))
    }
    if(bottom<-40) continue
    const end=bottom+rand(5)+(v===1?6:2), swing=frame%2 && i%3===0 ? -1:0
    line(x,bottom-4,x+swing,end,tint[1])
    for(let y=bottom-2;y<end-1;y+=3) {
      const k=side*(rand(2)?1:-1)
      line(x+k,y,x+k+swing,y+1,tint[4])
      dot(x+2*k,y,tint[5])
    }
    if((i+v)%3===0) fruit(g,x+swing,end)
    else dot(x+swing,end,tint[4])
  }
  if(blooming){
    // Spring flowers sit in groups on the lit shelves. The two mature
    // variants flower most heavily, with moss spreading up their roots.
    for(let i=0;i<(v%2===0?11:4);i++){
      const [u,y,r]=clusters[rand(clusters.length)]
      const x=u+rand(r)-Math.floor(r/2),top=-y+rand(5)-4
      oval(x,top,2,2,tint[2])
      box(x-1,top-1,3,3,'#e36a88');box(x-2,top-1,2,2,'#ffae9d')
      box(x-1,top-2,2,2,'#ffe0b6');box(x+1,top,2,1,'#ffb888')
      dot(x,top,'#fff6af');dot(x+2,top-2,'#fff6bf')
      if(i%3===1){
        box(x+3,top+2,2,1,'#ff9883');dot(x+3,top+1,'#fff1b2')
        dot(x-2,top+3,'#ffcca8')
      }
    }
    for(const side of [-1,1]){
      const x=side*8
      path(tint[2],x,-6,x+side*4,-3,x+side*6,-3)
      path(tint[4],x,-6,x+side*2,-5,x+side*4,-7)
      box(x+side*4,-7,2,1,tint[6])
      dot(x+side*3,-4,tint[5])
    }
  }
}

function crystal(g,x,y,h,s,t) {
  const {path,poly,dot}=g
  const k=Math.max(2,Math.round(h/4)), yy=y-h, m=yy+k+1
  poly(ink,x-k,y,x-k+s,m,x+s,yy-1,x+k+s,m,x+k,y)
  poly(t[2],x-k+1,y-1,x-k+1+s,m,x+s,yy,x+s+1,m,x+1,y-1)
  poly(t[4],x-k+1+s,m,x+s,yy,x+s+1,m)
  poly(t[1],x+s+1,m,x+k+s-1,m,x+k-1,y-1,x+1,y-1)
  path(t[3],x-k+1,y-2,x-k+s+1,m,x+s,yy)
  path(t[4],x,y-3,x+s,m,x+k+s-1,m)
  dot(x+s,m,t[5]); dot(x-k+s+1,m,t[5])
}

function boulder(g,x,y,s=1) {
  const {poly,path,offset,dot}=g
  const [a,b,c,d,e,f]=stone
  // Local coordinates from the base, optionally mirrored.
  offset(x,y)
  const draw=(color,...pts)=>poly(color,...pts.map((v,i)=>i%2?v:s*v))
  draw(ink,-12,-3,-10,-9,-4,-14,3,-15,9,-10,12,-3,10,-1,3,0,-8,-1)
  draw(a,-11,-3,-9,-9,-4,-13,3,-14,8,-9,11,-3,5,-1,-8,-2)
  draw(b,-11,-3,-9,-9,-4,-13,3,-14,5,-10,-1,-6,-4,-3,-9,-2)
  draw(d,-9,-9,-4,-13,3,-14,5,-10,1,-9,-3,-9,-6,-7)
  draw(c,-11,-4,-9,-8,-6,-7,-8,-4)
  draw(e,-8,-10,-4,-13,2,-13,-2,-11,-6,-10)
  draw(c,6,-10,8,-9,10,-4,7,-6)
  path(f,-6*s,-12,-4*s,-13,-1*s,-13)
  path(a,-6*s,-3,-4*s,-6,-2*s,-6,0,-9)
  dot(-9*s,-6,f);dot(2*s,-7,c)
  offset()
}

function fungus(g,x,y,small=false,realm=0) {
  const {dot,box,oval,line}=g
  const r=small?3:6,b=small?3:5
  const palette=realm===3||realm===4 ? ['#6b3d9b','#9872cd','#dda9ff'] : ['#a82a51','#ef4246','#ff844a']
  box(x-(small?1:2),y-b,r-1,b+1,'#98626b')
  box(x-(small?1:2),y-b+1,r-2,b,'#ffcc90')
  line(x-1,y-b+1,x-1,y,'#fff2bc')
  oval(x,y-b-1,r-1,2,ink)
  oval(x,y-b-1,r-2,1,'#ff9b74')
  oval(x,y-b-r+1,r-1,r-1,palette[0])
  oval(x,y-b-r,r-2,r-2,palette[1])
  oval(x,y-b-2,r,1,palette[0])
  box(x-r+1,y-b-3,2*r-2,2,palette[1])
  line(x-r+2,y-b-r,x-1,y-b-r*2+3,palette[2])
  box(x-r+2,y-b-r,2,small?1:2,'#fff3c9')
  if(!small) {
    box(x+1,y-b-r-2,2,2,'#ffd9a1')
    box(x+3,y-b-4,2,1,'#ffb594')
    box(x-1,y-b-3,2,1,'#fff3c9')
  }
  dot(x+1,y-b-r+1,'#ffe9b9')
}

function wild(g,kind,v,t,realm,frame) {
  const {dot,box,oval,line,path,poly,edge,w,h,rand}=g
  const cx=Math.floor(w/2), by=h-2
  if(kind==='tree') tree(g,v,t,frame)
  if(kind==='rock'||kind==='ore') {
    boulder(g,cx,by-1,v%2?1:-1)
    if(kind==='ore') {
      const c=realm===0 ? gem : t
      // Grow a deposit from a central crystal and smaller leaning prisms.
      const side=v%2?-1:1
      crystal(g,cx-6*side,by-5,13+v,-4*side,c)
      crystal(g,cx+5*side,by-5,14-v,4*side,c)
      crystal(g,cx-1,by-6,17+v,-2*side,c)
      crystal(g,cx-7*side,by-3,8+v,-2*side,c)
      crystal(g,cx+4*side,by-2,10,2*side,c)
      for(let i=0;i<5;i++){
        const x=cx-6+rand(12),y=by-2-rand(6)
        box(x,y,2,2,c[1]);box(x,y,2,1,c[3]);dot(x,y,c[5])
      }
    }
    for(const s of [-1,1]) {
      const x=cx+s*(8+rand(3)), y=by-rand(3)
      oval(x,y-1,3,1,stone[0])
      oval(x,y-2,2,1,stone[1])
      box(x-2,y-3,3,1,stone[4])
    }
  }
  if(kind==='bush') {
    tuft(g,13,9,8,t)
    tuft(g,8,11,5,t,-1)
    tuft(g,19,11,5,t,-1)
    for(const [x,y] of [[5,12],[12,7],[20,13]]) fruit(g,x,y,berries[realm])
  }
  if(kind==='shroom') {
    fungus(g,8,by-1,false,realm)
    edge()
    fungus(g,15,by,true,realm)
  }
  if(kind==='flower') {
    const bloom=['#ffe081','#fff2c6','#fe5477','#ef94fc'][v]
    for(const [x,y] of [[3,6],[8,3],[10,8]]) {
      line(6,by,x,y,t[2])
      oval(x,y,2,1,bloom)
      box(x,y-2,1,5,bloom)
      dot(x,y,'#e96543')
    }
    path(t[5],3,10,5,11,7,11,10,10)
    dot(2,9,t[6])
  }
  if(kind==='log') {
    poly(bark[0],1,7,19,1,22,2,24,7,22,9,5,14,1,10)
    poly(bark[2],1,7,19,1,22,2,22,4,4,9)
    line(3,8,21,2,bark[3]);line(5,11,18,7,bark[1])
    line(8,9,16,6,bark[0])
    path(bark[0],12,6,9,3,9,2,12,4,13,6)
    box(9,2,2,1,bark[4])
    oval(5,10,4,4,ink);oval(5,10,3,3,bark[3])
    oval(5,10,2,2,bark[4]);oval(5,10,1,1,bark[2])
  }
  if(kind==='stump') {
    poly(bark[0],1,12,4,9,4,4,16,4,17,9,20,12,14,12,12,14,7,13,6,11)
    path(bark[2],2,12,5,9,5,5,6,7,6,10,8,12,9,7)
    path(bark[1],12,13,13,7,15,10,19,12)
    oval(10,4,7,3,ink);oval(10,4,6,2,bark[4])
    oval(10,4,4,1,bark[2]);box(8,3,4,2,bark[3]);dot(10,4,ink)
  }
  if(kind==='cactus') {
    for(const [x,y,end,r] of [[3,10,20,2],[18,6,16,3],[10,5,30,4]]) {
      oval(x,y,r,r,t[2]);box(x-r,y,2*r+1,end-y,t[2]);oval(x,end,r,2,t[2])
      box(x-r+1,y-1,r,end-y+2,t[4]);box(x-r+1,y,1,end-y,t[6])
      if(x!==10) box(Math.min(x,10),end-2,Math.abs(x-10),4,t[2])
      for(let j=y;j<end;j+=5) dot(x+1,j,t[5])
    }
    const tint=cactusTips[realm]||cactusTips[0]
    fruit(g,10,3,tint)
    fruit(g,19,5,tint)
  }
}

function lantern(g,x,y,frame) {
  const {box,oval,line,dot}=g
  line(x,y-4,x,y,ink)
  oval(x,y+3,3,4,ink)
  box(x-2,y+1,5,4,gold[1])
  box(x-1,y+1,3,4,gold[3])
  box(x-1,y+2,2,frame%2+1,'#fffada')
  dot(x,y+6,gold[2])
  box(x-1,y,3,1,gold[2])
}

function arch(g,x,y,r,h,c) {
  g.oval(x,y+r,r,r,c)
  g.box(x-r,y+r,r*2+1,h-r,c)
}

function windowPane(g,x,y,h=12,r=gem) {
  const {box,dot,path}=g
  arch(g,x,y,5,h,ink)
  arch(g,x,y+1,4,h-2,bark[0])
  arch(g,x,y+2,3,h-3,gold[2])
  box(x-3,y+5,7,h-6,gold[3])
  box(x-3,y+7,7,h-8,gold[4])
  // Stained fanlight and curtains framing a strip of candlelight.
  path(r[3],x-3,y+5,x-1,y+3,x+1,y+3,x+3,y+5)
  for(const d of [-1,1]){
    box(x+d*3,y+7,1,h-8,gold[2])
    box(x+d*2,y+7,1,2,gold[3])
    dot(x+d*2,y+h-2,gold[3])
  }
  box(x,y+1,1,h-1,bark[0])
  box(x-4,y+6,9,1,bark[0])
  box(x-6,y+h,13,2,bark[0])
  box(x-6,y+h,12,1,bark[3])
  dot(x-2,y+4,gold[4]);dot(x,y+6,gold[2])
}

function doorway(g,x,by) {
  const {box,oval,path,dot}=g
  const y=by-21
  arch(g,x,y,8,22,ink)
  arch(g,x,y+1,7,21,bark[2])
  arch(g,x,y+2,6,20,ink)
  arch(g,x,y+3,5,19,bark[1])
  box(x-5,y+7,10,14,bark[2])
  for(let i=-5;i<=5;i+=3) {
    box(x+i,y+7,1,14,bark[0])
    box(x+i+1,y+9,1,9,bark[3])
  }
  oval(x,y+6,3,3,ink)
  oval(x,y+6,2,2,gold[3]);dot(x-1,y+5,gold[4])
  box(x-3,y+6,7,1,bark[0]);box(x,y+4,1,6,bark[0])
  for(const yy of [y+11,y+18]) {
    box(x+2,yy,4,2,ink);dot(x+3,yy,gold[2])
  }
  oval(x-3,y+14,1,1,ink);dot(x-3,y+14,gold[3])
  box(x-9,by+1,19,3,ink);box(x-8,by+1,17,1,stone[4])
  path(stone[2],x-8,by+2,x+7,by+2)
}

// Local timber and metalwork are shared by a district. Sunlight strikes
// the left slope, while the return wall sits under the lower roof.
const slate=['#24223f','#383f72','#45649c','#5096bd','#85deeb','#e5ffef']
const copper=['#572343','#893554','#bd5741','#ed843e','#ffbf61','#fff5bd']
const moss=['#222c46','#275056','#34816c','#64b96e','#aae57e','#edffb6']
const tileSets=[
  [gem,roofs[1],moss,slate],
  [copper,roofs[1],slate,roofs[2]],
  [slate,gem,copper,moss],
  [roofs[2],slate,gem,roofs[1]]
]
const tile=(realm,v)=>(tileSets[realm]||tileSets[0])[v&3]
const plaster=[
  ['#a85551','#d47958','#fac47c','#ffe1a4'],['#79364a','#b24b43','#e47a49','#ffbb68'],
  ['#995a6e','#cb887c','#ffe0ab','#fff4cb'],['#473259','#765283','#b089a5','#efd0cb']
]

function planter(g,x,y,w,t,realm,frame){
  const {box,oval,rand,dot}=g,petal=leaf[realm]||leaf[0]
  const bloom=['#fc6171','#ffbe49','#fff7d4','#ed87f4'][realm]||gold[4]
  box(x,y,w,5,ink);box(x+1,y+1,w-2,3,bark[1]);box(x+1,y+1,w-3,1,bark[3])
  for(let j=0;j<w-1;j+=3){
    const u=x+j+1,z=y-rand(2)
    oval(u,z,2,1,petal[1]);box(u-1,z-1,2,2,petal[3]);dot(u-1,z-1,petal[5])
    if(rand(3)){
      box(u,z-2,2,2,bloom);dot(u,z-2,gold[4])
      if(frame%2)dot(u+1,z-2,t[5])
    }else box(u+1,z+1,1,2+rand(3),petal[3])
  }
}

// Tapered courses of interlocking slate, with a deep overhanging fascia.
function shingles(g,t,x,y,w,h,left,right){
  const {poly,box,rand}=g
  poly(ink,x-2,y-1,x+w+1,y-1,right,y+h+3,left,y+h+3)
  for(let j=0;j<h;j++){
    const a=x+Math.round((left+1-x)*j/h),b=x+w+Math.round((right-1-x-w)*j/h)
    const row=Math.floor(j/4),d=j%4
    for(let i=a;i<b;i++){
      const seam=(i-Math.round(j*.5)+row*3+60)%6
      const shade=seam===0||d===3?0:seam===1&&d===0?3:d===2?1:2
      const tone=Math.min(4,shade+(j<6||i-a<5?1:0)+(rand(35)===0?1:0))
      g.dot(i,y+j,t[tone])
    }
  }
  box(x-1,y-1,w+2,2,t[2]);box(x,y-1,w-1,1,t[4])
  box(left,y+h,right-left+1,4,ink);box(left+1,y+h,right-left-1,2,bark[1])
  box(left+1,y+h,right-left-2,1,bark[3])
  for(let i=left+2;i<right-1;i+=5)box(i,y+h+1,2,2,bark[0])
}
function gable(g,x,y,r,h,t,wall){
  const {path,poly,box,line,oval,dot}=g
  const z=y+h
  poly(wall[2],x-r+2,z,x,y+2,x+r-2,z)
  for(const d of [-1,1]){
    const a=x+d*(r-5),b=x+d*r
    line(x,z-2,a,z-9,bark[1])
    poly(ink,x,y-1,a,z-7,b,z-4,b,z+2,b-d*4,z+1,x,y+7)
    path(bark[2],x,y+4,a,z-3,b,z)
    path(t[3],x,y+2,a,z-5,b,z-2)
    path(d<0?t[5]:t[4],x,y,a,z-6,b,z-3)
    box(b-1,z,3,2,gold[1]);dot(b-1,z,gold[3])
  }
  box(x-1,y+6,3,h-6,bark[1]);box(x,y+6,1,h-6,bark[3])
  oval(x,y,2,2,ink);oval(x,y,1,1,gold[2]);dot(x-1,y-1,gold[4])
}
function roseWindow(g,x,y,r,t,frame){
  const {box,oval,dot}=g
  oval(x,y,r+1,r+1,ink);oval(x,y,r,r,t[2]);oval(x,y,r-1,r-1,gold[2])
  oval(x,y+1,r-2,r-2,gold[4])
  box(x-r,y,2*r+1,1,ink);box(x,y-r,1,2*r+1,ink)
  dot(x-1,y-2,frame%2?'#fffcdc':gold[3]);dot(x,y,gold[3])
}

function house(g,v,frame,realm) {
  const {box,dot,oval,line,path,poly,edge}=g
  const t=tile(realm,v),wall=plaster[realm]||plaster[0]
  const y=[10,6,14,9][v],z=[39,40,37,40][v]
  // A terracotta chimney and a little banner in the crosswind.
  masonry(g,41,5,9,19)
  box(39,2,13,5,ink);box(40,3,11,2,stone[2]);box(40,3,7,1,stone[4])
  box(42,2,7,1,stone[1]);box(45,7,4,2,stone[0])
  if(v!==1){
    line(20,1,20,y,ink);dot(20,1,gold[4])
    poly(v===2?t[3]:'#d83e57',21,2,27,3,33,2+frame%2,30,5,32,6,27,7,21,6)
    box(22,3,2,2,gold[3])
  }else{
    box(16,2,9,2,gold[2]);box(20,1,1,6,gold[4])
  }
  edge()
  // Recessed return wall, bright plaster bay and dressed stone footing.
  box(6,34,53,33,bark[0]);box(7,40,26,22,wall[2]);box(34,42,24,20,wall[1])
  masonry(g,6,61,53,6)
  box(9,39,22,6,wall[0]);box(34,40,23,6,bark[0])
  for(const x of [6,30,55]){
    box(x,39,4,25,bark[0]);box(x+1,40,2,23,bark[1]);box(x,46,1,14,bark[3])
    box(x-1,60,6,5,stone[1]);box(x-1,60,6,1,stone[3])
  }
  for(const x of [36,52]){
    box(x,46,5,12,ink);box(x+1,47,3,10,t[2])
    for(let i=0;i<4;i++)box(x+1,47+i*3,3,1,t[3])
  }
  windowPane(g,46,44,14,t)
  for(const d of [-1,1]){
    line(20+d*11,49,20+d*5,43,bark[0])
    line(20+d*11,48,20+d*5,42,bark[3])
  }
  doorway(g,20,66)
  if(v===2||v===3){
    poly(ink,8,46,12,40,28,40,33,46,33,48,8,48)
    for(let i=0;i<5;i++)box(12-i,41+i,17+i*2,1,t[4-Math.floor(i/2)])
    box(8,46,25,1,gold[2]);box(10,47,2,5,bark[1]);box(28,47,2,5,bark[1])
  }else{
    box(6,40,26,4,bark[0]);box(7,40,23,1,bark[3])
    for(let i=0;i<4;i++)box(11+i*6,41,2,2,bark[2])
  }
  shingles(g,t,20,y,22,40-y,34,63)
  path(t[4],42,y,52,27,62,39);path(ink,43,y,53,27,63,39)
  gable(g,20,y,18,z-y,t,wall)
  if(v===1||v===3){
    windowPane(g,20,23,14,t)
    for(const x of [12,26])box(x,32,2,6,bark[1])
  }else roseWindow(g,20,31,5,t,frame)
  // The dormer projects from the roof. Its cast shadow follows the slope.
  const top=v===1?12:v===2?19:16
  poly(t[0],44,top,52,top+3,58,36,38,36,35,29)
  box(38,27,15,9,ink);box(39,27,13,7,wall[1])
  if(v===2){
    box(37,23,17,3,ink);box(37,23,17,1,gold[3])
    box(39,21,13,2,t[3]);box(41,20,9,1,t[4])
  }else gable(g,45,top,10,29-top,t,wall)
  roseWindow(g,45,29,4,t,frame)
  box(37,34,17,2,ink);box(38,34,14,1,bark[3])
  if(v===3)planter(g,38,35,14,t,realm,frame)
  planter(g,37,59,19,t,realm,frame)
  for(const x of [5,57]){
    box(x-2,62,5,6,ink);box(x-1,65,3,2,bark[3])
    planter(g,x-3,62,7,t,realm,frame)
  }
  lantern(g,32,47,frame)
}

function market(g,v,frame,realm) {
  const {box,oval,dot,path,poly,line,edge}=g
  const canvas=tile(realm,v+1),accent=tile(realm,v+2)
  for(const x of [6,51]){
    box(x,1,4,50,ink)
    box(x+1,2,2,48,bark[1]);box(x+1,2,1,47,bark[3])
    oval(x+1,3,2,2,gold[2]);dot(x,2,gold[4])
  }
  box(9,18,43,24,bark[0]);box(11,21,39,14,ink)
  box(12,26,37,2,bark[1]);box(13,26,35,1,bark[3])
  for(let i=0;i<6;i++){
    const x=15+i*6,c=tile(realm,i)
    oval(x,25,1,1,c[2]);dot(x,23,gold[1]);dot(x-1,24,c[4])
  }
  // Thick oiled countertop, copper studs and carved corner braces.
  box(7,36,47,13,bark[0]);box(3,37,55,4,ink)
  box(4,37,53,1,bark[4]);box(4,38,53,1,bark[2])
  for(let i=0;i<6;i++){
    const x=10+i*7
    box(x,40,6,8,bark[1]);box(x,41,1,6,bark[3]);box(x+1,41,3,5,bark[2])
    dot(x+3,46,bark[0])
  }
  for(let i=0;i<3;i++){
    const x=11+i*13,c=tile(realm,v+i)
    box(x,34,12,3,ink);box(x+1,35,10,2,bark[2]);box(x+1,35,9,1,gold[3])
    switch((v+i)%4){
      case 0: // Orchard pyramid
        for(let j=0;j<5;j++){
          const u=x+2+j%3*4+(j<3?0:2),y=j<3?33:30
          oval(u,y,2,1,ink);oval(u,y-1,1,1,['#ff535c','#ff943a','#fbd758','#b780ff'][realm&3])
          dot(u-1,y-2,gold[4]);dot(u,y-3,moss[4])
        }
        break
      case 1: // Cut crystals
        for(let j=0;j<3;j++){
          const u=x+2+j*4,y=j===1?25:29
          poly(c[2],u-2,y+3,u,y,u+2,y+3,u+1,34,u-1,34)
          line(u,y,u,32,c[4]);dot(u-1,y+3,c[5])
        }
        break
      case 2: // Flasks with wax seals
        for(let j=0;j<2;j++){
          const u=x+3+j*5,t=j?gem:roofs[2]
          oval(u,32,2,2,t[2]);box(u-1,28,3,5,t[3]);box(u-1,27,3,1,gold[2])
          box(u-1,30,1,2,t[5]);dot(u,31,t[4])
        }
        break
      case 3: // Bolts of dyed fabric
        for(let j=0;j<3;j++){
          const u=x+1+j%2,y=32-j*3,t=tile(realm,j)
          box(u,y,10,3,t[1]);box(u+1,y,8,1,t[4]);box(u+4,y,2,3,gold[3])
        }
    }
  }
  edge()
  // Covered jeweller, spice merchant, silk pavilion and vintner.
  if(v===1){
    shingles(g,canvas,10,4,40,13,1,59)
    for(const x of [9,51]){
      path(gold[3],x-6,16,x,7,x+6,16)
      oval(x,16,2,2,ink);oval(x,16,1,1,gold[2])
    }
  }else{
    const tip=v===2?1:4
    poly(ink,1,17,8,4,30,tip,52,4,59,17,59,21,1,21)
    for(let i=0;i<7;i++){
      const a=9+i*6,b=2+i*8,y=tip+Math.round((4-tip)*Math.abs(i-3)/3)+1
      const stripe=i%2?(v===3?accent:['#9a5655','#da8963','#ffbd86','#ffe2a0','#fff2c9']):canvas
      poly(stripe[3],a,y,a+6,y,b+7,16,b,16)
      poly(stripe[2],a+4,y,a+6,y,b+7,16,b+4,16)
      line(a,y+1,b,16,stripe[4]);line(b+1,15,b+7,15,stripe[4])
      box(b,16,8,4,stripe[1])
      if(v===2){
        poly(stripe[2],b,18,b+7,18,b+4,22)
        path(gold[2],b,18,b+4,21,b+7,18)
      }else{
        oval(b+3,19,3,3,ink);oval(b+3,18,3,3,stripe[2])
        box(b+1,17,6,2,stripe[3]);dot(b+1,19,stripe[4])
      }
    }
    path(ink,6,5,8,3,30,tip-1,52,3,54,5)
    path(gold[3],9,4,30,tip,51,4)
  }
  oval(30,11,7,7,ink);oval(30,11,6,6,gold[2]);oval(30,11,5,5,canvas[0])
  path(gold[3],26,10,30,9,34,10);line(30,8,30,14,gold[3]);box(28,14,5,1,gold[3])
  for(const x of [27,33]){
    dot(x,11,gold[3]);box(x-1,12,3,1,gold[4])
  }
  lantern(g,7,25,frame);lantern(g,52,25,frame+1)
  for(const x of [6,54]){
    box(x-4,43,9,8,ink);box(x-3,44,7,5,bark[1]);box(x-1,45,4,4,bark[3])
    box(x-3,47,7,1,bark[0]);planter(g,x-4,41,9,canvas,realm,frame)
  }
  poly(ink,20,38,40,38,40,47,30,51,20,47)
  poly(canvas[1],21,38,39,38,39,46,30,50,21,46)
  box(21,38,19,2,canvas[3]);path(gold[2],21,45,30,49,39,45)
  for(const x of [24,30,36]){
    path(gold[3],x-2,43,x,41,x+2,43,x,45,x-2,43);dot(x,43,gold[4])
  }
}

function masonry(g,x,y,w,h,light=0) {
  const {box,rand}=g
  box(x,y,w,h,stone[0])
  for(let i=0;i<h;i+=5) {
    let a=x
    while(a<x+w-1) {
      const b=Math.min(a+(i%2===0&&a===x?4:8)+rand(3),x+w)
      const k=Math.max(0,Math.min(3,light+1+(a<x+w/2?1:0)-(a>x+w*.75?1:0)+(rand(5)===0?1:0)))
      box(a,y+i,b-a-1,Math.min(4,h-i),stone[k])
      box(a,y+i,b-a-1,1,stone[k+1])
      a=b
    }
  }
}

function cornice(g,x,y,w) {
  const {box}=g
  box(x,y,w,6,ink);box(x+1,y+1,w-2,1,stone[4])
  box(x+1,y+2,w-2,1,stone[2]);box(x+2,y+3,w-4,2,stone[1])
  for(let i=x+3;i<x+w-4;i+=5) box(i,y+3,2,2,gold[2])
}

function tower(g,v,frame,realm) {
  const {box,oval,line,path,poly,dot,edge}=g
  const r=tile(realm,v)
  for(const x of [11,52]) {
    masonry(g,x-7,54,15,37)
    windowPane(g,x,61,15,r)
    cornice(g,x-9,85,19)
    cornice(g,x-10,52,21)
    poly(ink,x-10,53,x-6,45,x,29,x+6,45,x+10,53)
    poly(r[1],x-8,52,x-4,44,x,33,x+4,44,x+8,52)
    poly(r[3],x-8,51,x-4,44,x,33,x-1,43,x-4,51)
    path(r[4],x-7,50,x-4,44,x-1,37)
    for(let i=0;i<3;i++) box(x-3-i*2,43+i*4,7+i*4,1,r[0])
    oval(x,31,2,2,ink);oval(x,31,1,1,gold[3]);dot(x,30,gold[4])
  }
  edge()
  box(14,32,36,62,ink)
  masonry(g,16,34,32,59)
  arch(g,32,67,12,25,ink);arch(g,32,68,11,24,stone[3])
  arch(g,32,69,10,23,stone[1]);arch(g,32,70,9,22,ink)
  doorway(g,32,93)
  for(const x of [19,45]) {
    box(x-3,63,6,28,ink);box(x-2,63,4,27,stone[2]);box(x-2,64,2,26,stone[4])
    cornice(g,x-4,88,9);lantern(g,x,71,frame)
  }
  cornice(g,11,59,42)
  for(const x of [21,32,43])windowPane(g,x,41,15,r)
  cornice(g,11,33,42)
  // The top of a town tower doubles as its skyline landmark.
  if(v===0||v===3){
    for(let j=0;j<=20;j++){
      const radius=Math.round(18*Math.sqrt(1-((j-16)/17)**2))-(v===3&&j<9?3:0)
      const y=12+j
      box(32-radius,y,2*radius+1,1,ink)
      for(let i=1-radius;i<radius;i++){
        const shade=Math.round(1+3*Math.max(0,1-Math.abs(i/radius+.38)*1.35))
        dot(32+i,y,r[shade])
      }
    }
    for(const s of [-1,1]){
      path(r[0],32,12,32+9*s,20,32+13*s,27,32+14*s,32)
      path(r[4],32,13,32+8*s,20,32+12*s,27,32+13*s,31)
      path(r[0],32,14,32+s*4,22,32+s*5,31)
      path(gold[3],32,12,32+s*3,22,32+s*4,31)
    }
    if(v===3){
      for(const d of [-1,1]){
        const x=32+d*17
        poly(ink,x-3,32,x,13,x+3,32)
        poly(r[2],x-2,30,x,17,x+2,30)
        line(x,16,x-1,29,r[4]);oval(x,14,1,1,gold[3])
      }
    }
  }else if(v===1){
    for(const d of [-1,1]){
      poly(ink,32,9,32+d*13,23,32+d*21,32,32,32)
      for(let j=0;j<5;j++){
        const w=4+j*4,y=15+j*4
        poly(r[d<0?3:1],32,y-4,32+d*(w-4),y-4,32+d*w,y,32+d*w,y+1,32,y+1)
        line(32,y,32+w*d,y,r[d<0?2:0])
        line(32,y-3,32+d*(w-4),y-3,r[d<0?4:2])
        line(32+d*(w-4),y-4,32+d*w,y,r[d<0?5:3])
      }
    }
    box(31,13,3,19,r[0]);box(31,14,1,18,gold[3])
    for(const x of [23,41])roseWindow(g,x,27,3,r,frame)
  }else{
    box(13,15,38,18,ink)
    masonry(g,15,17,34,15,1)
    for(const x of [16,24,32,40,48]){
      box(x-3,11,7,7,ink);box(x-2,12,5,5,stone[2])
      box(x-2,12,5,1,stone[5]);box(x-2,13,1,3,stone[4])
    }
    cornice(g,12,17,40)
    for(const x of [21,32,43]){
      arch(g,x,23,3,8,ink)
      box(x-1,25,3,7,r[2]);box(x-1,26,1,5,gold[4])
    }
  }
  cornice(g,10,32,44)
  for(let i=0;i<7;i++){
    const x=13+i*6
    oval(x,31,2,2,ink);oval(x,31,1,1,gold[2]);dot(x,30,gold[4])
  }
  oval(32,34,7,7,ink);oval(32,34,6,6,gold[2]);oval(32,34,5,5,r[0])
  if(v===0){
    oval(32,34,4,4,gold[3]);oval(34,32,4,4,r[0])
    dot(34,33,gold[4]);dot(30,32,gold[4])
  }else if(v===1){
    oval(32,34,4,4,gold[4]);path(ink,32,31,32,34,35,35);dot(32,34,gold[1])
  }else if(v===2){
    poly(gold[3],28,32,30,33,32,31,34,33,36,32,35,36,29,36)
    box(29,37,7,1,gold[4])
  }else{
    path(gold[3],28,34,32,30,36,34,32,38,28,34)
    box(31,33,3,3,r[4]);dot(32,34,gold[4])
  }
  dot(32,28,gold[4])
  // Projecting gallery with corbels, iron balcony and brass rails.
  for(const x of [15,24,40,49]){
    poly(ink,x-3,63,x+3,63,x,69)
    box(x-1,63,3,3,stone[3]);dot(x,66,stone[4])
  }
  for(let x=13;x<=51;x+=4){
    box(x,54,2,6,ink);dot(x,54,gold[2]);box(x,56,1,3,stone[2])
  }
  box(11,54,42,2,ink);box(12,54,40,1,gold[2])
  for(const x of [11,52]){
    const d=x<32?-1:1
    box(x+d*4,60,1,20,stone[4])
    if(v%2===0)planter(g,x-5,78,10,r,realm,frame)
    else{
      poly(ink,x-4,77,x+4,77,x+4,83,x,86,x-4,83)
      poly(r[2],x-3,78,x+3,78,x+3,82,x,85,x-3,82)
      box(x,78,1,5,gold[3]);box(x-2,80,5,1,gold[3])
    }
  }
  box(31,1,3,13,ink);box(32,2,1,12,gold[2])
  poly(tile(realm,v+1)[3],34,3,40,4,47,2+frame%2,44,6,47,8,39,10,34,9)
  box(35,5,3,3,gold[3]);dot(36,6,gold[4])
  oval(32,13,3,3,ink);oval(32,13,2,2,gold[2]);dot(31,12,gold[4])
}

function cave(g,v,frame,t) {
  const {box,oval,dot,line,path,poly,rand,edge}=g
  const [a,b,c,d,e,f]=stone
  poly(a,2,35,6,23,13,19,17,10,29,4,45,5,54,12,61,28,64,38,52,42,12,42)
  poly(b,4,35,8,23,14,20,17,11,29,5,40,6,50,13,56,25,44,37,8,38)
  poly(c,7,31,9,23,15,20,18,11,28,6,41,6,47,12,28,18,22,26)
  poly(d,17,17,18,11,30,5,43,6,49,10,36,10,33,13,23,13)
  path(e,19,11,30,5,39,5);path(f,22,10,29,6)
  path(a,11,22,19,19,22,13,29,12,32,10)
  path(d,7,28,10,23,17,21,21,16)
  poly(a,38,9,46,12,52,10,58,18,60,25,54,23,48,16,39,13)
  poly(c,45,12,51,9,55,13,56,18,52,15)
  line(48,11,51,10,e)
  // Faceted arch around the entrance.
  poly(a,12,40,14,26,23,15,36,12,45,16,54,26,54,40)
  poly(c,13,38,16,25,23,16,36,13,44,17,50,24,40,20,25,21)
  poly(b,36,15,44,16,51,24,54,37,48,32,43,22)
  path(e,16,24,24,16,35,13,41,15)
  path(d,17,26,25,19,33,17)
  poly(ink,15,40,18,29,25,20,32,18,41,20,48,28,52,40)
  poly('#160f25',20,39,22,31,26,24,34,22,42,27,47,39)
  poly(a,22,23,26,20,24,27)
  poly(b,35,18,39,19,37,25)
  poly(a,38,18,43,20,42,29,40,23)
  poly(c,37,18,38,21,40,19)
  poly(a,18,40,29,36,40,36,49,40)
  poly(b,17,41,31,38,43,40,51,41)
  box(27,39,6,1,c);box(35,41,7,1,c);box(30,37,3,1,b)
  if(frame%4!==3) {
    box(30,31,2,1,'#ff6166');box(35,31,2,1,'#ff6166')
    dot(31,31,'#ffdc87');dot(35,31,'#ffdc87')
  }
  edge()
  for(const x of [13,53]) {
    boulder(g,x,41,x===13?1:-1)
    crystal(g,x+(x===13?3:-3),37,10,x===13?2:-2,gem)
  }
  for(let i=0;i<7;i++) {
    const x=19+rand(25),y=8+Math.floor(Math.abs(x-31)/4)
    oval(x,y,2,1,t[2]);box(x-1,y-1,3,1,t[4]);dot(x-1,y-1,t[6])
  }
}

function dungeon(g,v,frame) {
  const {box,oval,line,path,poly,dot,edge}=g
  const r=roofs[2]
  // Stepped pediment and the recessed violet portal.
  poly(ink,12,66,12,21,22,17,36,3,50,17,60,21,60,66)
  poly(stone[1],13,65,13,22,23,18,36,5,49,18,59,22,59,65)
  masonry(g,15,23,43,41,-1)
  for(const s of [-1,1]) {
    path(stone[4],36,5,36+14*s,19,36+23*s,22)
    path(stone[0],36,9,36+12*s,21,36+19*s,23)
    path(gold[2],36,8,36+12*s,20,36+19*s,22)
  }
  arch(g,36,23,18,43,ink);arch(g,36,25,16,41,stone[3])
  arch(g,36,27,15,39,stone[1]);arch(g,36,29,13,37,ink)
  arch(g,36,31,12,35,r[3]);arch(g,36,32,11,34,r[1])
  arch(g,36,34,10,32,r[0]);arch(g,36,37,9,29,'#251637')
  arch(g,36,41,8,25,'#140c24')
  for(let i=0;i<4;i++) {
    const a=20-i*2,y=62+i*3
    box(a,y,73-a*2,3,ink);box(a,y,73-a*2,1,stone[2]);box(a,y+1,73-a*2,1,stone[0])
    box(a+3,y,15,1,stone[4]);box(35,y,5,1,stone[3])
  }
  for(const x of [13,59]) {
    box(x-7,20,15,48,ink);masonry(g,x-6,23,13,43,-1)
    box(x-4,30,9,25,ink);box(x-3,31,7,22,stone[1])
    box(x-2,31,1,22,stone[3])
    box(x+1,31,1,22,stone[0])
    cornice(g,x-9,22,19);cornice(g,x-9,56,19);cornice(g,x-11,64,23)
    poly(ink,x-7,22,x-6,11,x,1,x+6,11,x+7,22)
    poly(stone[2],x-5,20,x-5,12,x,3,x,20)
    poly(stone[0],x,20,x,3,x+5,12,x+5,20)
    line(x-4,11,x,4,stone[4])
    poly(ink,x,9,x+4,15,x,21,x-4,15)
    poly(r[3],x,11,x+2,15,x,19,x-2,15)
    line(x,13,x,16,r[5])
  }
  edge()
  // A floating sigil, paired braziers and rising violet sparks.
  oval(36,20,9,9,ink);oval(36,20,8,8,stone[3]);oval(36,20,7,7,stone[0])
  oval(36,20,6,6,ink)
  poly(r[3],36,14,41,20,36,26,31,20)
  poly(r[0],36,16,39,20,36,24,33,20)
  box(36,18,1,5,r[5])
  for(const x of [13,59]) {
    const k=frame%2===0?1:-1
    poly(ink,x-6,49,x+6,49,x+3,54,x-3,54)
    box(x-5,50,11,1,gold[2]);box(x-3,52,7,1,stone[2])
    poly(r[2],x-4,48,x-5,42,x-2,44,x+k,34,x+2,42,x+4,40,x+4,47,x+2,49,x-3,49)
    poly(r[4],x-3,48,x,41,x+k,45,x+3,44,x+2,48)
    box(x-1,46,2,3,r[5]);dot(x-3,37+k,r[4]);dot(x+4,34-k,r[5])
  }
  for(let i=0;i<7;i++) {
    const x=29+(i*7)%16, y=60-(i*13+frame%4*2)%21
    dot(x,y,r[3+i%3])
  }
}

export function scenery(kind,variant=0,realm=0,frame=0) {
  const v=variant&3
  const [w,h]=spriteSize(kind,v)
  const g=grid(w,h,5813*v+3001)
  const palette=leaf[realm]||leaf[0]
  if(kind==='house') house(g,v,frame,realm)
  else if(kind==='market') market(g,v,frame,realm)
  else if(kind==='tower') tower(g,v,frame,realm)
  else if(kind==='cave') cave(g,v,frame,palette)
  else if(kind==='dungeon') dungeon(g,v,frame)
  else wild(g,kind,v,palette,realm,frame)
  return g.finish()
}
