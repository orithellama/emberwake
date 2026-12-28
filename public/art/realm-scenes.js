import {random} from '../world.js'
import {campArt} from '../build.js'
import {actor} from './actors.js'
import {courierPortrait} from './courier.js'
import {scenery} from './scenery.js'

// Twin views across the same valley, from the lakeshore and the town gate.
export function realmScene(game,kind){
  const night=kind==='camp',w=208,h=48
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  canvas.setAttribute('aria-hidden','true')
  const c=canvas.getContext('2d')
  c.imageSmoothingEnabled=false
  const rng=random(431),rand=n=>Math.floor(rng()*n)
  function box(x,y,width,height,color){
    c.fillStyle=color
    c.fillRect(Math.round(x),Math.round(y),width,height)
  }
  function oval(x,y,a,b,color){
    for(let i=-b;i<=b;i++){
      const dx=Math.floor((a+.5)*Math.sqrt(1-(i/(b+.5))**2))
      box(x-dx,y+i,dx*2+1,1,color)
    }
  }
  function glow(x,y,r,color){
    const light=c.createRadialGradient(x,y,0,x,y,r)
    light.addColorStop(0,color);light.addColorStop(1,color.slice(0,7)+'00')
    box(x-r,y-r,r*2,r*2,light)
  }
  function sprite(img,x,y,height){
    const width=Math.round(height*img.width/img.height)
    oval(x,y-1,Math.round(width*.44),2,night?'#190e2caa':'#30214568')
    c.drawImage(img,x-(width>>1),y-height,width,height)
  }
  const sky=c.createLinearGradient(0,0,0,26)
  const colors=night?['#1d1a50','#49438a','#9663aa','#ff969f']:['#ed8b84','#ffba82','#ffdc91','#fff2bf']
  colors.forEach((color,i)=>sky.addColorStop(i/3,color))
  box(0,0,w,h,sky)
  if(night){
    for(let i=0;i<78;i++)box(rand(w),rand(18),1,1,i%3?'#b9cafe99':'#fff6bc')
    for(const [x,y] of [[36,9],[78,4],[101,11],[165,7]]){
      box(x-1,y,3,1,'#ffc8d4');box(x,y-1,1,3,'#fff8ce')
    }
  }
  const sun=night?53:158
  glow(sun,11,night?17:28,night?'#88c8ffcf':'#fffbabff')
  oval(sun,11,7,7,night?'#b6ddff':'#fff3ac')
  oval(sun,10,6,6,night?'#edfff8':'#ffffdc')
  if(night){
    oval(sun-3,8,1,1,'#c4eaff');oval(sun+2,13,2,1,'#cef2ff')
  }
  for(let i=0;i<18;i++){
    const x=rand(w),y=7+rand(13)
    box(x,y,5+rand(22),1,night?'#f9a3ce57':'#fff4cda8')
    box(x+4,y-1,2+rand(9),1,night?'#d18fc95c':'#ffe7b9ab')
  }

  // Jagged ridges with the face turned toward the light picked out in snow.
  const slopes=night?['#745593','#bf8dbc','#443e79','#262a59']:['#ae818c','#ffdbb1','#667e85','#356560']
  for(const [peak,top] of [[7,5],[27,10],[39,19],[78,10],[94,17],[123,16],[138,8],[180,9],[207,14]]){
    for(let x=peak-22;x<=peak+22;x++){
      const light=(x-peak)*(sun-peak)>0
      const y=top+Math.abs(peak-x)*.68+Math.sin(x*.74)+rng()*1.5
      box(x,y,1,27,slopes[0])
      if(light)box(x,y,1,rand(4)+2,slopes[1])
      else if(y<top+4)box(x,y,1,rand(2)+1,'#ffeef67a')
    }
  }
  for(let layer=0;layer<2;layer++){
    const color=slopes[layer+2]
    for(let x=0;x<w;x++){
      const y=23+layer*5+Math.sin(x*.072+layer)*2+Math.sin(x*.17)*1.6
      box(x,y,1,20,color)
      if(rand(4)===0){
        const size=2+rand(5)
        for(let j=0;j<size;j++)box(x-(j>>2),y-size+j,1+2*(j>>2),1,color)
      }
    }
  }
  if(night){
    box(0,31,w,12,'#504886')
    for(let i=0;i<82;i++)box(rand(w),31+rand(10),2+rand(8),1,i%2?'#8465aa':'#383867')
    for(let i=0;i<10;i++)box(sun+rand(8)-6,31+i,2+rand(6),1,i%2?'#c6d5ff':'#f9c1e2')
  }
  for(let x=0;x<w;x++){
    const shore=night?33+8*Math.exp(-(((x-sun)/30)**2)):31
    box(x,shore+rand(2),1,h,night?'#282342':'#76a34b')
    for(let i=0;i<3;i++)box(x,shore+rand(14),1+rand(4),1,
      night?(i?'#413056':'#584068'):(i?'#99bd4f':'#ffe470'))
  }
  if(night){
    // Close firs frame the moon's reflection without obscuring the camp.
    for(const [x,y,size] of [[4,42,52],[23,37,33],[33,35,18],[76,36,14],[86,35,22],[160,35,25],[174,39,35],[195,40,48],[207,43,35]]){
      box(x-1,y-size,3,size,'#181631')
      for(let i=0;i<size-3;i++){
        const span=Math.floor((i+2)*(.21+i%8*.016)+Math.cos(i*2))
        box(x-span,y-size+i,span*2+1,1,'#1b1939')
        if(i%8>1)box(x+(x<sun?span-2:-span),y-size+i,2+rand(2),1,'#343060')
      }
    }
    oval(114,41,43,6,'#533451')
    oval(113,41,25,4,'#8c4651')
    for(let i=0;i<48;i++)box(82+rand(68),38+rand(8),1+rand(4),1,'#ff955734')
    sprite(campArt({camp:{type:'tent'}},1),138,38,34)
    sprite(campArt({camp:{type:'chest'}}),155,41,11)
    sprite(scenery('log'),84,42,10)
    sprite(courierPortrait(game.s),96,43,22)
    sprite(actor('fire',0,2),113,44,18)
    glow(113,36,23,'#ff7b2266')
    glow(113,35,8,'#ffbd4944')
    for(let i=0;i<14;i++)box(109+rand(9),17+rand(16),1,1,i%2?'#ff9964':'#ffeb97')
    for(let i=0;i<30;i++)box(rand(w),27+rand(17),1,1,i%2?'#83e5dc':'#ffe694')
  }else{
    for(let y=29;y<h;y++){
      const x=102+Math.sin(y*.27)*6,width=4+Math.floor((y-29)*.72)
      box(x-width,y,2*width+1,1,'#c28c63')
      for(let u=0;u<width*2-2;u+=6)box(x-width+1+u,y,4+rand(3),1,rand(3)?'#efbb79':'#ffdb98')
    }
    for(const [x,size] of [[13,35],[32,16],[58,20],[113,24],[144,12],[173,22],[201,38]])
      sprite(scenery('tree',x%4),x,34,size)
    sprite(scenery('tower'),91,35,34)
    for(const [x,y,size,v] of [[54,35,23,3],[73,41,37,1],[120,41,32,0],[157,38,19,1]]){
      sprite(scenery('house',v),x,y,size)
    }
    for(const x of [40,169]){
      box(x,23,2,17,'#543243');box(x,23,1,15,'#ffd07a')
      for(let i=0;i<9;i++)box(x+1+i,24+Math.sin(i*.7),1,5-(i>>2),i<5?'#ed494a':'#b33450')
      box(x,22,2,2,'#fff6b1')
    }
    sprite(actor('villager',2),93,42,14)
    sprite(scenery('tree',2),18,46,45)
    sprite(scenery('tree',0),194,46,46)
  }
  for(const side of [0,w-1]){
    for(let i=0;i<26;i++){
      const x=side+(side?-1:1)*rand(54),y=41+Math.floor(Math.abs(x-side)*.14)+rand(6)
      oval(x,y,3+rand(5),2+rand(4),night?'#15132f':'#295442')
      box(x-1,y-3,3,1,night?'#394072':'#6baf43')
      if(i%3===0)box(x,y-4,2,2,night?'#84cfd1':i%2?'#ff8578':'#fff39a')
    }
  }
  for(let i=0;i<62;i++){
    const x=i%2?rand(69):w-rand(69),y=42+rand(7)
    box(x,y,1,rand(3)+1,night?'#474078':'#80be56')
    if(i%4===0)box(x,y-1,1,1,night?'#ed91ce':'#fff69f')
  }
  return canvas
}
