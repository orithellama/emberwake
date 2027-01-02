import {drawPlanet} from './art/planet.js'
import {logo} from './art/logo.js'
import {oval,random} from './art/rookery-coast.js'
import {islandScene} from './art/rookery.js'
import {stations} from './island-lessons.js'

const {abs,min,max,floor,round,sin,cos,hypot,PI}=Math
const duration=9.2
const mix=(a,b,t)=>a+(b-a)*t
const unit=t=>max(0,min(1,t))
function ease(a,b,t){
  const u=unit((t-a)/(b-a))
  return u*u*(3-2*u)
}
const surface=(width,height)=>Object.assign(document.createElement('canvas'),{width,height})
const colors=s=>s.split(' ').map(c=>'#'+c)

// Stretched, dusty arms alternate warm star-forming regions with blue lanes.
// Bake the density field once. The camera approaches a knot beside the core.
function galaxy(rand){
  const disk=surface(560,340),g=disk.getContext('2d')
  const violet=colors('161238 211948 302060 482c79 754489 a3579d d97cb4 ffafa9 ffd797 ffe6ac ffffdf')
  const blue=colors('121235 1a1d50 253271 3a4c9a 476dc1 7a97de 86cbf0 b0f6fc dffbff fff9cc fffff9')
  const cells=Float32Array.from({length:16384},()=>rand(1024)/1024)
  function noise(x,y){
    const i=floor(x),j=floor(y),k=(j*128+i)&16383
    return mix(mix(cells[k],cells[(k+1)&16383],x-i),mix(cells[(k+128)&16383],cells[(k+129)&16383],x-i),y-j)
  }
  for(let j=0;j<340;j++)for(let i=0;i<560;i++){
    const u=(i-280)/227,v=(j-170)/135,r=hypot(u,v)
    if(r>1.21)continue
    const haze=noise(i/32,j/24),dust=noise(i/10,j/6),grain=noise(i/3,j/2)
    const a=Math.atan2(v,u)+4.9*Math.log(.27+r)+.56*haze+.16*dust
    const arms=(.5+.5*cos(a*2))**1.8
    const fine=.5+.5*cos(6*a+4*grain)
    const gas=unit(arms*(.6+.45*fine)+.37*dust+.41*haze+.25*grain-.45)
    const light=(1-ease(.05,1.22,r))*(.26+.59*gas+.22*fine)+.9*Math.exp(-r*r*24)
    const star=rand(1000)<gas*118
    const level=floor(10*unit(light*.81+rand(10)*.017+(star ? .37 : 0)))
    g.globalAlpha=(1-ease(.64,1.21,r))*min(1,light*2.7)
    const warm=r<.25||sin(3*a+r*11)+dust*1.6>1.29
    g.fillStyle=(warm?violet:blue)[level]
    g.fillRect(i,j,1,1)
  }
  return disk
}

function cloud(rand){
  const c=surface(148,66),g=c.getContext('2d')
  const ramp=colors('568abb 7ab5d6 ace1ea d9f6f6 fffce1')
  const puffs=Array.from({length:19},(_,i)=>{
    const r=5+round((10+rand(15))*sin(i*PI/18))
    return [12+7*i,44-rand(6)-round(r*.42),r]
  })
  for(let k=0;k<5;k++)for(const [x,y,r] of puffs){
    const h=max(2,r-round(k*r*.18))
    oval(g,x-round(k*r*.034),y-r+h,round(r*1.16)-k,h,ramp[k])
  }
  for(let i=0;i<26;i++){
    g.fillStyle=ramp[1+rand(3)]
    g.fillRect(rand(120),46+rand(14),3+rand(19),1)
  }
  return c
}

function skyArt(){
  const rand=random(23087)
  const dust=galaxy(rand)
  const stars=Array.from({length:560},()=>[rand(2001)/1000-1,rand(2001)/1000-1,rand(1000)/1000])
  const clouds=Array.from({length:5},()=>cloud(rand))
  return {dust,stars,clouds}
}
function glow(g,x,y,r,color){
  const haze=g.createRadialGradient(x,y,0,x,y,r)
  haze.addColorStop(0,color);haze.addColorStop(1,color.slice(0,7)+'00')
  g.fillStyle=haze;g.fillRect(x-r,y-r,r*2,r*2)
}
function star(g,x,y,n,tint){
  g.fillStyle=tint;g.fillRect(x-n*2,y,4*n+1,1);g.fillRect(x,y-n,1,2*n+1)
  g.fillStyle='#fffdd7';g.fillRect(x,y,1,1)
}
const starlight=colors('a0c5ed dab0fa ffdeb5 6c93db ff98c7 a0eaf5 8977c9')
function space(g,art,w,h,t,clock){
  const pan=ease(0,1.64,t),warp=ease(.3,1.9,t)*(1-ease(1.9,3.48,t))
  const narrow=w<h*1.25
  const x=w*mix(narrow ? .5 : .72,.5,pan),y=h*mix(narrow ? .28 : .47,.51,pan)
  g.fillStyle='#0c0d27';g.fillRect(0,0,w,h)
  glow(g,w*.83,h*.8,h*.93,'#252863bd')
  glow(g,w*.27,h*.17,h*.87,'#44235c93')
  if(t<2.82){
    const scale=min(w/(narrow?530:760),h/395)*(1+.09*t+.83*t**3)
    const cx=x-t**3*w*.041,cy=y-t**3*h*.082
    g.save()
    g.globalAlpha=1-ease(1.48,2.82,t)
    g.translate(cx,cy);g.rotate(-.38-.08*t*t)
    g.drawImage(art.dust,-280*scale,-170*scale,560*scale,340*scale)
    glow(g,0,0,55*scale,'#ffb657bf')
    g.restore()
  }
  const travel=1.47*pan+1.7*ease(1.2,3.5,t)
  for(let i=0;i<art.stars.length;i++){
    const [a,b,z]=art.stars[i],depth=(4+z-travel)%1
    const u=round(x+a*w*.32/(depth+.09)),v=round(y+b*h*.32/(depth+.09))
    if(u<0||u>=w||v<0||v>=h)continue
    const color=starlight[i%7],blink=.5+.5*sin(clock*2+i)
    g.globalAlpha=(.4+.6*blink)*(1-depth*.59)
    g.fillStyle=color
    const d=max(1,hypot(u-x,v-y)),reach=round(warp*min(22,d*.12)*(1-depth*.72))
    for(let j=0;j<=reach;j++)g.fillRect(u-round(j*(u-x)/d),v-round(j*(v-y)/d),1,1)
    if(i%19===0)star(g,u,v,1+round(blink*1.4),color)
  }
  g.globalAlpha=1
  if(t<1.36)return
  const orbit=ease(1.36,3.5,t),dive=ease(3.45,5.37,t)
  const r=h*(.013+.067*(t-1.36)**2+.5*max(0,t-3.76)**3)
  // The destination lies on the southern ocean of Bloomreach.
  const px=w*(.5+.055*orbit*(1-dive)),py=h*.48-r*.74*dive
  glow(g,px,py,max(14,r*1.46),'#438fdcc9')
  if(t<4.3){
    const mx=round(px-r*1.77-9),my=round(py-r*.58+4),mr=max(1,round(r*.123))
    oval(g,mx,my,mr,mr,'#505183')
    oval(g,mx-1,my-1,max(1,mr-1),max(1,mr-1),'#acabc8')
    oval(g,mx+round(mr*.31),my+round(mr*.27),max(1,round(mr*.7)),max(1,round(mr*.7)),'#787aab')
    for(let i=1;i<=4;i++)oval(g,mx+round(mr*.61*cos(i)),my+round(mr*.57*sin(i)),max(1,mr>>3),1,'#595d90')
  }
  drawPlanet(g,px,py,r,0,t*1.42,174)
  const sunX=round(px-r*.78),sunY=round(py-r*.63)
  if(r>8){
    glow(g,sunX,sunY,r*.52,'#ffdd8aaa')
    star(g,sunX,sunY,max(2,round(h*.038*orbit)),'#fff4bd')
  }
  if(dive){
    g.globalAlpha=dive*.59
    g.fillStyle='#5cbbe2';g.fillRect(0,0,w,h)
    g.globalAlpha=1
  }
}

// Project the actual starting island, then blend in the live scene at its
// own camera coordinates. This keeps the dock, ferry and courier registered.
function island(hero){
  const map=surface(1,1),scene=islandScene(map,stations,hero)
  scene.draw({flyover:true,field:{},time:2.2})
  return {map,origin:scene.point(0,0)}
}
function gulls(g,w,h,t){
  const pass=(t-6.05)/2.1
  if(pass<0||pass>1)return
  for(let i=0;i<5;i++){
    const tail=abs(i-2)
    const x=round(w*(1.58*pass-.24-tail*.073)),y=round(h*(.73-.54*pass+.074*(i-2)+.014*sin(t*4+i)))
    const wing=round(3*sin(t*8+i)),span=round(4+pass*5)
    for(let j=-span;j<=span;j++){
      const u=abs(j)/span,v=y+round(u*wing-2*sin(u*PI))
      g.fillStyle='#12244b';g.fillRect(x+j,v,1,3)
      g.fillStyle='#fffade';g.fillRect(x+j,v,1,2)
    }
    g.fillStyle='#ffc561';g.fillRect(x+1,y,3,1)
  }
}
function coast(g,{map,origin,stars},w,h,t,canvas,scene){
  const finish=ease(6.87,9.12,t)
  const far=max(w/map.width,h/map.height)*mix(1,1.35,ease(5.27,7.32,t))
  const z=mix(far,w/canvas.width,finish)
  const corner=scene.point(0,0)
  const cx=mix(320,corner.x+canvas.width/2,finish),cy=mix(208,corner.y+canvas.height/2,finish)
  const x=w/2-z*cx,y=h/2-z*cy
  g.fillStyle='#11477c';g.fillRect(0,0,w,h)
  g.imageSmoothingEnabled=z<.76
  g.drawImage(map,x+origin.x*z,y+origin.y*z,map.width*z,map.height*z)
  const fog=1-ease(5.3,7.33,t)
  if(fog>0){
    g.globalAlpha=fog*.72
    g.fillStyle='#419ec1';g.fillRect(0,0,w,h)
    glow(g,w*.18,h*.15,h*1.12,'#fffed2aa')
    for(let i=0;i<160;i++){
      const [a,b,p]=stars[i]
      if(abs(a)<.33&&abs(b)<.44)continue
      const phase=sin(t*4+p*37)
      if(phase<.4)continue
      const u=round(x+(320+a*1024)*z),v=round(y+(208+b*512)*z)
      g.fillStyle='#c9fbea'
      g.fillRect(u,v,round(phase*5),1)
      if(i%5===0)star(g,u,v,1,'#cefbff')
    }
  }
  g.imageSmoothingEnabled=false
  g.globalAlpha=1
  gulls(g,w,h,t)
  if(t>8){
    g.globalAlpha=ease(8,8.88,t)
    g.drawImage(canvas,x+corner.x*z,y+corner.y*z,canvas.width*z,canvas.height*z)
  }
  g.globalAlpha=1
}
function clouds(g,{clouds,stars},w,h,t){
  const cover=ease(4.26,5.32,t)*(1-ease(5.57,7.05,t))
  if(!cover)return
  const pass=ease(4.45,7.04,t)
  g.globalAlpha=ease(4.65,5.4,t)*(1-ease(5.46,6.47,t))
  g.fillStyle='#c6edf3';g.fillRect(0,0,w,h)
  for(let i=0;i<27;i++){
    const [a,b,d]=stars[i+6]
    const scale=h/216*(.62+d*.82)*(1+pass*2.39)
    const x=w*(.5+a*(.66+pass*.76)+.16*pass)
    const y=h*(.5+b*(.63+pass*.78)-(pass-.27)*.32)
    const cw=round(scale*148),ch=round(scale*66)
    g.globalAlpha=cover*(.6+d*.4)
    g.drawImage(clouds[i%5],round(x-cw/2),round(y-ch/2),cw,ch)
  }
  g.globalAlpha=1
}

const styles=`
.isleArrival{position:absolute;inset:0;z-index:2;overflow:hidden;container-type:size;background:#0c0d27}
.isleJourney{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated}
.isleWelcome{position:absolute;inset:0;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;
  padding-left:max(7cqw,var(--safe-l));background:linear-gradient(90deg,#0b0b24bd,transparent 66%);
  font-size:clamp(18px,min(2.5cqw,4.75cqh),42px);text-shadow:var(--shadow);color:var(--cream)}
.isleWelcome h1{font:inherit;letter-spacing:.04em;color:var(--mint);margin:0 0 .15em}
.isleWelcome canvas{width:min(38cqw,77cqh);margin-left:-.3em;image-rendering:pixelated}
.isleWelcome p{font-size:.93em;max-width:38cqw;line-height:1.08;margin:.4em 0 1em}
.isle button.isleBegin,.isle button.isleSkip{border:2px solid var(--ink);border-radius:7px;min-height:44px}
.isle button.isleBegin{font-size:1em;padding:.42em .95em;background:#ffd579;color:#301a31;
  box-shadow:inset 0 3px #fff8b0,inset 0 -4px #d4813a,0 4px #150e29;text-shadow:none}
.isleBegin:after{content:'';border:.24em solid transparent;border-right:0;border-left:.34em solid #6d3342;margin-left:.34em}
.isle button.isleSkip{position:absolute;right:calc(2.7cqw + var(--safe-r));top:calc(3.4cqh + var(--safe-t));
  font-size:clamp(18px,min(2.25cqw,4cqh),28px);padding:.35em .82em;background:#171433c9;
  color:#fff0d0;box-shadow:inset 0 0 0 1px #947d9f}
.isleArrival .regionTitle{position:absolute;bottom:7cqh;width:100%;justify-content:center;
  text-shadow:var(--shadow);font-size:clamp(26px,min(5cqw,8.4cqh),72px);pointer-events:none}
@container (aspect-ratio < 1.25){
 .isleWelcome{align-items:center;text-align:center;padding:0;justify-content:flex-end;padding-bottom:9cqh}
 .isleWelcome canvas{width:71cqw}
 .isleWelcome p{max-width:80cqw}
}`

function el(tag,cls,text=''){
  const node=document.createElement(tag)
  node.className=cls
  node.textContent=text
  return node
}

// The caller leaves the first playable frame underneath the flight. No
// simulation ticks, network writes or changes to the character happen here.
export function islandArrival({root,canvas,scene,signal,hero}){
  return new Promise(resolve=>{
    if(signal?.aborted)return resolve()
    const motion=matchMedia('(prefers-reduced-motion: reduce)')
    const layer=el('section','isleArrival'),view=el('canvas','isleJourney')
    const welcome=el('div','isleWelcome'),banner=el('canvas','')
    const begin=el('button','isleBegin','Begin journey'),skip=el('button','isleSkip','Skip intro')
    const location=el('div','regionTitle'),name=el('span','')
    layer.setAttribute('role','dialog')
    layer.setAttribute('aria-label','Welcome to Emberwake')
    layer.setAttribute('aria-modal','true')
    view.setAttribute('aria-hidden','true')
    banner.setAttribute('aria-hidden','true')
    logo(banner)
    welcome.append(el('h1','','Welcome, courier!'),banner,el('p','','Your journey begins on Gullwake Isle.'),begin)
    location.append(el('i',''),name,el('i',''))
    layer.append(el('style','',styles),view,welcome,location,skip)
    root.append(layer)
    const g=view.getContext('2d',{alpha:false})
    const art=skyArt()
    let start=null,raf,last=-Infinity,closed=false
    function finish(){
      if(closed)return
      closed=true
      cancelAnimationFrame(raf)
      signal?.removeEventListener('abort',finish)
      window.removeEventListener('keydown',key,true)
      motion.removeEventListener('change',motionChange)
      layer.remove()
      resolve()
    }
    function launch(){
      if(motion.matches)return finish()
      if(start!==null)return
      begin.disabled=true
      skip.focus({preventScroll:true})
      Object.assign(art,island(hero))
      start=performance.now()
    }
    function key(e){
      if(e.metaKey||e.ctrlKey||e.altKey)return
      e.stopPropagation()
      if(e.key==='Tab'){
        e.preventDefault()
        if(start===null&&document.activeElement===skip)begin.focus()
        else skip.focus()
      }else if(e.key==='Escape')finish()
      else if(e.key==='Enter'||e.key===' '){
        e.preventDefault()
        if(e.repeat)return
        if(start!==null||e.target===skip)finish()
        else launch()
      }
    }
    function motionChange(){
      if(motion.matches&&start!==null)finish()
      else if(!motion.matches){cancelAnimationFrame(raf);draw(performance.now())}
    }
    function draw(now){
      const t=start===null?0:max(0,(now-start)/1000)
      if(t>=duration)return finish()
      if(!motion.matches)raf=requestAnimationFrame(draw)
      if(start===null&&now-last<60)return
      last=now
      const scale=min(1,700/canvas.width,440/canvas.height)
      const w=round(canvas.width*scale),h=round(canvas.height*scale)
      if(view.width!==w||view.height!==h){
        view.width=w;view.height=h
        g.imageSmoothingEnabled=false
      }
      if(t<5.42)space(g,art,w,h,t,now/1000)
      else coast(g,art,w,h,t,canvas,scene)
      if(t>4.26&&t<7.72)clouds(g,art,w,h,t)
      welcome.style.opacity=1-ease(0,.48,t)
      if(t>.48)welcome.hidden=true
      const label=t<5?'Bloomreach':'Gullwake Isle'
      if(name.textContent!==label)name.textContent=label
      location.style.opacity=t<5?ease(2.43,2.82,t)*(1-ease(3.65,4.11,t)):
        ease(6.02,6.48,t)*(1-ease(7.49,7.95,t))
    }
    begin.onclick=launch
    skip.onclick=finish
    signal?.addEventListener('abort',finish,{once:true})
    window.addEventListener('keydown',key,true)
    motion.addEventListener('change',motionChange)
    begin.focus({preventScroll:true})
    draw(performance.now())
  })
}
