import {gameKey} from './game-keys.js'
import {driveLock} from './kingdoms.js'
import {dissolve} from './art/transition.js'
import { actor, ship as hull } from './art/actors.js'
import { cabin } from './art/cabin.js'
import { flagship } from './art/ships.js'
import { heroPose } from './art/motion.js'
import { icon } from './art/icons.js'
import { sky } from './art/sky.js'
import { worlds } from './lore.js'
import { sortie, advance, proceed, collect, vault, plates, walls, gate } from './dogfight.js'

// The array index is the saved hull ID. Add new designs at the end.
export const shipModels = [
  { name:'Moth', role:'Postal shuttle', coin:0, crystal:0, bonus:{}, plume:['#5c5ce3','#57deff','#adfffa'],
    description:'Nell’s red mailship came home carrying a cracked bell. Repair the drive after earning the Seed Sigil to fly between worlds.' },
  { name:'Kestrel', role:'Sky racer', coin:780, crystal:14, bonus:{thrust:20}, plume:['#da3f46','#ff9236','#ffdb63'],
    description:'Kite End pilots painted gold streaks on these long teal vanes so their families could spot them from the stands.' },
  { name:'Sunbell', role:'Solar clipper', coin:1650, crystal:24, bonus:{fireRate:12}, plume:['#964fd1','#fa6ac0','#ffc1ed'],
    description:'A brass collector curls around the violet hull. At sunrise, the three glass lenses cast tiny pink stars on the deck.' },
  { name:'Brindle', role:'Foundry tug', coin:2400, crystal:32, bonus:{drilling:30}, plume:['#d23820','#ff751c','#ffeb92'],
    description:'The haulers of Furnace Row call her Old Teeth. Look for the black stripes on her heavy orange salvage claws.' },
  { name:'Tideglass', role:'Deep sky surveyor', coin:3600, crystal:44, bonus:{thrust:12,drilling:20}, plume:['#2766f4','#29dfde','#b7fff9'],
    description:'The spiral chamber on her flank holds a drop from every sea her crew has crossed. A blue tide chart marks the deck.' },
  { name:'Nightjar', role:'Eclipse interceptor', coin:5200, crystal:60, bonus:{fireRate:24}, plume:['#871c86','#ff276d','#ffd7ca'],
    description:'A pair of swept blades cuts a sliver of black from the sky. Only the crimson lights give her away in the Hush.' },
  { name:'Aurelia', role:'Royal star ark', coin:7500, crystal:80, bonus:{thrust:15,fireRate:15,drilling:15}, plume:['#03896f','#68faba','#fff3a6'],
    description:'Seven goldsmiths set the crown above her jade sails. A matching crown is inlaid in the floor of the royal cabin.' },
]
export const shipNames = shipModels.map(model=>model.name)
const bonusNames={thrust:'thrust',fireRate:'fire rate',drilling:'mining speed'}
export function hullBonusText({bonus}){
  return Object.entries(bonus).map(([key,n])=>'+'+n+'% '+bonusNames[key]).join(' · ')||'Standard systems'
}

// The first three conversions share Moth’s original cockpit and fittings.
const paint = [
  'fff9df ffe9bb dfaca2 a46b7c f55251 ff9261 a53653 8f4152 275475 259fae 6cf5ed a4f5ff',
  'c1ffed 6be1cd 2f9fa1 226181 363a69 705a9c 25254a 34234b 943e33 f99034 ffd15c fff19a',
  'ebbcff b779e6 844bc2 4b3987 ffb63d fff39f d65c37 8b3658 783a89 d452a5 ff89bd ffe4cb',
].map(list => list.split(' ').map(value=>parseInt(value,16)))

export function vessel(index=0,frame=0,gear=1) {
  if(Number.isInteger(index)&&index>=3&&index<shipModels.length)return flagship(index,frame&3,gear)
  const ship = hull(frame&3,gear)
  if(index!==1 && index!==2) return ship
  const ctx=ship.getContext('2d')
  const image=ctx.getImageData(0,0,ship.width,ship.height)
  const data=image.data
  for(let i=0;i<data.length;i+=4){
    if(!data[i+3])continue
    const swatch=paint[0].indexOf((data[i]<<16)|(data[i+1]<<8)|data[i+2])
    if(swatch<0)continue
    const value=paint[index][swatch]
    data[i]=value>>16
    data[i+1]=(value>>8)&255
    data[i+2]=value&255
  }
  ctx.putImageData(image,0,0)
  const ink='#201736', gold='#ffcb59', white='#fff4c4'
  function box(color,x,y,w=1,h=1) {
    ctx.fillStyle=color
    ctx.fillRect(x,y,w,h)
  }
  function line(color,x,y,x1,y1) {
    const dx=x1-x,dy=y1-y,n=Math.max(1,Math.abs(dx),Math.abs(dy))
    for(let i=0;i<=n;i++)box(color,x+Math.round(dx*i/n),y+Math.round(dy*i/n))
  }
  // Fill a triangular wing panel with one scan line per pixel row.
  function facet(color,x1,y1,x2,y2,x3,y3){
    const pts=[[x1,y1],[x2,y2],[x3,y3]].sort((a,b)=>a[1]-b[1])
    const [a,b,c]=pts
    const x=(p,q,y)=>Math.round(p[0]+(q[0]-p[0])*(y-p[1])/(q[1]-p[1]||1))
    for(let y=a[1];y<=c[1];y++){
      const left=x(a,c,y),right=y<b[1]?x(a,b,y):x(b,c,y)
      box(color,Math.min(left,right),y,1+Math.abs(right-left))
    }
  }
  const pulse=frame%4===2?white:gold
  if(index===1){
    const light='#98ffea', teal='#31bcb6', blue='#29618a', violet='#3b3b6e'
    // Knife-edged dorsal sails, an extended bow and a forked trailing wing.
    ctx.clearRect(0,0,86,17)
    ctx.clearRect(0,17,29,6)
    facet(ink,24,24,24,15,51,2)
    facet(teal,25,22,25,16,48,4)
    line(light,25,16,46,5)
    line(gold,26,18,34,14)
    facet(ink,44,19,80,2,68,19)
    facet(violet,48,18,77,4,67,18)
    facet(teal,47,18,78,4,65,13)
    line(light,50,17,75,5)
    line(gold,57,17,68,11)
    line(gold,62,17,68,14)
    facet(ink,53,24,83,9,71,22)
    facet(blue,57,23,80,11,70,21)
    line(light,60,21,80,11)
    facet(ink,0,52,15,40,33,45)
    facet(teal,2,51,16,41,31,45)
    facet(blue,5,50,20,45,29,45)
    line(light,3,50,16,41)
    box(white,9,48,4)
    facet(ink,40,50,85,58,65,66)
    facet(violet,43,51,81,58,65,65)
    facet(blue,43,51,79,58,60,60)
    facet(ink,39,45,51,41,84,53)
    facet(ink,39,45,84,53,59,60)
    facet(teal,42,45,51,42,81,53)
    facet(blue,42,45,81,53,59,59)
    facet(light,42,45,51,42,57,45)
    line(light,52,43,78,52)
    line(gold,50,48,71,53)
    line(gold,53,51,63,54)
    line(teal,58,55,72,54)
    for(const x of [51,54,57])line(ink,x,53,x+3,56)
    box(pulse,78,53,4)
    box(gold,62,13,2)
  }else{
    const deep='#5c326d', magenta='#c454af', orange='#de723e'
    // Sunbell's brass collector surrounds the engines. Two eclipsing arcs
    // are drawn on opposite sides of the hull.
    ctx.clearRect(0,0,86,10)
    ctx.clearRect(50,10,28,5)
    function arc(front){
      const bands=[[ink,-3,-3,7,7],[orange,-2,-2,5,5],[gold,-2,-2,3,4],[white,-2,-1,1,3]]
      if(!front)ctx.globalCompositeOperation='destination-over'
      for(const [color,dx,dy,w,h] of front?bands:bands.reverse()){
        for(let i=0;i<=124;i++){
          const a=i/124*Math.PI+(front?Math.PI/2:-Math.PI/2)
          const x=Math.round(62+16*Math.cos(a)-6*Math.sin(a))
          const y=Math.round(32+29*Math.sin(a))
          box(color,x+dx,y+dy,w,h)
        }
      }
      ctx.globalCompositeOperation='source-over'
    }
    arc(false)
    facet(ink,14,39,8,24,23,28)
    facet(gold,14,36,9,25,22,29)
    facet(white,13,30,9,25,19,28)
    facet(ink,14,34,1,30,8,40)
    facet(gold,13,34,3,31,9,39)
    line(white,3,31,11,34)
    arc(true)
    function lens(x,y,r){
      for(const [color,radius] of [[ink,r],[gold,r-1],[deep,r-3],[magenta,r-4]]){
        if(radius<1)continue
        for(let j=-radius;j<=radius;j++){
          const span=Math.round(Math.sqrt(radius*radius-j*j))
          box(color,x-span,y+j,span*2+1)
        }
      }
      box(white,x-1,y-2,2,2)
      box(pulse,x-2,y,5)
      box(pulse,x,y-3,1,7)
    }
    lens(47,32,8)
    lens(54,56,5)
    lens(60,7,5)
    line(white,7,43,17,41)
    line(gold,11,49,26,53)
    line(gold,26,53,40,51)
  }
  const edge=ctx.getImageData(0,0,86,72).data
  for(let i=0;i<edge.length;i+=4){
    if(edge[i+3])continue
    for(const delta of [-344,344,-4,4]){
      const k=i+delta
      if(Math.abs(delta)===4 && Math.floor(i/344)!==Math.floor(k/344))continue
      if(edge[k+3] && (edge[k]>40 || edge[k+2]>56)){
        box(ink,i/4%86,Math.floor(i/344))
        break
      }
    }
  }
  return ship
}

function node(tag,className,text=''){
  const el=document.createElement(tag)
  el.className=className
  el.textContent=text
  return el
}

function cost(coin,crystal,bag){
  const line=node('div','flight-cost')
  for(const [name,value,label] of [['coin',coin,'crowns'],['crystal',crystal,'aether']]){
    const img=icon(name)
    img.setAttribute('aria-hidden','true')
    const amount=node('span',bag&&(bag[name]??0)<value?'short':'',(value??0).toLocaleString('en-US'))
    amount.setAttribute('aria-label',amount.textContent+' '+label)
    line.append(img,amount)
  }
  return line
}

const affordable=(bag,spec)=>bag.coin>=spec.coin&&bag.crystal>=spec.crystal
export function selectShip(game,index){
  const s=game.s
  if(!Number.isInteger(index)||!shipModels[index]||s.shipIndex===index)return false
  const spec=shipModels[index],buy=!s.fleet.includes(index)
  if(buy){
    if(!affordable(s.bag,spec))return false
    s.bag.coin-=spec.coin
    s.bag.crystal-=spec.crystal
    s.fleet.push(index)
  }
  s.shipIndex=index
  game.sound(buy?'level':'ui')
  game.emit('save')
  return true
}

export function hangar(game,body,show){
  const s=game.s
  const funds=node('div','flight-funds','Owned  '+s.fleet.length+' / '+shipModels.length)
  funds.append(cost(s.bag.coin,s.bag.crystal))
  const cards=node('div','flight-fleet'),detail=node('article','flight-detail')
  let interior=false
  function preview(i){
    const spec=shipModels[i],owned=s.fleet.includes(i),active=s.shipIndex===i
    for(const [n,card] of [...cards.children].entries())card.setAttribute('aria-pressed',String(n===i))
    const image=node('button','flight-plate'+(interior?' interior':''))
    image.style.setProperty('--plume',spec.plume[0])
    image.append(interior?cabin(i,1):vessel(i,2),node('span','',interior?'View hull':'View cabin'))
    image.onclick=()=>{interior=!interior;preview(i);detail.firstChild.focus({preventScroll:true})}
    const text=node('div','flight-copy')
    text.append(node('small','',spec.role),node('div','flight-name',spec.name),node('div','flight-bonus',hullBonusText(spec)),node('div','flight-story',spec.description))
    const controls=node('div','flight-order')
    const button=node('button','action primary',active?'Active':owned?'Select':'Buy')
    button.setAttribute('aria-label',button.textContent+' '+spec.name)
    button.disabled=active||!owned&&!affordable(s.bag,spec)
    button.onclick=()=>{if(selectShip(game,i))show()}
    controls.append(owned?node('div','flight-owned','Owned'):cost(spec.coin,spec.crystal,s.bag),button)
    text.append(controls)
    detail.replaceChildren(image,text)
  }
  for(const [i,spec] of shipModels.entries()){
    const card=node('button','flight-card'+(s.fleet.includes(i)?' owned':''))
    card.setAttribute('aria-label','Preview '+spec.name)
    card.append(vessel(i),node('span','',spec.name))
    card.onclick=()=>preview(i)
    cards.append(card)
  }
  preview(s.shipIndex)
  body.append(funds,cards,detail)
}

// Draw thrust in the same native coordinates as the two engine outlets.
function exhaust(ctx,x,y,length,colors,phase){
  for(let i=0;i<length;i++){
    const ratio=1-i/length
    const pulse=.87+.13*Math.cos(i*.74-phase)
    const offset=Math.round((1-ratio)*Math.sin(i*.22-phase))
    for(let n=0;n<3;n++){
      const falloff=ratio-(n*.19)
      if(falloff<=0)continue
      const h=Math.round((5-n)*falloff*pulse)
      ctx.fillStyle=colors[n]
      ctx.fillRect(x+i,y+offset-h,1,1+h*2)
    }
    if(ratio>.82){
      ctx.fillStyle='#fffee7'
      ctx.fillRect(x+i,y-1,1,2)
    }
  }
}

// Both pilots use the same engine sockets and the hull's actual damage.
// Draw in ship-local space, facing left, with the origin between the engines.
export function engines(g,index,t,throttle,health,hit=false,reduced=false){
  const colors=shipModels[index]?.plume||shipModels[0].plume
  const phase=reduced?0:Math.floor(t*19)
  const speed=Math.max(0,Math.min(1.7,throttle))
  const burn=health<.45
  const pulse=burn&&!reduced?Math.cos(phase*1.7)*2:0
  const n=4+Math.round(speed*14+pulse)
  g.save()
  g.globalAlpha=.4+Math.min(.6,speed)
  for(const y of [-5,5]){
    exhaust(g,16,y,n,colors,phase+y)
    if(!reduced&&speed>.7){
      for(let i=0;i<6;i++){
        const p=((phase*3+i*7)%31)/31
        g.fillStyle=i%2?colors[1]:colors[2]
        g.fillRect(18+Math.round((n+12)*p),y+Math.round(Math.sin(i*14)*p*5),p>.7?1:3,1)
      }
    }
  }
  g.restore()
  if(health>.68&&!hit)return
  g.save()
  const count=hit?12:burn?8:3
  for(let i=0;i<count;i++){
    const p=reduced?.26:((phase+i*9)%23)/23
    const x=Math.round(10+p*(18+speed*11)),y=Math.round(-9+Math.sin(i*11)*p*11-p*6)
    const radius=1+Math.floor(p*4)
    g.globalAlpha=(1-p)*.8
    g.fillStyle=i%2?'#714863':'#452745'
    g.fillRect(x-radius,y-radius,radius*2,radius*2)
    g.fillStyle=hit||burn?i%2?'#fff46f':'#ff6e40':'#aaa3c4'
    g.fillRect(x+radius,y+2,i%3+1,1)
  }
  g.restore()
}

// The combat HUD stays in CSS pixels. Every ship, tracer, bulkhead and
// spark shares the same native 384 × 216 coordinate system as the collision map.
const ink='#160f2a', steel='#756293', lip='#b598ad', gold='#ffcb59'
const white='#fff0c1', coral='#ff5a58', mint='#89fdf0', plum='#38274c'
const {round,sin,cos}=Math
function brush(g) {
  function box(color,x,y,w=1,h=1) {
    g.fillStyle=color
    g.fillRect(round(x),round(y),round(w),round(h))
  }
  function line(color,x,y,u,v,size=1) {
    const n=Math.max(Math.abs(round(u-x)),Math.abs(round(v-y)),1)
    for(let i=0;i<=n;i++)box(color,x+(u-x)*i/n,y+(v-y)*i/n,size,size)
  }
  function disk(color,x,y,r) {
    for(let j=-r;j<=r;j++){
      const n=round(Math.sqrt(r*r-j*j))
      box(color,x-n,y+j,n*2+1)
    }
  }
  return {box,line,disk}
}

function plate(w,h,paint) {
  const canvas=node('canvas','')
  canvas.width=w;canvas.height=h
  paint(brush(canvas.getContext('2d')))
  return canvas
}

export function corsair(frame=0){
  // The lower deck is armored. A tattered red solar sail above the bridge
  // carries the captain's ivory skull. Three brass guns sit on the rail.
  return plate(70,58,({box:b,line:l,disk:d})=>{
    const red='#bb3150',shade='#752741',violet='#513565'
    b(ink,37,1,3,44);b(gold,38,1,1,30)
    for(let i=0;i<20;i++){
      const y=2+round(sin(frame*1.6+i*.4))
      b(ink,39+i,y,1,7)
      b(coral,39+i,y+1,1,i>12?2:4)
      b(red,39+i,y+4,1,2)
    }
    for(let y=0;y<22;y++) {
      const x=22-round(9*sin(y*.096)),len=25+Math.floor(y*.43)
      b(ink,x-1,y+9,len+2,1)
      if(!y||y===21)continue
      b(shade,x,y+9,len)
      b(red,x+1,y+9,len-3)
      b(coral,x+2,y+9,4+Math.floor(y*.28))
      b('#ff9f70',x+2,y+9)
      if(y%5!==2)b('#f35558',x+len-7,y+9,2)
      if(y>17)b(ink,x+9+y%3,y+9,2)
    }
    l(ink,3,37,25,9);l(gold,5,36,23,12)
    l(ink,50,10,64,35)
    d(shade,35,20,7)
    d(white,35,19,5)
    b(white,32,22,7,3)
    b(ink,31,18,3,3);b(ink,37,18,3,3);b(ink,35,21)
    b(ink,33,23,1,2);b(ink,37,23,1,2)
    b(ink,20,8,32,2);b(gold,21,8,30)
    for(const y of [26,39]){
      b(ink,51,y,17,10);b(steel,54,y+1,12,6)
      b(violet,55,y+4,11,4);b(coral,65,y+2,2,6)
      b(gold,56,y+2,1,5);b(gold,59,y+2,1,5)
    }
    b(ink,24,28,25,10);b(steel,25,29,21,5)
    b(mint,29,30,11,2);b(white,29,30,5)
    for(let y=0;y<19;y++){
      const x=2+round(y*1.1),n=59-x-Math.floor(y*.39)
      b(ink,x,34+y,n)
      if(y===0||y===18)continue
      b(violet,x+2,34+y,n-4)
      if(y<8)b(steel,x+2,34+y,n-8)
      if(y>11)b(plum,x+2,34+y,n-4)
      if(y===2||y===9||y===16)b(gold,x+2,34+y,n-4)
    }
    l(white,2,35,20,50);l(gold,3,35,20,51)
    for(const x of [19,30,41]){
      d(ink,x,39,4);d(gold,x,39,3);d(ink,x,39,2)
      b(coral,x-2,38,3,2);b(white,x-2,38)
      b('#e69362',x+1,45,2,3)
    }
    b(ink,0,33,17,2);b(gold,2,33,14)
    b(white,2,32,3);b(ink,22,53,23);b(red,24,52,15)
  })
}

export function raider(){
  return plate(38,28,({box:b,line:l})=>{
    for(const s of [-1,1]){
      for(let j=0;j<=13;j++){
        const x=10+j*1.5,y=13+s*j
        b(ink,x,y,32-x)
        if(j<13){b('#8d345a',x+2,y,29-x);b(coral,x+2,y,3)}
      }
      b(ink,20,11+s*6,17,6)
      b(steel,21,12+s*6,14,4);b(mint,34,12+s*6,2,4)
      b(gold,22,12+s*6,5)
    }
    for(let j=-5;j<=5;j++){
      const x=Math.abs(j)*2
      b(ink,x,14+j,30-x)
      if(Math.abs(j)<5)b(j<0?'#fc6658':'#ad3056',x+1,14+j,27-x)
    }
    b(ink,12,10,10,7);b(mint,13,11,7,3)
    b(white,13,11,3,2);b('#237799',14,14,7,2)
    l(white,2,13,9,10);b(gold,5,14,5)
    b(ink,26,10,2,8)
  })
}

export function meteor(){
  return plate(22,22,({disk:d,box:b})=>{
    d(ink,11,11,10);d('#9b3346',10,11,9);d('#f36045',8,10,8)
    d('#ffc65c',7,9,6);d('#fff09c',6,9,5);d('#fffad9',6,8,3)
    d('#98404c',12,12,7);d('#592c47',12,11,6)
    d('#bf4e39',11,7,3);d('#733347',12,8,2)
    d('#371f3f',14,13,3);d('#371f3f',8,12,2)
    b('#ffd475',8,6,3);b('#ff9553',16,9,2,2);b('#ff9553',9,16,2)
  })
}

export function sentry(frame=0,hit=false){
  return plate(25,20,({box:b,disk:d})=>{
    const x=12,y=9
    d(ink,x,y,9);d(hit?white:'#934464',x,y,7)
    b(coral,x-5,y-6,9,3);b('#ffa77f',x-3,y-6,5)
    b(ink,x-7,y-2,15,6);b(coral,x-4,y,9,2)
    b(white,x-1,y-1,3,3)
    for(const s of [-1,1]){
      b(ink,x+s*10-2,y-4,5,9);b(steel,x+s*10-1,y-3,3,6)
      b(gold,x+s*10-1,y+4,3,2+frame%2)
    }
  })
}

function deckArt(){
  return plate(384,216,({box:b,line:l,disk:d})=>{
    // Starboard windows, gantries and riveted deck plating.
    b(ink,9,23,366,171)
    b(steel,12,24,360,168)
    b('#291e3e',14,26,356,164)
    b('#544368',18,38,348,142)
    b(ink,17,180,350,10)
    for(let x=19;x<363;x+=23){
      for(let y=40;y<179;y+=20){
        b('#312848',x,y,22,19)
        b((x+y)%3?'#44395f':'#483a63',x+1,y+1,21,17)
        b('#67517c',x+2,y+1,18)
        b('#302448',x+2,y+3);b('#302448',x+19,y+15)
        if((x*3+y)%7===0)for(let j=0;j<3;j++)b('#2f2346',x+5,y+6+j*3,11)
      }
    }
    for(let x=18;x<342;x+=44){
      b(ink,x,27,42,12);b('#204565',x+1,28,40,9)
      b('#58879f',x+2,29,37,2);b('#8edccc',x+2,29,13)
      for(let k=0;k<4;k++)b(ink,x+10*k,28,2,9)
      b('#5f527c',x,181,38,7);b(mint,x+12,182,14,2)
      b('#219eb0',x+12,184,14)
      b(gold,x+2,181,3);b(gold,x+31,181,3)
    }
    for(const x of [11,363]){
      b(ink,x,38,11,142)
      for(let y=43;y<174;y+=19){
        b('#615379',x+1,y,8,16);b(lip,x+2,y,6,2)
        b(plum,x+2,y+5,6,10);b(coral,x+3,y+6,3,3)
      }
    }
    for(const w of walls){
      b(ink,w.x-2,w.y-3,20,w.h+6);b('#35294c',w.x,w.y,16,w.h)
      for(let y=w.y+1;y<w.y+w.h-11;y+=14){
        b(steel,w.x+1,y,14,12);b(lip,w.x+1,y,14,2)
        b('#47335c',w.x+3,y+5,10,6)
        for(let i=1;i<=3;i++)b(ink,w.x+1+i*3,y+5,1,5)
      }
      for(const y of [w.y-2,w.y+w.h-6]){
        b(ink,w.x-2,y,20,9)
        for(let j=0;j<4;j++)l(j%2?coral:gold,w.x+j*4,y+6,w.x+j*4+3,y+1,2)
      }
    }
    for(const y of [37,172]){
      b(ink,296,y,19,9);b(steel,297,y+1,17,5)
      b(gold,301,y+2,9,2)
    }
    for(const x of [31,51,329,349])for(const y of [46,159]){
      b(ink,x-7,y,15,13);b('#99576b',x-6,y+1,13,10)
      b('#e49b76',x-6,y+1,13,2);b('#68395a',x-4,y+3,9,7)
      l('#dd8563',x-5,y+2,x+4,y+9);l('#dd8563',x+4,y+2,x-5,y+9)
    }
    d(ink,337,109,20);d('#875b64',337,109,18);d(plum,337,109,16)
    for(const y of [76,137])for(let x=318;x<=350;x+=8){
      b(ink,x,y,6,5);b(gold,x+1,y+1,4,3);b(white,x+1,y+1,3)
    }
  })
}

function renderer(canvas,index,r,state){
  const g=canvas.getContext('2d',{alpha:false})
  const {box:b,line:l,disk:d}=brush(g)
  const ship=[],pirate=[],hero=new Map(),treasure=[actor('chest'),actor('chest',1)]
  const fighter=raider(),rock=meteor(),deck=deckArt()
  const drones=[sentry(),sentry(1),sentry(0,true),sentry(1,true)]
  for(let i=0;i<4;i++){
    const art=vessel(index,i,0)
    ship.push(art);pirate.push(corsair(i))
  }
  const stars=Array.from({length:110},(_,i)=>({
    x:Math.random(),y:Math.random(),speed:8+i%6*13,
    tint:['#745a8a','#ad81a4','#d6bbe6','#70dbe5','#fff5cd'][i%5]
  }))
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let w,h,back
  function resize(){
    const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight)
    w=canvas.width=Math.max(384,round(216*aspect))
    h=canvas.height=Math.max(216,round(384/Math.max(.5,aspect)))
    g.imageSmoothingEnabled=false
    back=sky(w,h,r)
  }
  function board(run,t,f){
    const p=run.pilot
    g.drawImage(deck,0,0)
    for(const [i,o] of plates.entries()){
      const color=run.lit[i]?mint:gold
      const x=o.x,y=o.y
      d(ink,x,y,15);d(steel,x,y,13);d(plum,x,y,11)
      d(color,x,y,9);d(ink,x,y,7)
      if(run.lit[i]){
        l(color,x-5,y,x-1,y+4,2);l(color,x-1,y+4,x+5,y-3,2)
      }else{
        l(gold,x-3,y-4,x+2,y,2);l(gold,x+2,y,x-3,y+4,2)
        for(let j=0;j<4;j++)b(white,x+cos(t*3+j*1.57)*12,y+sin(t*3+j*1.57)*12,2,2)
      }
    }
    const open=run.lit.every(Boolean)
    if(!open){
      b('#f6326e55',gate.x-2,45,10,127)
      for(let y=45;y<172;y++){
        b(coral,gate.x,y);b(coral,gate.x+5,y)
        b('#ffb68f',gate.x+2+cos(t*9+y*.32)*1.6,y,2)
      }
    }
    for(const o of run.foes){
      if(o.hp<=0)continue
      const x=round(o.x),y=round(o.y)
      b('#281f3977',x-8,y+12,16,3)
      g.drawImage(drones[f%2+(o.hit?2:0)],x-12,y-9)
      if(o.cd<.4)d(gold,x,y,2)
    }
    const chest=treasure[Number(run.phase==='treasure')]
    if(open)d('#f1c86735',337,109,20+round(sin(t*4)*2))
    g.drawImage(chest,round(vault.x-chest.width/2),round(vault.y-chest.height/2))
    const moving=p.vx||p.vy
    const pose=heroPose(state,p.dash>0?'roll':p.cd>0?'strike':moving?'walk':'idle','gun')
    const frame=p.dash>0?Math.floor(12*(1-p.dash/.16)):p.cd>0?Math.floor(12*(1-p.cd/.22)):Math.floor(t*(moving?30:4))%12
    const key=[pose,frame,p.dir].join('/')
    if(!hero.has(key))hero.set(key,actor('hero',state.gear.blade,frame,p.dir,pose))
    const art=hero.get(key)
    b('#21172c88',p.x-8,p.y+9,16,4)
    if(p.immune>0)g.globalAlpha=.72
    g.drawImage(art,round(p.x-art.width/2),round(p.y+11-art.height))
    g.globalAlpha=1
  }
  function space(run,t,f){
    const p=run.pilot
    for(const o of run.comets){
      const x=round(o.x),y=round(o.y),radius=o.r
      exhaust(g,x,y,34,['#a5483955','#e54b4777','#ffab5999'],Math.floor(t*13))
      for(let k=0;k<8;k++){
        const dx=(k*7+Math.floor(t*47))%45
        b(k%2?coral:gold,x+dx,y+sin(k*77)*radius,2,1)
      }
      g.drawImage(rock,x-radius,y-radius,2*radius,2*radius)
    }
    for(const o of run.foes){
      if(!o.hp&&o.type!=='captain')continue
      const big=o.type==='captain',a=big?pirate[f]:fighter
      const x=round(o.x),y=round(o.y),dx=round(x-a.width/2),dy=round(y-a.height/2)
      if(o.hp){
        for(const sy of big?[31,44]:[8,20])exhaust(g,dx+a.width-4,dy+sy,big?26:14,['#792f6a','#e54864','#ffe899'],f+sy)
      }else{
        for(let j=0;j<4;j++)d('#aaa0c177',x+j*7,y-20-j*4+round(sin(t*2+j)*4),4+j)
        g.globalAlpha=.65
      }
      g.drawImage(a,dx,dy);g.globalAlpha=1
      if(o.hit)d('#fff1bd80',x,y,big?15:9)
      if(o.cd<.4&&o.hp)d(gold,dx+2,y,big?3:2)
      if(!o.hp)continue
      const w=big?47:23
      b(ink,x-w/2-1,dy-6,w+2,5)
      b(coral,x-w/2,dy-5,Math.ceil(w*o.hp/o.max),3)
      b('#ffa369',x-w/2,dy-5,Math.ceil(w*o.hp/o.max),1)
    }
    const x=round(p.x),y=round(p.y+sin(t*4)*.9)
    const power=p.dash>0?1.7:Math.min(1,t*2)*(.93+p.vx*.002)
    g.save()
    g.translate(x,y);g.scale(-1,1)
    if(!reduced)g.rotate(Math.min(.21,Math.max(-.21,-p.vy*.0015)))
    engines(g,index,t,power,p.hp/p.max,p.immune>0,reduced)
    if(p.immune>0)g.globalAlpha=.65
    g.drawImage(ship[f],-23,-19,46,39)
    g.restore()
    if(p.cd>.09)d(white,x+20,y+4,2)
  }
  function draw(run,clock){
    const t=reduced?run.time:clock,f=Math.floor(t*9)%4
    g.drawImage(back,0,0)
    for(const star of stars){
      const x=((star.x*(w+12)-t*star.speed*(run.deck?.1:1))%(w+12)+w+12)%(w+12)
      b(star.tint,x-6,star.y*h,run.deck?1:1+Math.floor(star.speed/18))
    }
    g.save()
    g.translate(round((w-384)/2),round((h-216)/2))
    if(run.deck)board(run,t,f)
    else space(run,t,f)
    for(const o of run.bolts){
      const shade=o.hostile?'#ff3e59':'#47eaff'
      const len=o.hostile?.056:.032
      l(shade,o.x,o.y,o.x-o.vx*len,o.y-o.vy*len,3)
      b(white,o.x,o.y,2,2)
      if(o.hostile)b('#ffbb93',o.x+1,o.y-1,1,5)
    }
    for(const o of run.bursts)b(o.tint,o.x,o.y,o.size,o.size)
    g.restore()
  }
  resize()
  return {draw,resize}
}

export function flight(game,done){
  if(driveLock(game.s)||!game.s.inOrbit||!game.s.gear.warp||!game.s.fleet.includes(game.s.shipIndex))return false
  const world=document.getElementById('world')
  const s=game.s,r=s.r,index=s.shipIndex||0,destination=worlds[r].name
  const run=sortie(r,s.seed,false,s.upgrades,shipModels[index].bonus)
  const overlay=node('section','flight')
  overlay.tabIndex=-1
  overlay.setAttribute('role','dialog')
  overlay.setAttribute('aria-modal','true')
  overlay.setAttribute('aria-label','Flight to '+destination)
  const canvas=node('canvas','flight-window')
  const top=node('div','flight-hud'),status=node('div','flight-life')
  const name=node('span','',shipNames[index])
  const cells=node('span','flight-cells')
  const heading=node('div','flight-task')
  const route=node('div','flight-route')
  const mission=node('div','flight-mission')
  const skip=node('button','flight-skip','Skip ›')
  skip.setAttribute('aria-label','Skip flight to '+destination)
  status.append(name,cells);heading.append(route,mission)
  top.append(status,heading,skip)
  const help=node('div','flight-help')
  const touch=node('div','flight-pad')
  const stick=node('div','flight-stick')
  stick.append(node('span',''))
  const fire=node('button','flight-fire','Fire'),dash=node('button','flight-dash','Dash')
  touch.append(stick,fire,dash)
  const modal=node('div','flight-curtain')
  modal.hidden=true
  overlay.append(canvas,top,help,touch,modal)
  const dimmed=[...world.children].filter(el=>el instanceof HTMLElement&&!el.inert)
  dimmed.forEach(el=>el.inert=true)
  world.append(overlay)
  overlay.focus({preventScroll:true})
  const scene=renderer(canvas,index,r,s)
  const keys=new Set()
  let axis=[0,0],finger=null,firing=false,evade=false,request,finished=false
  let last=performance.now(),clock=0,mode='',health=-1,objective=''
  const listeners=new AbortController()
  const listen=(target,type,fn)=>target.addEventListener(type,fn,{capture:true,signal:listeners.signal})
  function clear(){
    keys.clear();firing=evade=false;finger=null;axis=[0,0]
    stick.firstChild.style.transform=''
  }
  function stop(){
    if(finished)return
    finished=true
    listeners.abort()
    cancelAnimationFrame(request)
    dissolve(canvas)
    overlay.remove()
    dimmed.forEach(el=>el.inert=false)
    done()
  }
  function accept(){
    if(!proceed(run))return stop()
    game.sound('warp')
    health=-1;clear()
    update()
    overlay.focus({preventScroll:true})
  }
  function update(){
    if(run.phase!==mode){
      mode=run.phase
      const playing=mode==='flight'||mode==='deck'
      modal.hidden=playing;touch.hidden=help.hidden=skip.hidden=!playing
      clear()
      if(!playing){
        const boarding=mode==='disabled',lost=mode==='defeat'
        const card=node('div','frame flight-result')
        const title=boarding?'Pirates disabled':lost?(run.deck?'Boarding repelled':'Hull breached'):'Treasury secured'
        const image=boarding?corsair(0):lost?vessel(index):actor('chest',1)
        const detail=boarding?'Cross the upper relay, then the lower one. Reach the chest behind the energy gate.':
          lost?'Your courier is safe. Retry this stage or land without the treasure.':
          '+'+run.prize.coin+' crowns  ·  +'+run.prize.darkMatter+' Dark Matter'
        const controls=node('div','actions')
        const go=node('button','action primary',boarding?'Board':lost?'Retry':'Land')
        go.onclick=accept
        controls.append(go)
        if(boarding||lost){
          const land=node('button','action','Land')
          land.onclick=stop
          controls.append(land)
        }
        card.append(image,node('div','flight-route','Red Pennant  ·  '+destination),node('div','flight-title',title),node('p','',detail),controls)
        modal.replaceChildren(card)
        go.focus({preventScroll:true})
      }else{
        route.textContent=run.deck?'Red Pennant  /  Treasury deck':'Warp to '+destination
        name.textContent=run.deck?'Suit':shipNames[index]
        help.replaceChildren(node('span','flight-keys','WASD / arrows  ·  Move     Space  ·  Hold fire     Shift  ·  Dash'),
          node('span','flight-gesture','Drag to move  ·  Hold Fire'))
      }
    }
    const p=run.pilot
    if(health!==p.hp){
      health=p.hp
      cells.replaceChildren(...Array.from({length:p.max},(_,i)=>node('i',i<health?'full':'')))
      cells.setAttribute('aria-label',health+' of '+p.max+' health')
    }
    const count=run.lit.filter(Boolean).length
    const text=run.deck?(count===2?'Reach the treasury chest':(count?'Cross the lower relay':'Cross the upper relay')+'  ·  '+count+'/2'):
      'Disable the pirates  ·  '+run.foes.filter(o=>!o.hp).length+'/3'
    if(text!==objective){objective=text;mission.textContent=text}
    dash.disabled=p.dashCD>0
  }
  function key(e){
    if(e.ctrlKey||e.altKey||e.metaKey)return
    const k=gameKey(e).toLowerCase(),down=e.type==='keydown'
    if(!k)return
    if(k==='tab'){
      if(!down)return
      const choices=[...overlay.querySelectorAll('button')].filter(o=>o.offsetWidth&&!o.disabled)
      const idx=choices.indexOf(document.activeElement)
      choices[(idx+(e.shiftKey?-1:1)+choices.length)%choices.length]?.focus()
      e.preventDefault();return
    }
    e.stopPropagation()
    if(k==='escape'&&down&&!e.repeat){e.preventDefault();stop();return}
    if(!modal.hidden||k==='enter'||k===' '&&document.activeElement===skip){
      if(k==='enter'||k===' '){
        e.preventDefault()
        if(!down||e.repeat)return
        if(document.activeElement?.tagName==='BUTTON')document.activeElement.click()
        else if(!modal.hidden)accept()
      }
      return
    }
    e.preventDefault()
    if(down)keys.add(k)
    else keys.delete(k)
    if(down&&!e.repeat&&k==='shift')evade=true
  }
  function steer(e){
    if(e.pointerId!==finger)return
    const rect=stick.getBoundingClientRect()
    const dx=e.clientX-rect.left-rect.width*.5,dy=e.clientY-rect.top-rect.height*.5
    const rotated=matchMedia('(orientation:portrait) and (pointer:coarse)').matches
    const len=Math.max(Math.hypot(dx,dy),rect.width*.3)
    axis=rotated?[dy/len,-dx/len]:[dx/len,dy/len]
    if(Math.hypot(...axis)<.17)axis=[0,0]
    stick.firstChild.style.transform='translate('+axis[0]*rect.width*.25+'px,'+axis[1]*rect.width*.25+'px)'
  }
  stick.onpointerdown=e=>{
    finger=e.pointerId
    stick.setPointerCapture(finger);steer(e)
  }
  stick.onpointermove=steer
  stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{
    if(e.pointerId!==finger)return
    finger=null;axis=[0,0];stick.firstChild.style.transform=''
  }
  fire.onpointerdown=e=>{fire.setPointerCapture(e.pointerId);firing=true}
  fire.onpointerup=fire.onpointercancel=fire.onlostpointercapture=()=>firing=false
  dash.onpointerdown=()=>evade=true
  skip.onclick=stop
  listen(window,'keydown',key);listen(window,'keyup',key)
  listen(window,'blur',clear)
  listen(document,'visibilitychange',()=>{last=performance.now();clear()})
  listen(window,'resize',scene.resize)
  function draw(now){
    if(finished)return
    const dt=Math.max(0,Math.min(.08,(now-last)/1000))
    last=now
    if(!document.hidden){
      clock+=dt
      const pressed=(a,b)=>Number(keys.has(a)||keys.has(b))
      const x=axis[0]+pressed('d','arrowright')-pressed('a','arrowleft')
      const y=axis[1]+pressed('s','arrowdown')-pressed('w','arrowup')
      advance(run,{x,y,fire:firing||keys.has(' '),dash:evade},dt)
      evade=false
      for(const effect of run.sounds)game.sound(effect)
      run.sounds.length=0
      if(run.phase==='treasure')collect(run,game)
      update()
      scene.draw(run,clock)
    }
    request=requestAnimationFrame(draw)
  }
  update()
  draw(last)
}
