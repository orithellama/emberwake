// Layers run from the distant saddle to the foothills. Each palette goes
// from the darkest near silhouette through haze to the lit summit.
const hues=[
  '201932 28203f 322749 403159 503b69 654a7c 815b8a 9c6a99 b67da6 dca0b0 f8beac ffdda9',
  '201327 2e1729 40182a 521f2f 702736 87323b 9e4140 bd5140 db6642 f98942 ffb74b ffe880',
  '342d57 3f386c 49497c 5b5c8e 6a6d9d 8180ae 9a91bc b8a2c6 d3b5ce f6d2cc ffe7be fffad8',
  '131224 181631 211a40 2a2356 37326b 4a4085 584f9c 6e62b1 8f7dc4 b393da d7b7ef efd9ff',
  '11101e 151326 1c182f 26203b 302848 3a3455 453f63 524969 605a7c 6b7397 719eae 99d2c4'
].map(list=>list.split(' ').map(value=>'#'+value))

export function mountains(width,height,realm=0){
  const c=document.createElement('canvas')
  c.width=width;c.height=height
  const ctx=c.getContext('2d'),colors=hues[realm]||hues[0]
  const lava=realm===1,cave=realm===4
  const top=Math.ceil(.30*height),base=Math.round(.84*height)
  const data=new Uint8Array(width*height)
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
  const scale=Math.min(height,width*.8)/330
  let state=(realm+13)*1277
  const rand=()=>{
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return state/4294967296
  }
  function run(x,y,length,tone){
    if(y<top||y>=height||x>=width||x+length<=0)return
    const start=y*width
    data.fill(1+tone,start+Math.max(0,x),start+Math.min(width,x+length))
  }
  function point(x,y,tone){
    if(x>=0&&x<width&&y>=top&&y<height)data[y*width+x]=tone+1
  }

  // A peak is built of tilted, broken planes. Their boundaries move at
  // different rates downhill, forming ridgelines that split into scree.
  function peak(cx,cy,h,span,layer,cap){
    const tilt=(rand()-.44)*.42,phase=rand()*6.28
    const aspect=cave ? .52+rand()*.28 : .95+rand()*.20
    const face=layer===0?5:layer===1?3:2
    const highlight=layer===0?7:layer===1?6:5
    const frost=layer===0?8:layer===1?9:10
    const ribs=Array.from({length:11},()=>rand())
    let edge1=0,edge2=0,crease=0
    for(let i=0;i<h;i++){
      const y=cy+i,t=i/h,a=Math.min(1,i*.16)
      if(y>=height)break
      const wobble=Math.sin(i*.155+phase)*1.9+Math.sin(i*.45+phase*2)*.94
      edge1=edge1*.82+rand()*2.9-1.42
      edge2=edge2*.76+rand()*2.9-1.45
      crease=crease*.91+rand()*2-1
      const v=t*span*(.69+.38*t)*aspect
      const axis=cx+v*tilt
      const left=Math.round(axis-v*(1+.11*Math.sin(t*16+phase))+(wobble+edge1)*a)
      const right=Math.round(axis+v*(.94+.08*Math.sin(19*t))+(wobble+edge2)*a)
      const center=Math.round(axis+v*(.15*Math.sin(t*11+phase)-.06)+a*(crease-wobble))
      const from=Math.max(0,left),to=Math.min(width-1,Math.max(left,right))
      const lightSpan=Math.max(1,center-left),darkSpan=Math.max(1,right-center)
      const snowline=cap*(1+.08*Math.sin(i*.34+phase))
      for(let x=from;x<=to;x++){
        const lit=x<=center
        const dx=lit?(center-x)/lightSpan:(x-center)/darkSpan
        const ridge=dx*5+(lit?0:5)+wobble*.02+edge1*.02
        const index=clamp(Math.floor(ridge),0,10)
        const f=ridge-Math.floor(ridge),rib=ribs[index]
        let tone=lit?highlight:face
        if(f<rib*.69)tone--
        if(f>.89&&rib>.34)tone++
        if(dx<.06)tone+=lit?1:-1
        if(dx>.78&&lit)tone++
        if(t>.42)tone--
        if(t>.68&&lit)tone--
        const frostEdge=(lit ? .92 : .46)*(.58+dx*.6+rib*.52+(f>.77 ? .31 : 0))
        if(cave){
          if(dx>.8&&lit)tone++
          if(dx<.12||f<.18)tone--
        }else if(lava){
          if(t<.04||t<.22&&dx<.14)tone=10
          if(t<.55&&Math.abs(dx-(lit ? .49 : .73))<.035&&i%13>1)tone=8
        }else if(t<snowline*frostEdge){
          tone=(lit?frost:frost-3)+(f<.24?-1:0)
          if(lit&&dx>.86)tone++
        }
        if(i>10&&rand()<.035)tone+=lit?-1:1
        point(x,y,clamp(tone,0,11))
      }
      if(lava&&cap>.25&&t<.68){
        const x=center+Math.round(.09*v*Math.sin(i*.23))
        run(x-1,y,3,7)
        point(x,y,rand()>.42?9:10)
      }
    }
    if(lava&&layer===2)for(let k=0;k<15;k++){
      const x=Math.round(cx+(rand()-.5)*23),y=Math.floor(cy-2-rand()*14)
      point(x,y,k%3?8:10)
    }
  }

  // Low patches of luminous cloud collect between the darker spurs.
  function fog(level,thickness,hue){
    const f=rand()*6.28
    for(let y=Math.max(top,level-thickness*2);y<Math.min(height,level+thickness*2);y++){
      const drift=Math.sin(f+y*.13)*2+Math.cos(y*.55)
      for(let x=0;x<width;x++){
        const idx=y*width+x
        if(!data[idx])continue
        const cloud=Math.sin(f+x*.039+y*.035)*.32+Math.cos(x*.082-y*.13)*.11
        const q=1-Math.abs((y-level+drift)/thickness+cloud)
        if(q<0)continue
        const mix=q*.70+((x^y)&1)*.07
        data[idx]=1+Math.round((data[idx]-1)*(1-mix)+hue*mix)
      }
    }
    for(let i=0;i<30;i++){
      const x=Math.floor(rand()*width),y=Math.floor(level+(rand()-.45)*thickness)
      const len=Math.round((rand()*48+7)*scale)
      for(let j=x;j<Math.min(x+len,width);j++)if(data[j+y*width])point(j,y,hue)
    }
  }

  // Far peaks leave a broad notch in the centre of the composition.
  for(let x=0;x<width;x++){
    const y=Math.round(height*(.65+.045*Math.sin(Math.PI*x/width)))
    for(let j=y;j<height;j++)point(x,j,5)
  }
  for(let j=0;j<15;j++){
    const u=(j+.37*Math.sin(j*3.54))/14
    const y=Math.round(height*(.475+.125*Math.sin(Math.PI*u)+(rand()-.5)*.11))
    peak(Math.round(width*u),y,base-y,Math.max(width*.10,(base-y)*.94),0,.12)
  }
  fog(Math.round(height*.66),Math.round(height*.093),cave?5:7)
  for(const [u,lift,breadth] of [
    [.145,.493,.20],[.315,.608,.20],[.705,.622,.21],[.84,.484,.19],
    [.22,.556,.17],[.775,.556,.15],[.525,.683,.18]
  ]){
    const y=Math.round(height*(lift+(rand()-.5)*.034))
    peak(Math.round(width*u),y,height-y,width*breadth,1,.215)
  }
  fog(Math.round(height*.76),Math.round(height*.105),cave?4:6)
  const near=height+Math.ceil(height*.09)
  for(const [u,lift,breadth,cap] of [
    [-.03,.49,.21,.23],[.048,.375,.245,.31],[.123,.573,.22,.14],
    [1.035,.518,.21,.14],[.948,.405,.27,.29],[.887,.582,.22,.15]
  ]){
    const y=Math.round(height*(lift+(rand()-.5)*.031))
    peak(Math.round(width*u),y,near-y,width*breadth,2,cap)
  }
  fog(Math.round(height*.84),Math.round(height*.14),cave?4:5)

  // Nearby dark silhouettes frame the valley, fading into the bottom mist.
  for(let layer=0;layer<2;layer++){
    let shift=0
    for(let x=0;x<width;x++){
      const u=x/width
      shift=shift*.96+(rand()-.5)*2.1
      const floor=.685+layer*.114+Math.sin(Math.PI*u)*.211
      const y=Math.round(height*(floor+.026*Math.sin(x*.061+layer*11))+shift)
      const tone=layer===0?2:0
      for(let j=y;j<height;j++)point(x,j,tone)
      if(rand()<.21){
        const tree=Math.round(scale*(3+rand()*(cave?35:13)))
        for(let i=tree;i>0;i--){
          const a=Math.floor((tree-i)*(cave ? .12 : .23)*(i%4 ? .86 : 1.28))
          run(x-a,y-i,2*a+1,tone)
        }
      }
    }
    fog(Math.round(height*(layer ? .99 : .91)),Math.round(height*.071),layer?2:4)
  }

  for(let y=top;y<height;y++)for(let x=0;x<width;){
    const start=x,shade=data[y*width+x]
    while(x<width&&data[y*width+x]===shade)x++
    if(shade){ctx.fillStyle=colors[shade-1];ctx.fillRect(start,y,x-start,1)}
  }
  return c
}

const glacial='182645 26375b 2d5474 37587e 567ba0 6597aa 81abbb 92bacf aecee5 c2e1f1 e2f6ff fffffc'.split(' ').map(hex=>'#'+hex)
export function peak(realm,v,frozen=false){
  const c=document.createElement('canvas'),h=c.height=64+v*9,w=c.width=87
  const p=frozen?glacial:hues[realm],g=c.getContext('2d')
  let state=28371*(v+1)
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)>>>8)/16777216
  const line=(x,y,n,color)=>{g.fillStyle=color;g.fillRect(Math.round(x),y,Math.round(n),1)}
  const hill=(x,top,rad)=>{
    for(let y=top;y<h;y++){
      const t=(y-top)/(h-top)
      const r=Math.floor(t*rad+Math.sin(y*.4)*1.25+rand()*2)
      const ridge=x+Math.sin(y*.15)*r*.28
      if(r<=0)continue
      line(x-r-2,y,r*2+4,'#291934')
      if(y>h-3)continue
      line(x-r,y,r*2,p[1])
      line(x-r+1,y,ridge-x+r,p[4])
      line(x-r+1,y,r*.27,p[6])
      if(t<(frozen?.41:.23)+rand()*.07+Math.sin(y*.7)*.04){
        line(x-r,y,r*1.6,p[9])
        line(x-r,y,r*.9,p[11])
      }else{
        line(ridge+1,y,r*.32,p[3])
        if(rand()<.43)line(x-r+rand()*r,y,2+rand()*4,p[6])
      }
    }
  }
  hill(22,Math.floor(h*.37),20);hill(66,Math.floor(h*.3),19)
  hill(40+v,1,32);hill(18,h-26,15)
  return c
}
