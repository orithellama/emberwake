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

function plant(hue,size,flip){
  return sprite('plant'+hue+size+flip,26,32,flip,({line,box,oval})=>{
    const [dark,mid,bright]=[['#196288','#269b99','#75eee8'],['#884581','#d6517f','#ffba85'],['#484998','#896fd5','#d6afff']][hue]
    oval('K',13,28,10,3)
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
    v.fillStyle=night?'#192350':'#115071';v.fillRect(0,0,W,H)
    const colors=night?['#243067','#293877','#313f82','#263669']:['#1d6284','#197991','#21839d','#2e92a0']
    // Layered limestone shelves and runs of pearly sand.
    for(let y=0;y<H;y+=2)for(let x=0;x<W;x+=2){
      const u=left+x,b=top+y
      const n=sin(u*.031+b*.013)+cos(b*.049+sin(u*.037)*1.27)+.37*sin(b*.11+u*.067)+.2*rng()
      if(n>-.87){
        v.fillStyle=colors[n<-.4?0:n<.9?1:n<1.4?2:3]
        v.fillRect(x,y,2,2)
      }
      if(n>1.18&&n<1.29){v.fillStyle='#76b7be55';v.fillRect(x,y,3,1)}
    }
    for(let i=0;i<880;i++){
      v.fillStyle=i%3?'#182b6044':'#bff6fc4d'
      v.fillRect(floor(rng()*W),floor(rng()*H),i%4+1,1)
    }
    for(let k=0;k<108;k++){
      const x=floor(rng()*(W-24)),y=floor(rng()*(H-46))
      if(c.sites.some(o=>hypot(x+left+13-o.x,y+top+28-o.y)<53))continue
      v.drawImage(plant(k%3,k%4,k%2),x,y)
    }
    const [town,garden,archive,seam]=c.sites
    for(const target of [garden,archive,seam]){
      const x=town.x-left,y=town.y-top,dx=target.x-left,dy=target.y-top
      for(const [color,width] of [['#152349',7],['#43578a',5],['#69b7ce',2]]){
        v.fillStyle=color
        v.fillRect(min(x,dx),y-floor(width/2),abs(dx-x)+2,width)
        v.fillRect(dx-floor(width/2),min(y,dy),width,abs(dy-y)+2)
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
  const guide=run.guide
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
    for(const site of c.sites){
      const x=site.x+ox,y=site.y+oy
      if(x< -60||x>w+60||y< -20||y>h+93)continue
      const flag={archive:1,seam:2,city:4}[site.kind],done=!!(flag&progress)
      const art=building(site.kind,done)
      glow(g,x,y-22,62,site.kind==='air'?'#69ffcb77':'#73d9ff55')
      g.drawImage(art,x-floor(art.width/2),y-art.height+6)
      if(y-art.height>h*.13&&y-art.height<h*.92)
        label(g,done?'✓ '+site.label:site.label,x,y-art.height+2,done||site.kind==='air'?'#9cffe2':site===guide?'#ffe080':'#d3f5fc')
      for(let n=0;n<5;n++){
        const f=(n*.19+t*.31)%1
        const q=x+sin(n*81+t*2)*9,r=y-21-f*62
        g.fillStyle='#a4f9ff88';g.fillRect(round(q),round(r),2,2)
      }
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
