import {surfaceStyle} from './surface-style.js'

// Bake repeating stone, timber and enamel motifs once per world. Only the
// color changes here. The terrain material still controls feet and movement.
const patterns=[]
const {abs,floor,round}=Math
function mix(a,b,t){
  const channel=i=>round((a>>>i&255)*(1-t)+(b>>>i&255)*t)
  return (0xff000000|channel(0)<<16|channel(8)<<8|channel(16))>>>0
}

// 0 grout, 1 shadow, 2–3 faces, 4 bevel, 5 inlay. Every pattern wraps
// in 64 pixels, even when world coordinates are negative.
function motif(road,x,y){
  const u=x&15,v=y&15,i=x&7,j=y&7
  const dx=abs(u-8),dy=abs(v-8),d=dx+dy
  switch(road){
    case 'circuit':{
      const a=x&31,b=y&31
      if(a===0||b===0)return 0
      if(a===1||b===1)return 3
      if((a===4&&b<20)||(b===4&&a>16)||a+b===24&&a>=4&&a<=13)return 5
      if(a===14&&b>=9&&b<13||b===10&&a>=12&&a<16)return 4
      if(a>=18&&a<29&&b>=22&&b<28)return (a+b)%3?1:3
      if(a===28||b===28)return 1
      return 2
    }
    case 'rivets':case 'grate':case 'plate': {
      if(!u||!v)return 0
      if(u===1||v===1)return 4
      if(dx===5&&dy===5)return 5
      if(road==='grate'&&dy<=3&&dx<=4)return dx%3===0?1:3
      if(road==='plate'&&dx===dy&&dx<=3)return 1
      return (x^y)&16?2:3
    }
    case 'marble':case 'star':
      if(d===8)return 1
      if(d===7)return 4
      if(road==='star'&&d<=4&&(!dx||!dy||d<3))return 5
      return d<8?3:2
    case 'runes':case 'wicks':
      if(v===15||u===15)return 0
      if(road==='runes'){
        if(d===4&&v<=10||dx===0&&v>8&&v<14)return 4
        if(d<2)return 5
        if(dx===5&&dy===5)return 1
      }else{
        if(d===3)return 4
        if(!dx&&v<5||!dy&&u<5)return 1
      }
      return 2
    case 'deck':case 'pavers':{
      const a=(x+(y&8))&(road==='deck'?31:15)
      if(!a||!j)return 0
      if(j===1)return 4
      if(road==='deck'&&a===2&&j===4)return 5
      return ((floor((x+(y&8))/16)+floor(y/8))%3)?2:3
    }
    case 'glacier':case 'salt':{
      const a=abs(((x+(y&8))&15)-8),b=abs(j-4)
      if(!j||a+b>=11)return 1
      if(j===1||a+b===10)return 4
      if(road==='glacier'&&a===j&&a<4)return 3
      if(road==='salt'&&a===0&&b===0)return 5
      return 2
    }
    case 'rhombus':case 'mirrors': {
      const a=(x+y)&15,b=(x-y)&15
      if(!a||!b)return 1
      if(a===1||b===1)return 4
      if(road==='mirrors'&&(a===6||a===8)&&b>4&&b<12)return 5
      return (a+b<12)?3:2
    }
    case 'weave':case 'cloth':{
      const k=(road==='weave'?(x^y)&8:x&8)?i:j
      if(!k)return 1
      if(k===1)return 4
      return k%2===0?2:3
    }
    case 'scales':case 'shells':{
      const k=(y+floor((dx*dx)/12))&7
      if(k===0)return 1
      if(k===1)return 4
      if(road==='shells'&&dx===4&&k===4)return 5
      return k>5?2:3
    }
    case 'roots':{
      const t=(x+round(2*Math.sin(v*Math.PI/8)))&7
      return t===0?1:t===1?4:t<5?2:3
    }
    default:return 2
  }
}

function bake(style){
  const {road}=style
  const [ink,shade,wall,trim,glass,glow]=[style.ink,style.shade,style.wall,style.trim,style.glass,style.glow].map(hex=>parseInt(hex.slice(1),16))
  const light=road==='glacier'||road==='marble'||road==='star'
  const dark=road==='wicks'||road==='runes'||road==='roots'||road==='shells'
  const wood=road==='deck'||road==='weave'
  const mid=wood?0x985862:wall
  const edge=[0,0,mix(shade,ink,.45),mix(mid,trim,.23),mix(mid,trim,.84),mix(shade,ink,.15),mix(trim,glow,.24)]
  const tile=new Uint32Array(4096),trail=new Uint32Array(4096*3)
  for(let layer=-1;layer<3;layer++){
    const town=layer===-1
    const color=light?glow:dark?shade:trim
    const t=town?.18:.08+layer*.13
    const ramp=road==='circuit'?
      [mix(ink,shade,0),mix(shade,mid,0),mix(mid,shade,.45),mix(mid,trim,.04),mix(trim,glow,.06),mix(glass,shade,town?.22:.45)]:
      [mix(mid,shade,.74),mix(mid,shade,.42),mix(mid,color,t),mix(mid,color,t+.08),
        mix(mid,color,t+.34),mix(town?glass:mid,glow,.66)]
    for(let y=0;y<64;y++)for(let x=0;x<64;x++){
      const index=x+y*64,n=motif(road,x,y)
      // Wear away a few seams at the edges of the country tracks.
      if(town)tile[index]=ramp[n]
      else trail[index+4096*layer]=ramp[layer===0&&n>3?2:n]
    }
  }
  return {edge,tile,trail,stud:mix(trim,glow,.15),spark:mix(glow,glow,0)}
}

export function pathStyle(z){
  const style=surfaceStyle(z)
  if(!style.id)return null
  return patterns[style.id]??=bake(style)
}
