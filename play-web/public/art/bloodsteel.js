import {threatLevel} from '../bloodsteel.js'
import {weaknessOf} from '../adventure.js'
import {bloomEnemies} from '../bloomreach-enemies.js'
import {drawnStyle,equippedWeapon} from '../gear.js'

export function threatLabel(game,e,level){
  const n=threatLevel(e)
  const high=n>=level+8
  const color=high?'#ff877c':e.elite?.color||(n+8<=level?'#a3edd0':'#ffe4a7')
  const name=e.native?.name||bloomEnemies[e.kind]?.name||
    (e.crawler?'Night crawler':e.kind[0].toUpperCase()+e.kind.slice(1))
  const tier=e.native?.veteran?['',' I',' II',' III',' IV'][e.native.veteran]:''
  return {color,text:(high?'! ':'')+'Lv. '+n+' · '+(e.elite?e.elite.name+' ':'')+name+tier,
    weak:drawnStyle(game.s)==='staff'?weaknessOf(game,e):''}
}

export function threatFX(rect,glow,{o,x,y,image},t,q){
  const top=y-image.height
  if(o.elite){
    // A hollow diamond hovers beside the silhouette, clear of attack tells.
    const px=x+Math.floor(image.width*.38),py=top+4+Math.sin(t*4)*1.6
    const tint=o.elite.color
    if(q>1)glow(px,py,10,tint+'95')
    for(let j=-4;j<=4;j++){
      const n=4-Math.abs(j)
      rect(px-n,py+j,n*2+1,1,'#261631')
      if(n)rect(px-n+1,py+j,n*2-1,1,tint)
      if(n>2)rect(px-n+3,py+j,n*2-5,1,'#4c2448')
    }
    rect(px,py-2,1,1,'#fff8cb')
  }
  for(const key of ['venom','bleed']){
    if(!o[key])continue
    const poison=key==='venom'
    for(let i=0;i<4;i++){
      const p=(t*(poison?1.2:1.65)+i*.25)%1
      const u=x+(poison?1:-1)*(6+i*2+Math.sin(5*p+i))
      const v=y-(poison?18*p:18*(1-p))
      rect(u,v,2,poison?2:3,poison?'#80d454':'#ed3247')
      rect(u,v+1,1,1,poison?'#ebff78':'#ffb595')
    }
  }
}

export function relicLight(rect,glow,courier,s,t,q){
  const tool=drawnStyle(s)
  if(!tool)return
  const relic=equippedWeapon(s,tool)
  if(!relic?.heirloom)return
  const x=courier.x,y=courier.y-(courier.riderLift||0)-3
  if(q>1)glow(x,y-5,16,'#56faff47')
  for(let i=0;i<5;i++){
    const a=1.9*t+i*Math.PI*2/5
    const u=x+Math.cos(a)*13,v=y+Math.sin(a)*5
    rect(u,v,i===0?3:1,1,relic.color)
    if(!i)rect(u+1,v-1,1,3,'#fff9cf')
  }
}
