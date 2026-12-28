export {stormSky,weatherStrikes} from './storms.js'

// Mist banks are stamped in moving layers. Baking just a few transparent
// patterns keeps all the fine curls off the per-frame pixel path.
const {floor,round,cos,sin,max,min,PI}=Math
const wrap=(n,w)=>n-w*floor(n/w)
const banks=new Map()
const hues={
  frost:['#b4c8df','#ffe8d1'],night:['#525587','#a3b3e0'],
  river:['#779aaa','#b6e6e8'],fens:['#759931','#e3f263'],
  salt:['#d47944','#fff490'],neon:['#692cca','#4cedec'],
  hush:['#80598c','#b6ade3'],dust:['#ab593b','#ffc077'],
  ember:['#512946','#d97854'],spindrift:['#91bbcf','#f1fffb']
}
const haze={electric:'neon',toxic:'fens',solar:'salt',dust:'dust',ember:'ember',sea:'spindrift'}

function bank(palette,variation){
  const key=palette+'/'+variation
  if(banks.has(key))return banks.get(key)
  const c=document.createElement('canvas')
  c.width=218;c.height=55
  const g=c.getContext('2d'),[deep,light]=hues[palette]
  const phase=variation*13
  for(let x=0;x<c.width;x++){
    const s=x/c.width,bell=sin(s*PI)
    const puff=cos(.065*x+phase)*5+sin(.029*x)*4+cos(.15*x+phase)*1.8+sin(.34*x)
    const mid=round(28+sin(phase+.035*x)*4+2*cos(.09*x))
    const size=bell*(10+puff*.83)
    const front=round(mid-size),back=round(mid+size*.8)
    g.globalAlpha=bell*.65
    g.fillStyle=deep
    g.fillRect(x,front,1,back-front)
    g.globalAlpha=bell*.53
    g.fillStyle=light
    g.fillRect(x,front,1,round(size*.68))
    g.globalAlpha=bell*.8
    if(puff>1)g.fillRect(x,front-1,1,1)
    g.globalAlpha=bell*.41
    for(const side of [-1,1]){
      const length=bell*(4*sin(x*.123+side+phase)+3*cos(x*.36))
      if(length>0)g.fillRect(x,round(mid+side*(size+3)),1,round(length*.48))
    }
  }
  g.globalAlpha=1
  banks.set(key,c)
  return c
}

export function mistBanks(g,game,w,h,t,cx,cy,q,night,sky,layer){
  const {frontier,r}=game.s,frost=sky==='snow'
  const palette=haze[layer?.effect]||(frontier===15?'neon':frontier===7?'fens':frontier===10?'salt':
    night>.4?'night':frost?'frost':r===3?'hush':'river')
  const gust=layer?.wind??0,force=layer?.intensity??1
  const hazard=layer?.hazard||layer?.storm
  const surge=layer?.surge??1
  const dense=hazard==='Dust storm'||hazard==='Blizzard'
  const n=q===3?13:q===2?8:4
  const wind=layer?.drift??t*(frost?29:9)
  const base=frost?.68:sky==='mist'?1:hazard==='Gale'&&layer.effect!=='toxic'?0:.64
  const peak=dense?1.44:hazard==='Gale'?.64:base
  const coverage=(layer?.opacity??1)*(.22+.78*force)*(base+(peak-base)*surge)
  const light=game.s.adventure?.light
  const clear=light==='lantern'?101:light==='torch'?83:54
  g.save()
  g.imageSmoothingEnabled=false
  for(let i=0;i<n;i++){
    const depth=.36+((i*29)%11)*.086
    const u=round(wrap(281*i+(wind-cx)*depth,w+300))-150
    const v=round(wrap(187*i+18*sin(t*.33+i)-cy*depth,h+90))-45
    const dist=Math.hypot(u-w/2,v-h*.53)
    // Keep the centre legible when a bank crosses the player.
    const air=max(.14,min(1,(dist-clear)*.012))
    const drift=round(8*sin(t*.47+i))
    const width=round(134+126*depth+drift+48*gust),height=round(30+38*depth-10*gust)
    g.globalAlpha=air*(.16+.17*depth+.046*cos(t*.7+i))*coverage
    g.drawImage(bank(palette,i%3),u-(width>>1),v-(height>>1),width,height)
    if(q>1){
      g.globalAlpha*=.55
      g.drawImage(bank(palette,(i+2)%3),u-55+drift,v-18,116,31)
    }
  }
  g.restore()
}

// Integrate a smooth periodic crosswind, so the snow never jumps backwards
// when a gust dies. Higher flakes overtake smaller, more distant ones.
export function flurry(g,game,w,h,t,cx,cy,grains,count,night,still,layer){
  const wind=layer?.drift??(t*28-29*cos(t*.74)-10*cos(t*1.18))
  const gust=still?0:layer?.wind??max(0,.64*sin(t*.74)+.36*sin(t*1.18))
  const direction=layer?.direction??1,blizzard=layer?.surge??(layer?.storm==='Blizzard'?1:0)
  const opacity=(layer?.opacity??1)*(.57+.43*(layer?.intensity??1))
  const cold=night>.5?'#98b7ef':'#d8f3ff'
  const flame=[]
  for(const o of game.zone.objects)if(o.kind==='fire'&&!o.gone)
    flame.push([o.x-game.s.x+w/2,o.y-game.s.y+h*.53-7])
  for(let i=0;i<count;i++){
    const p=grains[i],a=p.phase+t*(1+p.turn)
    const d=.38+p.depth*.86
    const x=round(wrap(p.x*(w+122)+(wind-cx)*d+(3+6*d)*sin(a),w+122))-61
    const y=round(wrap(p.y*(h+44)-cy*d+t*(11+24*d)+2*cos(a),h+44))-22
    if(x< -14||x>w+14||y<0||y>h+5)continue
    let fade=1
    for(const [u,v] of flame)fade=min(fade,((x-u)**2+(y-v)**2)/460)
    g.globalAlpha=opacity*(.35+.51*p.depth)*fade
    g.fillStyle=p.turn<.47?cold:'#ffffff'
    const size=p.depth>.72?2:1
    g.fillRect(x,y,size,size)
    if(d>1.1-.36*blizzard){
      if(gust>.31){
        const len=round(gust*(8+5*blizzard))
        g.globalAlpha*=.42+.13*blizzard
        g.fillRect(direction>0?x-len:x,y-1,len,1)
        g.fillRect(x-direction*(len+2),y-2,2,1)
      }else if(sin(a)>.7){
        g.globalAlpha*=.6
        g.fillRect(x-1,y,4,1);g.fillRect(x,y-2,1,5)
      }
    }
  }
}
