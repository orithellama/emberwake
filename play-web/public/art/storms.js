// The forecast and live impacts own the strike times. Forks use only their
// event key, so a bolt keeps the same silhouette as it fades or the game pauses.
const {round,min,max,abs,sin,cos,PI}=Math
const ion=['#703ef7','#e574ff','#8efffe','#fbffff']
const cloud=['#5465ec','#7dbbff','#c4eaff','#ffffff']
const sun=['#e74836','#ff9123','#ffe85c','#fffbe2']
const electric=storm=>storm==='Thunderstorm'||storm==='Ion storm'

function bloom(g,x,y,rx,ry,color,alpha){
  g.fillStyle=color
  // A local pool of light retains pixel edges without brightening the HUD
  // or bleaching the rest of the sky on contact.
  for(let n=6;n>0;n--){
    const w=round(rx*n/6),h=round(ry*n/6)
    g.globalAlpha=alpha*(7-n)/21
    g.fillRect(x-w,y-round(h*.55),w*2+1,round(h*1.1)+1)
    g.fillRect(x-round(w*.62),y-h,round(w*1.24)+1,h*2+1)
  }
}

function bolt(g,x,y,id,palette,alpha,q){
  let seed=(id|0)^0x5349b7
  const jitter=span=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return round((seed/4294967296-.5)*span)
  }
  const segments=[],length=max(1,y+6),steps=max(5,min(24,round(length/10)))
  let u=x+jitter(min(80,length*.65)),v=-6
  for(let i=1;i<=steps;i++){
    const k=1-i/steps
    const m=i===steps?x:round(u+(x-u)/(steps-i+1))+jitter(12+8*k)
    const n=round(length*i/steps)-6
    segments.push([u,v,m,n,0])
    if(i<steps-1&&i%3===1){
      const dir=jitter(2)>0?1:-1
      let a=m,b=n
      for(let j=0;j<4;j++){
        const c=a+dir*(8+jitter(12)),d=b+6+jitter(11)
        segments.push([a,b,c,d,j+1])
        a=c;b=d
      }
    }
    u=m;v=n
  }
  for(let pass=q===1?1:0;pass<3;pass++){
    const radius=pass===0?4:pass===1?1:0
    for(const [a,b,c,d,branch] of segments){
      if(branch&&(pass===0||q===1&&branch>2))continue
      const dx=c-a,dy=d-b
      const parts=max(1,Math.ceil(max(abs(dx),abs(dy))/(radius+1)))
      g.globalAlpha=alpha*(pass===0?.055:pass===1?.33:.98)*(1-.17*branch)
      g.fillStyle=palette[pass===0?0:pass===1?1:branch?2:3]
      for(let n=0;n<=parts;n++)
        g.fillRect(a+round(dx*n/parts)-radius,b+round(dy*n/parts)-radius,2*radius+1,2*radius+1)
    }
  }
}

function pillar(g,x,y,age,alpha,q){
  for(let i=0;i<4;i++){
    const r=[15,8,4,1][i]
    g.globalAlpha=alpha*[.12,.25,.59,.95][i]
    g.fillStyle=sun[i]
    g.fillRect(x-r,0,2*r+1,y)
  }
  for(let i=0;i<q*4;i++){
    const u=x+(i%2?1:-1)*(6+i)
    const v=round((i*.174+age*2)%1*y)
    g.globalAlpha=alpha*.74;g.fillStyle=sun[2+i%2]
    g.fillRect(u,v,1,min(y-v,14+i))
  }
}

// A low, uneven solar curtain, cached as interleaved warm and bright strands.
// Space between the crests keeps the horizon legible through the flare.
let curtain
function solarSilk(){
  if(curtain)return curtain
  const c=document.createElement('canvas')
  c.width=240;c.height=80
  const g=c.getContext('2d')
  for(let x=0;x<240;x++){
    const edge=sin(x*PI/240)
    const wave=round(31+13*sin(x*.046)+3*sin(x*.153)+2*cos(x*.25))
    const flow=edge*(.69+.11*cos(x*1.73)+.2*sin(x*.19))
    for(let n=5;n>=0;n--){
      g.globalAlpha=flow*(.42-n*.054)
      g.fillStyle=n===0?sun[2]:n<2?sun[1]:n<4?sun[0]:'#d43672'
      g.fillRect(x,wave-2-n*7,1,5+9*n)
    }
    g.globalAlpha=edge
    g.fillStyle=cos(x*.23)>.58?sun[3]:sun[2]
    g.fillRect(x,wave,1,2)
    if(x%3===0){
      const spike=round(edge*(8+7*sin(x*.77)))
      g.globalAlpha=edge*.58
      g.fillRect(x,wave-spike,1,spike)
      g.fillRect(x,wave+6,1,round(spike*.34))
    }
  }
  return curtain=c
}

// Curl the leading tips of small dust devils, cinders or sea spray into
// the longer streaks on the lee side. Cache the two directions separately.
const wakes=new Map()
const streaks={
  'Dust storm':['#84372b','#ff9a44','#fff4bc'],
  'Cinder storm':['#671232','#fd5b23','#fff496'],
  Gale:['#5fb7ca','#a2deef','#f8ffff']
}
function wake(storm,direction){
  const key=storm+direction
  if(wakes.has(key))return wakes.get(key)
  const c=document.createElement('canvas')
  c.width=164;c.height=44
  const g=c.getContext('2d'),colors=streaks[storm]
  const pixel=(x,y,height)=>g.fillRect(direction>0?x:163-x,y,1,height)
  for(let x=0;x<164;x++){
    const u=x/164,fade=sin(PI*u),base=round(20+6*cos(.043*x)+2*sin(.12*x))
    const breadth=round((8+4*sin(x*.13))*fade)
    g.fillStyle=colors[0]
    g.globalAlpha=.38*fade
    pixel(x,base-breadth,2*breadth+1)
    g.fillStyle=colors[1]
    g.globalAlpha=.55*fade
    pixel(x,base-breadth+2,breadth)
    g.fillStyle=colors[2]
    if(cos(.18*x)>-.5)pixel(x,base-1,1)
    if(x%3===1)pixel(x,base+round(sin(x*2)*14),1)
    if(x>82)continue
    const a=x*.106,r=13-x*.13
    g.globalAlpha=(1-x/90)*.95
    pixel(115+round(sin(a)*r*1.5),12+round(cos(a)*r*.83),2)
  }
  wakes.set(key,c)
  return c
}
const wrap=(n,w)=>(n%w+w)%w
export function stormSky(g,w,h,t,layer,q,still,cx=0,cy=0){
  // The leading edge of a front is visible before it becomes dangerous.
  // Electrical flashes still require a timed event in the active storm.
  const {lightning,intensity}=layer
  const storm=layer.hazard||layer.storm,opacity=layer.opacity*(layer.surge??1)
  if(streaks[storm]&&!still){
    const gust=wake(storm,layer.direction)
    for(let i=0;i<q*3;i++){
      const depth=.65+(i%3)*.27
      const x=round(wrap(237*i+(layer.drift-cx)*depth,w+256))-128
      const y=round(wrap(173*i+13*cos(t*.74+i)-cy*depth,h+68))-34
      const air=min(1,((x-w/2)**2+(y-h*.53)**2)/16400)
      const width=round(164*depth),height=round(41*depth)
      g.globalAlpha=air*intensity*opacity*(storm==='Gale'?.44:.74)
      g.drawImage(gust,x-(width>>1),y-(height>>1),width,height)
    }
  }
  if(storm==='Solar flare'){
    g.fillStyle='#ff7f29'
    g.globalAlpha=opacity*intensity*.12
    g.fillRect(0,0,w,h)
    const width=round(w*.85),height=round(h*.42)
    for(let i=0;i<(q===1?1:2);i++){
      const flow=still?0:round(sin(t*.48+i*2)*w*.1)
      g.globalAlpha=opacity*intensity*(i?.68:.86)
      g.drawImage(solarSilk(),round(w*(i*.51-.18))+flow,round(h*(i*.1-.036)),width,height)
    }
  }
  if(still||!electric(storm)||!lightning||lightning.age<0||lightning.age>=.46)return
  const {id,age}=lightning
  const x=round(w*lightning.x),y=round(h*(.2+.15*abs(sin(id))))
  const palette=storm==='Ion storm'?ion:cloud
  const fade=1-age/.46,alpha=opacity*(.48+.52*intensity)*fade
  bloom(g,x,0,round(w*.25),round(h*.44),palette[1],alpha*.2)
  if(age<.32)bolt(g,x,y,id,palette,alpha*(1-(age/.32)**3),q)
}

export function weatherStrikes(g,fx,w,h,ox,oy,q,still){
  for(const f of fx){
    const storm=f.weatherImpact
    if(!electric(storm)&&storm!=='Solar flare'||f.life<=0)continue
    const x=round(ox+f.x),y=round(oy+f.y)
    if(x< -50||x>w+50||y<0||y>h+50)continue
    const palette=storm==='Solar flare'?sun:storm==='Ion storm'?ion:cloud
    const age=1-f.life/f.ttl,alpha=1-age
    const r=still?12:round(5+age*24),d=round(r*.45)
    // Reduced motion keeps an impact marker, without flashes or sky strokes.
    if(!still){
      bloom(g,x,y,r+17,d+9,palette[1],alpha*.46)
      if(storm==='Solar flare')pillar(g,x,y,age,alpha,q)
      else if(age<.74)bolt(g,x,y,f.x*73+f.y*137,palette,1-age/.74,q)
    }
    for(let i=0;i<16;i++){
      const a=PI*i/8,u=x+round(r*cos(a)),v=y+round(d*sin(a))
      g.globalAlpha=alpha;g.fillStyle=palette[i%2?3:2]
      g.fillRect(u-1,v,3,1)
      if(!still&&i%2===0)g.fillRect(u,v-round(8*sin(PI*age)),1,3)
    }
    g.globalAlpha=alpha;g.fillStyle=palette[3]
    g.fillRect(x-3,y,7,1);g.fillRect(x,y-3,1,7)
  }
}
