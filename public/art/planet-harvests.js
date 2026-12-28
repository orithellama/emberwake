import {raw,rawId} from '../harvests.js'

// The same pigments appear in the backpack. Ordinary veins have a faint
// moving glint, while native seams keep their own animation and silhouette.
export function harvest(g,kind,z,style,rand,phase){
  const tint=raw[rawId(z,kind)]?.color
  if(kind==='ore')vein(g,style,tint,rand,phase)
  else if(kind==='log')timber(g,style,style.accent||tint||style.wall,rand)
  else succulent(g,style,tint||['','#61dfe6','#99ede8','#ec89ef'][style.id],rand,phase)
}

// Specimen shapes follow the deposits in harvests.js. Geological families
// share a facet painter but differ in habit, cluster spacing and matrix.
const minerals=[
  '', 'basalt','shard','slate','shard','blade','cube','slag','slate','blade',
  'jade','bead','shard','blade','cube','jade','slag','basalt','bead','chip'
]
function vein(g,s,tint,rand,phase){
  const {box:b,line:l,poly:p,oval:a}=g
  const {id,ink,shade,wall,trim,glow,glass}=s
  const shape=minerals[id],bed=21
  const clusters=shape==='shard'||shape==='blade'||shape==='bead'?2:1
  const spacing=clusters===2?5:8
  const spread=[0,1,3,4,1,2,0,2,4,2,1,2,3,1,0,2,1,3,1,0][id]
  // Broken bedrock rests at the same baseline as surface boulders.
  a(ink,15,bed+1,13,5)
  a(shade,15,bed,12,5)
  for(let i=0;i<4;i++){
    const x=5+i*6,y=bed+rand(3)-1
    a(ink,x,y,5,4);a(shade,x,y-1,4,3);b(wall,x-2,y-3,4)
  }
  for(let i=-clusters;i<=clusters;i++){
    const j=Math.abs(i)
    const x=15+i*spacing, y=bed+(i&1)-1
    const tilt=(id===12||id===14||id===15)?i*2:0
    const top=2+j*(clusters===2?4:6)+rand(3)+(id&1)+tilt
    const r=clusters===2?3:5, u=x+Math.sign(i)*spread
    if(shape==='chip'){
      b(ink,x-4,top,9,y-top+1);b(tint,x-3,top+1,7,y-top-1)
      b(shade,x+1,top+1,2,y-top-1);b(glass,x-2,top+2,1,y-top-3)
      b(glow,x-2,top+2+phase*2,1,3)
      for(let k=top+3;k<y;k+=3)b(trim,x+2,k,2)
    }else if(shape==='slate'||shape==='basalt'){
      for(let h=y;h>top;h-=shape==='slate'?4:7){
        const z=x+Math.round((u-x)*(y-h)/(y-top)),w=r-rand(2)
        const end=Math.max(top,h-(shape==='slate'?4:7))
        p(ink,z-w,h,z-w,end+1,z+w,end-1,z+w,h-1)
        p(tint,z-w+1,h-1,z-w+1,end+1,z+w-1,end,z+w-1,h-2)
        l(ink,z+2,h-1,z+1,end+1)
        l(glass,z-w+1,h-1,z-1,h-2,z+w-1,h-3)
        l(trim,z-w,end+1,z+w-1,end-1)
      }
    }else if(shape==='bead'||shape==='slag'){
      for(let h=y;h>top;h-=5){
        const n=x-1+rand(3),rad=shape==='bead'?3:4
        a(ink,n,h-1,rad+1,rad+1);a(tint,n,h-2,rad,rad)
        a(shape==='slag'?shade:glass,n+1,h-1,rad-1,rad-1)
        b(trim,n-2,h-4,3);b(glow,n-2,h-3)
        if(shape==='slag')b(ink,n+1,h-2,2,2)
        if(id===16)b(glass,n,h-1,1,2)
      }
    }else if(shape==='cube'){
      for(let h=y;h>top;h-=7){
        const n=x-1+rand(3),t=Math.max(top+2,h-7)
        p(ink,n-5,h,n-5,t,n+1,t-2,n+5,t,n+5,h-1,n-1,h+1)
        p(tint,n-4,h-1,n-4,t,n,t+2,n,h)
        p(wall,n,h,n,t+2,n+4,t,n+4,h-2)
        p(trim,n-4,t,n,t-2,n+4,t,n,t+2)
        l(glow,n-4,t,n,t+2,n+3,t);b(glow,n-4,t+1,1,3)
      }
    }else{
      const cap=shape==='blade'?1:shape==='jade'?5:3
      p(ink,x-r,y,u-r,top+cap,u,top-1,u+r,top+cap,x+r,y)
      p(tint,x-r+1,y-1,u-r+1,top+cap,u,top,u+r-1,top+cap,x+r-1,y-1)
      p(wall,u+1,top+2,u+r-1,top+cap,x+r-1,y-2,x,y-1)
      p(trim,u,top,u-r+1,top+cap,u,top+cap+2,u+r-1,top+cap)
      l(glow,u,top,u-r+1,top+cap,x-r+1,y-5)
      l(glass,x-1,y-3,x+2,y-5,x+3,y-8)
    }
    if(i===phase-2&&phase!==0){
      b(glow,u-1,top+2,3);b(glow,u,top+1,1,3);b('#ffffff',u,top+2)
    }
  }
  for(let i=0;i<8;i++){
    const x=3+i*3+rand(3),y=24+rand(3)-Math.abs((i>>1)-2)
    a(ink,x,y,2,1);b(i%3?wall:tint,x-1,y-1,3);b(trim,x-1,y-1)
  }
}

function timber(g,s,tint,rand){
  const {box:b,line:l,poly:p,oval:a}=g
  const {id,ink,shade,wall,trim,glow,glass,tree}=s
  const hollow=['coral','abyss','hollow','bell'].includes(tree)
  const metal=['metal','copper','mirror','opal','ivory','synth'].includes(tree)
  const y=10
  p(ink,1,7,19,1,22,2,24,7,22,9,5,14,1,10)
  p(shade,3,7,19,2,22,3,23,7,21,8,5,13)
  p(tint,3,7,19,2,22,3,6,10)
  l(wall,7,10,12,8,18,7,22,5);l(glow,5,7,17,3)
  // Split twigs, coral fingers and bands break up the outer contour.
  const x=10+rand(3)
  if(metal){
    for(const n of [9,16]){
      const u=n===9?6:4
      l(ink,n,u,n+4,u+5);l(trim,n+1,u-1,n+5,u+4)
      b(glow,n+1,u,2);b(glass,n+3,u+2,2)
    }
  }else if(hollow){
    for(const n of [x,x+5]){
      l(ink,n+2,6,n-1,3,n-1,1)
      l(tint,n+2,5,n,3,n,1)
      b(trim,n-1,1,3);b(glow,n,1)
    }
    l(glass,11,10,15,8,19,8)
  }else{
    l(ink,x+1,6,x-2,3,x-2,2);l(tint,x+2,6,x,3,x,2)
    b(trim,x-2,2,3)
    if(tree==='char'||tree==='lantern')l(glass,x,9,x+4,6,x+5,7,20,4)
    else{
      b(glass,x+1,1,3,2);b(glow,x+2,1,2)
      if(tree==='frost'||tree==='fir')l(glow,7,5,17,2,21,2)
    }
  }
  a(ink,5,y,4,4);a(trim,5,y,3,3)
  if(metal){b(shade,3,y-2,5,5);b(tint,4,y-1,3,3);b(glow,4,y-1,2)}
  else{
    a(hollow?ink:tint,5,y,2,2)
    b(hollow?glass:wall,5,y,2);b(glow,3,y-2,3)
  }
  if(id===18)for(let i=0;i<3;i++)l(glass,14+i*3,9,13+i*3,12,15+i*3,13)
  if(id===10||id===15)for(const n of [15,19])l(glass,n,8,n+2,10,n-1,11)
  if(id===13||id===16)for(const n of [14,19]){b(trim,n,4,1,3);b(glow,n-1,3,3)}
}

function succulent(g,s,tint,rand,phase){
  const {box:b,line:l,poly:p,oval:a}=g
  const {id,ink,shade,wall,trim,glow,glass}=s
  const mid=11,base=30,wind=[0,1,0,-1][phase]
  const pod=(x,y,r=3)=>{
    a(ink,x,y,r,r+1);a(glass,x,y,r-1,r)
    a(tint,x,y-1,r-1,r-1);b(glow,x-1,y-2,2)
    b(trim,x,y+1,2)
  }
  a(ink,mid,base,6,2);a(shade,mid,base-1,5,2)
  if([1,5,7,8,14,19].includes(id)){
    // Tall, serrated aloe with a central rosette.
    for(const d of [-2,2,-1,1,0]){
      const x=mid+d*4,y=4+Math.abs(d)*(id===8?2:id===7?4:6)+rand(3)
      const u=mid+d*3
      p(ink,mid-3,base,x-2,y+6,x,y,x+2,y+5,mid+3,base)
      p(shade,mid-2,base,x-1,y+6,x,y+1,x+1,y+5,mid+2,base)
      l(tint,mid,base-2,u,y+9,x,y+1)
      l(glow,x,y+1,x-1,y+5)
      if(id!==8)for(let j=0;j<3;j++)b(trim,x-2,y+5+j*2)
    }
    if(id===14){
      for(const d of [-1,1])l(trim,mid,23,mid+5*d,9,mid+d*6,7)
      b(glow,mid-2+wind,5,5)
    }else pod(mid+wind,5)
    for(const d of [-1,1]){
      l(wall,mid,base,mid+7*d,23,mid+d*8,20)
      pod(mid+7*d,21+rand(2),2)
    }
  }else if([3,4,9,16,18].includes(id)){
    // Lanterns and reef pods nod on jointed stalks.
    for(const d of [-1,1,0]){
      const x=mid+d*7,y=d?11+rand(4)+(id===4?d*4:id===16?5:0):5,u=d?x:x+wind
      for(let j=-2;j<=2;j++)l([ink,trim,tint,wall,shade][j+2],mid+j,base,x+j,y+10,x+j,y)
      for(let j=0;j<3;j++){
        const v=y+5+4*j
        b(ink,x-2,v,5);b(wall,x-2,v,3)
        if(id===18||id===4)l(glass,x,v,x+3,v-1,x+3,v-3)
      }
      if(id===9||id===16){
        b(trim,x-2,y-3,5,6);b(glass,x-1,y-2,3,5)
        b(tint,x-1,y-1,3,3);b(glow,x-1,y-2+wind,2)
      }else pod(u,y)
      b(trim,u-2,y+3,5)
      if(id===16)b(glow,u,y-1,1,4)
    }
  }else{
    // Layered prickly pear pads.
    for(const d of [-1,1,0]){
      const x=mid+d*7,y=d?14+rand(4)+(id===6||id===10||id===17?d*4:0):10
      l(ink,mid,base,x,y,x,y-4)
      a(ink,x,y,4,7);a(shade,x,y,3,6)
      a(tint,x-1,y-1,2,5);b(glow,x-2,y-3,1,3)
      if(id===10||id===12)l(wall,x-3,y+2,x-1,y+4,x+3,y)
      for(let v=y-3;v<=y+3;v+=3)b(trim,x+1,v)
      if(id===6||id===13)l(glass,x-2,y-4,x+wind,y-8,x+2,y-4)
      else pod(x+(d?0:wind),y-6,d?2:3)
    }
    a(ink,mid,23,5,8);a(shade,mid,23,4,7);a(tint,mid-1,22,3,6)
    l(glow,9,18,8,22,9,24);b(trim,12,19);b(trim,12,25)
    if(id===11||id===15)b(glass,12,20,2,4)
  }
}
