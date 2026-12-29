import {surface} from './actors.js'
import {W,H,hash,random} from '../world.js'

const {round,floor,sin,cos,abs,atan2,min,max,hypot}=Math
const sprites=new Map()
function sprite(key,w,h,flip,draw){
  if(!sprites.has(key)){
    const s=surface(w,h,flip)
    draw(s)
    sprites.set(key,s.finish())
  }
  return sprites.get(key)
}
export function skiffSprite(game){
  const f=floor(game.time*6)%4,flip=game.s.dir===3
  return sprite('boat'+f+flip,43,40,flip,({line,box,stamp,poly,oval})=>{
    const offset=f>1?1:0
    oval('#174369',21,37,16,2)
    line('Z',1+f,37,9,38,31,38,41-f,36)
    line('C',9,36,17,37,36,36,41,34)
    box('P',24,3,2,26)
    box('i',24,3,1,24)
    poly('R',23,3,12,4+offset,17,7,23,7)
    poly('G',26,7,39,24,26,26)
    poly('Z',26,7,31,16,26,23)
    poly('W',26,16,34,21,27,22)
    stamp(9,12,[
      'Y.........Y','IYIIIIIIIYI','SIIICCCIIIS','SIKNNNNNKIS','MKNZNNNTNKM','MKNZNNNTNKM','HUNNNNNNNUH','BHSIIIIISHB','RYRRYYRRYRR','HOYJJJJYOH','..YJUUUJY'
    ])
    poly('h',3,26,29,27,40,23,37,31,30,36,10,36,4,31)
    line('Y',4,26,30,27,40,23)
    line('i',5,28,29,29,37,26)
    line('G',6,31,29,32,36,29)
    line('H',10,34,30,35,35,31)
    for(const x of [10,20,30]){
      oval('P',x,31,2,2);oval('F',x,31,1,1)
    }
    box('K',2,30,5,5);box('C',2,31,3,1)
  })
}
function craft(sub,flip,f){
  return sprite('craft'+sub+flip+f,sub?50:30,sub?31:26,flip,({box,oval,line,poly,stamp})=>{
    if(sub){
      box('K',6,17,9,5)
      box('Y',7,12,2,13)
      box('P',3,12+f,3,13-f*2)
      box('Z',3,12+f,2,4)
      box('K',24,2,3,10)
      box('J',24,2,7,3)
      box('R',29,2,2,2)
      box('O',20,7,12,5)
      box('Y',21,7,8,3)
      oval('H',27,18,17,10)
      oval('O',27,17,17,9)
      oval('Y',27,15,15,7)
      box('F',17,10,15,2)
      line('B',16,25,18,29,34,29,37,25)
      for(const x of [17,25,36]){
        const r=x===36?7:3
        oval('P',x,17,r+1,r+1)
        oval('K',x,17,r,r)
        oval('G',x,16,r-1,r-1)
        oval('T',x+1,16,r-2,r-2)
        box('W',x-1,17-r+1,2,r>4?3:1)
      }
      box('J',42,21,5,3);box('W',45,21,3,3)
    }else{
      for(const d of [-1,1]){
        const k=12+d*3,a=f<2?1:-1
        poly('K',2,k+d*a,11,k-2,14,k+1,4,k+2+d*a)
        poly('Y',1,k+d*a,6,k,6,k+3,1,k+4+d*a)
      }
      oval('U',14,13,6,6);box('L',9,6,8,3);box('I',10,6,5,1)
      oval('O',21,12,7,7);oval('Y',21,10,7,6)
      oval('K',23,11,5,5);oval('N',23,11,4,4)
      stamp(21,8,['Z..T','Z..T','T..T'])
      box('W',18,5,5,1)
      line('G',15,17,19,21,25,19);box('Y',24,18,3,3)
    }
  })
}
function building(kind,done){
  const large=kind==='city'
  return sprite('dome'+kind+done,large?99:54,large?72:46,false,({box,line,poly,oval})=>{
    const lit=done?'m':'Y',metal='#4979a3'
    function dome(x,y,r,h){
      oval('U',x,y,r+2,5)
      box('K',x-r,y-h,r*2+1,h)
      box('G',x-r+3,y-h,r*2-6,h-2)
      for(let u=x-r+3;u<x+r;u+=5){
        box('P',u,y-h+2,3,h-4)
        for(let i=4;i<h-3;i+=4)box((u+i)%3?'Z':lit,u,y-h+i,2,2)
      }
      oval('P',x,y-h,r+1,5)
      oval('G',x,y-h-4,r,r-1)
      oval('#0f487a',x,y-h-3,r-2,r-3)
      for(let n=-r+3;n<r-2;n+=4){
        const v=3+round((r-4-abs(n))*abs(cos(n*.5+y)))
        box('#3996ab',x+n,y-h-v,3,v)
        box(lit,x+n,y-h-v,2,1)
      }
      line('T',x-r+1,y-h-6,x-r+3,y-h-r+3,x-5,y-h-r-1,x+4,y-h-r-1)
      line('Z',x-r+4,y-h-r+4,x-5,y-h-r+1)
      line('C',x-3,y-h-r+1,x+2,y-h-r+1)
      box('P',x-r-1,y-h,2*r+3,3)
      box(lit,x-r,y-h,2*r+1)
      box(metal,x-r,y-2,2*r+1)
      box('T',x-r,y-2,r,1)
      box('K',x-4,y-7,9,8);box('N',x-3,y-6,7,7)
      box(lit,x-2,y-6,5,2)
    }
    if(large){
      oval('N',49,61,46,9)
      oval('U',49,59,46,7)
      for(const x of [16,35,65,82]){
        const h=x%2?36:28
        box('K',x-5,h-5,12,56-h)
        box('G',x-3,h-5,5,56-h)
        box('Z',x-5,h-7,12,2)
        box(lit,x-1,h-19,2,13)
        oval('R',x,h-19,2,2)
      }
      dome(49,54,18,26)
      dome(16,58,11,13);dome(82,58,11,13)
      dome(49,65,12,7)
      line(lit,44,66,40,70);line(lit,54,66,58,70)
    }else if(kind==='archive'){
      oval('P',27,39,24,5)
      for(const x of [8,42]){
        box(metal,x,14,4,26);box('I',x,15,5,2);box('Y',x+1,9,2,4)
      }
      dome(27,39,13,13)
    }else if(kind==='air'){
      oval('U',27,39,21,5);oval('K',27,37,20,4)
      for(let i=-2;i<=2;i++){
        const x=27+i*8,y=12+abs(i)*7
        box('G',x-2,y,5,36-y);box('s',x+1,y,2,36-y)
        oval('g',x,y,5,7);oval('s',x,y-1,4,6)
        oval('m',x+1,y-2,3,4);box('C',x,y-5,2,2)
      }
    }else{
      oval('N',27,38,24,6);oval('U',27,35,24,6)
      for(const x of [10,20,37,28]){
        const y=x===28?5:x%3===1?18:12
        poly('q',x-5,37,x-6,y+8,x,y,x+5,y+7,x+6,34)
        poly(done?'J':'l',x,y,x+4,y+7,x-2,y+20,x-4,y+7)
        line('Z',x,y,x-4,y+7,x-3,y+13)
      }
    }
  })
}

// The Night Reef is built around spires of black glass. The small lanterns
// turn turquoise as gates and archives in the district come back online.
function towers(kind,done){
  const city=kind==='city'
  return sprite('spire'+kind+done,city?99:59,city?78:55,false,({box,oval,poly,line})=>{
    const x=city?49:29,y=city?68:45,lit=done?'T':'l'
    function tower(u,v,r,h){
      const apex=v-h
      poly('N',u-r,v,u-r,apex+13,u,apex,u+r,apex+13,u+r,v)
      poly('U',u-r+1,v,u-r+1,apex+13,u,apex+3,u,v)
      poly('q',u-r-2,apex+14,u,apex-3,u+r+2,apex+14)
      line(lit,u-r-2,apex+14,u,apex-3,u+1,apex+6)
      box('J',u-r-2,apex+14,2*r+5,2)
      box(lit,u-r-2,apex+14,r+2)
      for(let j=apex+20;j<v-3;j+=6){
        box(lit,u-r+2,j,2,3);box('p',u+1,j,2,3)
      }
      box('J',u-r,v-2,2*r,2)
    }
    const r=city?47:26
    oval('N',x,y,r,7);oval('U',x,y-3,r,6)
    oval('p',x,y-5,r-3,5);oval('N',x,y-5,r-5,4)
    if(city){
      oval('l',x,y-32,26,26);oval('N',x,y-32,24,24)
      for(const d of [-1,1]){
        tower(x+20*d,y-5,7,45)
        tower(x+35*d,y,6,32)
      }
      tower(x,y,12,61)
    }else{
      tower(10,44,4,27);tower(48,44,4,27)
      tower(x,y,9,39)
    }
    oval('J',x,y-4,9,13)
    oval('P',x,y-4,7,12)
    oval(lit,x,y-4,5,10)
    oval('q',x,y-3,4,8)
    box('U',x-10,y,21,5)
    box(lit,x-9,y+1,19)
    box('p',x-7,y+3,15)
  })
}

function turtle(s,x,y,flap,flip){
  const {oval,poly,box}=s
  for(const d of [-1,1]){
    const u=x+flip*3
    poly('s',u,y+d,u+flip*3,y+d*(8-flap),u-flip*3,y+d*4)
    box('m',u+flip*2,y+d*(7-flap),2)
    oval('g',x-flip*6,y+d*4,2,1)
  }
  oval('m',x+flip*8,y,3,3)
  box('N',x+flip*9,y-1)
  oval('m',x,y,6,5);oval('g',x,y,5,4)
  oval('s',x,y-1,3,2);box('m',x-2,y-2,2)
}

export function siteArt({kind},done,night){
  if(kind==='city'||kind==='archive')return night?towers(kind,done):building(kind,done)
  if(!night&&(kind==='air'||kind==='seam'))return building(kind,done)
  return sprite('reef'+kind+done+night,61,52,false,s=>{
    const {box,oval,line,poly}=s
    const light=done?'T':night?'l':'Y',hull=night?'U':'H'
    oval('N',30,44,27,6);oval(night?'U':'K',30,42,26,5)
    if(kind==='air'){
      for(let n=-2;n<3;n++){
        const x=30+n*10,y=10+abs(n)*8
        line('s',x,41,x+3,y+6,x,y)
        line('T',x-1,41,x+2,y+6,x-1,y)
        oval('G',x,y,8,6);oval('m',x,y-1,7,5);oval('Z',x,y-3,3,2)
        box('C',x-4,y-3,2,2);box('g',x-6,y+3,12,2)
      }
    }else if(kind==='seam'){
      for(const [x,y,r] of [[18,16,9],[39,6,11],[28,27,9],[50,30,7]]){
        poly('P',x-r,42,x-r+1,y+6,x+r-4,y,x+r,40)
        poly('q',x-r,42,x-r+1,y+6,x+3,y+3,x+1,34)
        line(light,x-r,y+13,x-r+1,y+6,x+r-4,y)
        line('N',x-r+1,y+8,x-1,y+14,x-2,37)
        box(light,x-4,y+16,2,6)
      }
    }else if(kind==='wreck'){
      line('P',14,13,24,39);line('i',16,13,26,39)
      poly(night?'p':'A',15,12,31,6,28,14,37,19,19,25)
      poly(night?'U':'B',16,12,26,8,24,15,30,18,19,23)
      line('I',16,12,27,8)
      box(hull,35,19,12,15)
      box(night?'p':'t',33,17,16,3)
      box('N',37,21,8,5)
      box(light,38,22,3,2)
      poly(hull,3,31,31,34,58,23,53,37,40,44,12,42)
      line('i',4,31,31,34,58,23);line('P',8,36,32,39,53,31)
      line('N',25,33,28,36,24,41,28,43)
      for(const [x,y] of [[15,37],[37,36],[46,33]]){
        oval('N',x,y,3,3);oval(light,x,y,2,2)
      }
      for(const x of [8,30,51])line('s',x,44,x+1,40,x-2,37)
    }else if(kind==='vault'){
      for(const d of [-1,1]){
        const x=30+d*19
        poly(hull,x-3,42,x-6,12,x+1,6,x+5,13,x+3,42)
        box(light,x-2,16,4,16);box('I',x-5,13,10)
      }
      oval(night?'p':'i',30,31,15,14)
      oval('P',30,31,13,12)
      if(!done){
        poly(light,22,30,30,21,38,30,30,38)
        poly(night?'q':'O',26,30,30,26,34,30,30,35)
        box('C',28,25,3,2)
      }else oval('N',30,32,11,10)
    }else if(night){
      if(kind==='home'){
        poly('U',16,43,23,17,37,17,44,43)
        poly('J',16,43,23,17,30,17,27,43)
        for(const y of [23,30,37])box('P',21, y,19,3)
        box('N',19,8,23,10);box(done?'T':'p',23,9,15,8)
        box(done?'C':'U',26,10,9,6)
        poly('q',16,8,30,2,44,8);box('l',16,8,29)
        box('J',17,18,27,3);box(light,17,18,26)
      }else{
        box('K',24,29,13,13);box('p',28,29,4,13)
        oval('J',30,23,18,18);oval('N',30,23,16,16)
        for(let a=0;a<6;a++){
          const u=a*Math.PI/3
          poly('q',30,23,30+round(cos(u)*15),23+round(sin(u)*15),30+round(cos(u+.65)*12),23+round(sin(u+.65)*12))
          line(light,30,23,30+round(cos(u)*15),23+round(sin(u)*15))
        }
        oval('J',30,23,6,6);oval('T',30,23,4,4);box('C',28,20,3,3)
      }
    }else{
      for(const x of [9,45,14,52]){
        const y=x%3?22:15
        line('B',x,43,x+3,31,x,y)
        line('R',x+1,43,x+4,31,x+1,y)
        line('A',x,34,x-5,29,x-5,24)
        oval('i',x,y,2,3);oval('I',x-5,23,2,2)
      }
      if(kind==='home'){
        for(const x of [20,29,38,25,34]){
          const y=x%3===2?37:41
          oval('i',x,y,5,4);oval('I',x,y-2,4,3);box('C',x-2,y-4,2,1)
        }
        if(done)turtle(s,30,24,1,1)
      }else if(!done){
        turtle(s,30,31,1,1)
        for(let x=11;x<42;x+=6){
          line('i',x,21,x+9,40)
          line('t',x+9,21,x,40)
        }
        line('I',10,20,31,23,50,20)
      }
    }
  })
}

function creature(kind,flip,frame){
  return sprite('beast'+kind+flip+frame,39,40,flip,s=>{
    const {line,box,oval,poly}=s
    const f=[0,2,3,1][frame]
    if(kind==='turtle')return turtle(s,19,19,f,1)
    if(kind==='manta'){
      for(const d of [-1,1]){
        poly('K',29,20,11,20+d*(17-f*2),15,20+d*4,8,20)
        poly('G',26,20,12,20+d*(15-f*2),18,20+d*3,12,20)
        line('T',14,20+d*(14-f*2),24,20+d*5,26,20+d*4)
        box('Z',19,20+d*5,2)
        box('K',27,20+d*3,5)
      }
      line('K',20,20,9,20,1,19+f)
      oval('K',22,20,8,4);oval('G',21,19,5,2)
      box('I',26,18,2)
      return
    }
    if(kind==='squid'){
      poly('U',12,20,8,8+f,26,13,36,20,23,28,9,30-f)
      poly('p',12,17,31,13,37,19,31,24,14,25)
      poly('q',12,20,36,19,28,24,14,25)
      for(let i=0;i<3;i++){
        const y=17+i*4
        line('p',16,y,9,y+f-2,4,y+2-f,2,y-f)
      }
      oval('P',21,19,5,5);oval('R',21,19,3,3)
      box('I',22,17,2,2);box('l',26,15,5)
    }else{
      for(let i=0;i<5;i++){
        const x=9+i*5,y=i%2?35:30
        line(i%2?'T':'l',x,16,x+f,23,x-f,27,x+2,y+f)
      }
      oval('q',19,14,10+f,10-f);oval('p',19,13,9+f,8-f)
      oval('l',17,10+f,6,3);box('I',15,9+f,4,2)
      box('P',8-f,17,23+2*f,4)
      for(const x of [14,23])box('R',x,18,3,2)
    }
  })
}

function plant(hue,size,flip){
  return sprite('plant'+hue+size+flip,26,32,flip,({line,box,oval})=>{
    const [dark,mid,bright]=[['#196288','#269b99','#75eee8'],['#884581','#d6517f','#ffba85'],['#484998','#896fd5','#d6afff']][hue]
    oval('K',13,28,10,3)
    if(size===3){
      for(const [x,y] of [[5,16],[14,9],[20,18],[11,22]]){
        box(dark,x-3,y,7,28-y);box(mid,x-2,y,3,28-y)
        oval(bright,x,y,4,3);oval(dark,x,y-1,3,1)
      }
      return
    }
    if(size===2){
      for(let i=-3;i<=3;i++){
        const x=13+i*3,y=12+abs(i)*3
        line(dark,13,28,x,y);line(mid,14,28,x+1,y)
        box(bright,x,y,2,2)
      }
      return
    }
    for(let n=0;n<3;n++){
      const x=6+6*n,y=6+size*3+(n===1?0:5)
      line(dark,x+1,28,x,y+5,x+3,y)
      line(mid,x,28,x-1,y+5,x+2,y)
      for(let i=y+3;i<26;i+=5){
        const dir=i%2?1:-1
        line(mid,x,i,x+3*dir,i-2,x+3*dir,i-4)
        box(bright,x+3*dir,i-4,1,2)
      }
      box(bright,x+2,y,2,2)
    }
  })
}
function drawTile(g,c,left,top,night){
  if(!c.terrain){
    const image=c.terrain=document.createElement('canvas')
    image.width=W;image.height=H
    const v=image.getContext('2d'),rng=random(c.seed)
    v.fillStyle=night?'#110e32':'#114562';v.fillRect(0,0,W,H)
    const colors=night?['#22184d','#303070','#403478','#45458e']:['#195d81','#197e91','#29999f','#5aafad']
    // Layered limestone shelves and runs of pearly sand.
    for(let y=0;y<H;y+=2)for(let x=0;x<W;x+=2){
      const u=left+x,b=top+y
      const n=night?sin(b*.016+u*.023+abs(sin(b*.032))*1.3)+cos(u*.039-b*.015)+.17*rng():
        sin(u*.031+b*.013)+cos(b*.049+sin(u*.037)*1.27)+.37*sin(b*.11+u*.067)+.2*rng()
      if(n>-.87){
        v.fillStyle=colors[n<-.4?0:n<.9?1:n<1.4?2:3]
        v.fillRect(x,y,2,2)
      }
      if(n>1.18&&n<1.29){v.fillStyle=night?'#ac75ee88':'#abf4c966';v.fillRect(x,y,3,1)}
      if(night&&n< -1.58&&n> -1.69){v.fillStyle='#784ce998';v.fillRect(x,y,2,2)}
    }
    for(let i=0;i<880;i++){
      v.fillStyle=i%3?'#182b6044':'#bff6fc4d'
      v.fillRect(floor(rng()*W),floor(rng()*H),i%4+1,1)
    }
    const beds=[]
    for(let k=0;k<78;k++){
      const x=floor(rng()*(W-24)),y=floor(rng()*(H-46))
      if(c.sites.some(o=>hypot(x+left+13-o.x,y+top+28-o.y)<53))continue
      if(beds.some(b=>hypot(x-b.x,y-b.y)<27))continue
      beds.push({x,y})
      v.drawImage(plant(night?(k%5?2:0):(k%3?1:0),k%4,k%2),x,y)
    }
    const [town,garden,archive,seam]=c.sites
    for(const target of [garden,archive,seam]){
      const x=town.x-left,y=town.y-top,dx=target.x-left,dy=target.y-top
      const n=round(hypot(x-dx,y-dy)/6)
      for(let i=0;i<=n;i++){
        const t=i/n,u=round(x+(dx-x)*t+sin(Math.PI*t)*15),b=round(y+(dy-y)*t+sin(Math.PI*t)*12)
        v.fillStyle=night?'#160f32':'#184767';v.fillRect(u-2,b-1,5,4)
        v.fillStyle=night?'#a77ee8':'#5cb3b0';v.fillRect(u-1,b-1,3,2)
        if(i%3===0){v.fillStyle=night?'#ffadf9':'#ffefa9';v.fillRect(u-1,b-1,2,2)}
      }
    }
  }
  g.drawImage(c.terrain,0,0)
}
function label(g,text,x,y,color){
  g.font='12px Jersey,monospace';g.textAlign='center'
  g.lineWidth=2;g.strokeStyle='#111437'
  g.strokeText(text,round(x),round(y))
  g.fillStyle=color;g.fillText(text,round(x),round(y))
}
function glow(g,x,y,r,color){
  const lamp=g.createRadialGradient(x,y,1,x,y,r)
  lamp.addColorStop(0,color);lamp.addColorStop(1,'transparent')
  g.fillStyle=lamp;g.fillRect(x-r,y-r,r*2,r*2)
}
export function paintSeafloor(g,run,goal){
  const {width:w,height:h}=g.canvas,t=run.clock,cx=round(w/2),cy=round(h*.54)
  const ox=cx-round(run.x),oy=cy-round(run.y)
  const guide=goal?.kind?goal:run.guide
  const cells=run.cells
  for(const c of cells){
    const x=c.i*W-W/2,y=c.j*H-H/2
    const a=x+ox,b=y+oy
    if(a>w||a+W<0||b>h||b+H<0)continue
    g.save();g.translate(a,b)
    drawTile(g,c,x,y,run.night)
    g.restore()
  }
  for(const c of cells){
    const progress=run.progress(c)
    const drift=t*.28+c.hazard.phase
    const rx=round(c.i*W+195*cos(drift))+ox,ry=round(c.j*H+144*sin(drift*2))+oy
    if(rx>-44&&rx<w+45&&ry>-36&&ry<h+36){
      const dir=sin(drift)>0?-1:1
      if(!run.night)g.drawImage(creature('manta',dir<0,floor(t*4)%4),rx-19,ry-19)
      else{
        for(let n=0;n<9;n++){
          const x=rx-dir*(n%3)*11,y=ry+round((n%3)*4+floor(n/3)*10+3*sin(n+t*5))
          glow(g,x,y,10,'#56ffff99')
          g.fillStyle='#343880';g.fillRect(x-4,y-2,8,5)
          g.fillStyle='#79edfa';g.fillRect(x+2*dir,y-1,2,2)
          g.fillStyle='#e297ff';g.fillRect(x-5*dir,y-2,2,n%2?4:6)
        }
      }
    }
    for(const site of c.sites){
      const x=site.x+ox,y=site.y+oy
      if(x< -60||x>w+60||y< -20||y>h+93)continue
      if(!run.revealed(site)){
        if(progress&8){
          glow(g,x,y,22+8*sin(t*4),'#ffdc6488')
          label(g,'Sonar',x,y-10,'#ffdc84')
        }
        continue
      }
      const done=run.complete(site),escorting=site.kind==='rescue'&&run.job?.key===c.key
      const art=siteArt(site,done||escorting,run.night)
      glow(g,x,y-22,53+sin(t*2+site.x)*7,site.kind==='air'?'#69ffcb77':run.night?'#b273ff77':'#73d9ff55')
      g.drawImage(art,x-floor(art.width/2),y-art.height+6)
      if(run.night&&site.kind==='home'&&done){
        const end=x+cos(t)*117
        g.fillStyle='#a9fff83d'
        g.beginPath();g.moveTo(x,y-33);g.lineTo(end,y-55);g.lineTo(end,y-11);g.fill()
      }
      if(y-art.height>h*.13&&y-art.height<h*.92)
        label(g,done?'✓ '+site.label:site.label,x,y-art.height+2,done||site.kind==='air'?'#9cffe2':site===guide?'#ffe080':'#d3f5fc')
      for(let n=0;n<5;n++){
        const f=(n*.19+t*.31)%1
        const q=x+sin(n*81+t*2)*9,r=y-21-f*62
        g.fillStyle='#a4f9ff88';g.fillRect(round(q),round(r),2,2)
      }
    }
    const hunter=run.predator(c),hx=round(hunter.x)+ox,hy=round(hunter.y)+oy
    if(hx>=-22&&hy>=-24&&hx<w+22&&hy<h+24){
      const stunned=c.sleep>t
      glow(g,hx,hy,32,stunned?'#93fdfb99':run.night?'#ff489d88':'#ff80c088')
      g.drawImage(creature(run.night?'squid':'jelly',hunter.facing<0,stunned?0:floor(t*6)%4),hx-19,hy-19)
      if(stunned)label(g,'✦',hx,hy-18,'#86ffff')
    }
    if(c.target&&c.target.end>t){
      const a=c.target,u=a.x+ox,b=a.y+oy
      g.strokeStyle='#ff7375';g.fillStyle='#ff587c44';g.lineWidth=1
      g.beginPath();g.arc(u,b,a.r,0,Math.PI*2);g.fill();g.stroke()
      g.strokeStyle='#ffd08d'
      g.beginPath();g.arc(u,b,a.r*(a.end-t)/1.15,0,Math.PI*2);g.stroke()
    }
    const e=run.eel(c),x=e.x+ox,y=e.y+oy
    if(x>=-22&&y>=-15&&x<w+22&&y<h+15){
      for(let k=28;k>=0;k--){
        const px=round(x-e.facing*k),py=round(y+sin(t*9-k*.32)*(k*.12+1)),r=k<6?4:k<17?3:2
        g.fillStyle='#14153a';g.fillRect(px-1,py-r,3,2*r)
        g.fillStyle=k%5<3?'#645bb9':'#8f72c2';g.fillRect(px,py-r+1,1,2*r-2)
        g.fillStyle=c.stunned>t?'#97fff9':'#ffc951';g.fillRect(px,py-r,2,1)
      }
      g.fillStyle=c.stunned>t?'#97fff9':'#ff5c75';g.fillRect(round(x)-1,round(y)-2,3,2)
    }
  }
  // Soft cones of light and tiny fish at different depths drift past the camera.
  for(let k=0;k<6;k++){
    const x=((k*177-run.x*.28+t*5)%(w+220)+w+220)%(w+220)-140
    g.fillStyle=run.night?'#809bff0a':'#bcfff410'
    g.beginPath();g.moveTo(x,0);g.lineTo(x+23,0);g.lineTo(x-58,h);g.lineTo(x-144,h);g.fill()
  }
  for(let i=0;i<36;i++){
    const n=hash(run.s.seed,i)
    const x=round(((n%601+t*7-run.x*.66)%(w+20)+w+20)%(w+20))-10
    const y=round((((n>>>12)%309+sin(t+i)*5-run.y*.66)%(h+16)+h+16)%(h+16))-8
    g.fillStyle=i%3?'#c2fff789':'#101338a6'
    g.fillRect(x,y,i%3?1:6,i%3?1:3)
    if(i%3===0){g.fillRect(x-2,y-1,2,5);g.fillStyle='#e6f6be';g.fillRect(x+4,y,1,1)}
  }
  const pulse=t-run.pulse
  if(pulse<1){
    g.strokeStyle='#8efcfd';g.globalAlpha=1-pulse
    g.beginPath();g.arc(cx,cy,116*pulse,0,Math.PI*2);g.stroke()
    g.globalAlpha=1
  }
  const dark=g.createRadialGradient(cx,cy,50,cx,cy,max(w,h)*.63)
  dark.addColorStop(0,'#05163900');dark.addColorStop(1,run.night?'#050c2fea':'#041538bd')
  g.fillStyle=dark;g.fillRect(0,0,w,h)
  if(run.parked){
    const {x,y,dir}=run.parked
    glow(g,x+ox,y+oy,46,'#a0eeff70')
    g.drawImage(craft(true,dir<0,0),round(x)+ox-25,round(y)+oy-16)
  }
  if(run.job){
    if(run.night)glow(g,cx-run.dir*15,cy-13,20+6*sin(t*7),'#ffe081')
    else g.drawImage(creature('turtle',run.dir<0,floor(t*5)%4),round(run.job.x)+ox-19,round(run.job.y)+oy-19)
  }
  if(goal)glow(g,goal.x+ox,goal.y+oy,14,'#fff5a7')
  glow(g,cx+run.dir*18,cy,run.sub?74:45,'#fff6c890')
  const ship=craft(run.sub,run.dir<0,floor(t*(run.moving?10:4))%4)
  g.drawImage(ship,cx-floor(ship.width/2),cy-floor(ship.height/2)+round(sin(t*3)*2))
  for(let i=0;i<5;i++){
    const f=(t*.7+i*.2)%1
    g.fillStyle='#cfffffb8'
    g.fillRect(round(cx-run.dir*((run.sub?22:12)+f*20)),round(cy-f*f*18),2,2)
  }
  if(run.hit>1.9){g.fillStyle='#ff416830';g.fillRect(0,0,w,h)}
  if(hypot(guide.x-run.x,guide.y-run.y)>40){
    const angle=atan2(guide.y-run.y,guide.x-run.x)
    g.save();g.translate(cx+cos(angle)*47,cy+sin(angle)*47);g.rotate(angle)
    g.fillStyle='#ffe594';g.strokeStyle='#2c1c43';g.lineWidth=2
    g.beginPath();g.moveTo(6,0);g.lineTo(-3,-4);g.lineTo(-2,0);g.lineTo(-3,4);g.closePath();g.stroke();g.fill()
    g.restore()
  }
  if(t<.65){
    g.fillStyle='#00162e';g.globalAlpha=1-t/.65;g.fillRect(0,0,w,h);g.globalAlpha=1
  }
}
