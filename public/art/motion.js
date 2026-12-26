// The simulation owns positions, timing and damage. Only the render list is
// offset here. Quantized poses keep the sprite cache independent of play time.
import {dodgeTime} from '../orbit.js'

const frame=p=>Math.min(11,Math.max(0,Math.floor(p*12)))
const round=Math.round

export function heroMotion(game,item){
  const {time:t,s,swing,angling}=game
  let dir=s.dir
  const tool=s.slot===1?'axe':s.slot===2?'pick':s.slot===6?'bow':s.style
  const armed=tool==='sword'||tool==='gun'||tool==='bow'
  const play=(name,f,weapon=armed&&s.arts?.[tool]||tool)=>({dir,f,pose:name+':'+weapon})
  if(game.dash>0){
    const gravity=game.gravity||1,p=1-game.dash/dodgeTime(gravity)
    item.y-=round(Math.sin(p*Math.PI)*6/Math.sqrt(gravity))
    return {dir,pose:'roll',f:frame(p)}
  }
  if(swing&&t-swing.start<swing.ttl){
    const p=(t-swing.start)/swing.ttl,f=frame(p)
    dir=swing.dir
    const {tool,combo,special}=swing
    const name=special?'special':tool==='sword'?['strike','return','thrust'][combo||0]:'strike'
    const push=tool==='gun'?-2:tool==='bow'?1:name==='thrust'?6:4
    const reach=push*[-.15,-.34,-.25,.13,.66,1,1,.75,.58,.31,.14,0][f]
    item.x+=round(reach*swing.dx);item.y+=round(reach*swing.dy)
    // Keep the original weapon through the follow-through, even if a slot
    // changes mid-swing. Spell names always use the staff's casting pose.
    return play(name,f,tool==='staff'?tool:swing.weapon||tool)
  }
  if(game.riposteUntil>t+1.68)return play('parry',frame(1-(game.riposteUntil-t-1.68)/.32),'shield')
  if(game.guardUntil>t)return play('brace',frame(1-(game.guardUntil-t)/.9),'shield')
  if(game.flashUntil>t+.16){
    const f=frame(1-(game.flashUntil-t-.16)/.29)
    const kick=[1,3,4,3,2,1,0,-1,-1,0,0,0][f]
    item.x-=round(kick*game.face[0]);item.y-=round(kick*game.face[1])
    return play('hurt',f)
  }
  if(!game.walking&&angling&&game.zone.key===angling.key&&t-angling.start<angling.ttl){
    return play(angling.reel?'reel':'cast',frame((t-angling.start)/angling.ttl),'hands')
  }
  const water=game.ground==='water'
  if(game.walking){
    // Two actual foot contacts per loop, even at low gravity and in shallows.
    const f=frame((game.foot+game.stride/16)/2)
    return play(water?'wade':s.adventure?.stealth?'sneak':game.running?'run':'walk',f)
  }
  const idle=t-Math.max(game.lastStep||0,swing?swing.start+swing.ttl:0,angling?angling.start+angling.ttl:0)
  if(!water&&idle%12>10.6)return play('stretch',frame((idle%12-10.6)/1.4))
  return play(water?'soak':'idle',Math.floor(t*4)%12)
}

export function monsterMotion(game,item,dir){
  const {o}=item,t=game.time
  const tick=rate=>Math.floor(t*rate+(o.phase||0)*2)%12
  const show=(pose,f)=>({pose,f,dir})
  const sign=dir===3?-1:1
  if(o.hit>0){
    const f=frame(1-o.hit/.16)
    item.x-=sign*[1,2,3,3,3,2,2,1,1,0,0,0][f]
    return show('hit',f)
  }
  if(o.warning)return show('windup',frame(1-o.warning.life/o.warning.ttl))
  if(o.stunned>0)return show('stun',tick(11))
  if(o.state==='windup'){
    const f=frame((t-o.windup)/(o.until-o.windup))
    item.x-=sign*round(f/5)
    return show('windup',f)
  }
  if(o.state==='rush')return show('rush',frame(1-(o.until-t)/o.duration))
  if(t-o.recovery<.32)return show('land',frame((t-o.recovery)/.32))
  const chase=o.alert>t||o.champion||o.boss&&game.p.dungeon
  return show(chase?'chase':'patrol',tick(chase?18:10))
}

// An impact, a fall and a scattering of pieces. Each piece follows its own
// arc. The boss sheds heavy armor, while the courier dissolves into sparks.
export function paintDefeat(g,sprite,o,x,y,p){
  const {width:w,height:h}=sprite
  const boss=o.defeat==='guardian',hero=o.defeat==='hero',ghost=o.defeat==='wraith'
  const side=o.dir===3?-1:1
  const progress=frame(p)/11
  const drop=Math.min(1,progress*(hero?2:2.7))
  const scatter=Math.max(0,(p-(hero?.48:.28))/(hero?.52:.72))
  const shades=boss?['#ffdf72','#ff8655','#fffdb1','#de9dff']:ghost?['#5dbeff','#95fff8']:['#ffd671','#fffbe2']
  g.save()
  g.translate(round(x),round(y))
  g.save()
  g.translate(round(-side*drop*(hero?4:6)),round(-Math.sin(drop*Math.PI)*(boss?3:6)))
  g.rotate(-side*(hero?1.34:boss?.25:.63)*drop*drop)
  if(!scatter)g.drawImage(sprite,-Math.floor(w/2),-h)
  else {
    const size=boss?6:4
    for(let j=0;j<h;j+=size)for(let i=0;i<w;i+=size){
      const seed=i*17+j*31
      const life=Math.min(1,scatter*(1+(seed%7)*.09))
      if(life>=1)continue
      const dx=(i-w*.5)*life*.75+Math.sin(seed)*life*11
      const dy=life*((hero||ghost?-12:36)*life-10-seed%23)
      g.globalAlpha=1-life*life
      const a=Math.min(w-i,size),b=Math.min(h-j,size)
      g.drawImage(sprite,i,j,a,b,round(i-w/2+dx),round(j-h+dy),a,b)
    }
  }
  g.restore()
  if(p<.4){
    const r=round((1-p/.4)*(boss?23:13))
    g.fillStyle=shades[0]
    g.fillRect(-r,-round(h/2),2*r,1)
    g.fillRect(0,-round(h/2)-r,1,2*r)
  }
  g.globalAlpha=Math.min(1,(1-p)*3)
  for(let i=0;i<(boss?36:16);i++){
    const a=i*2.4,r=p*((boss?40:11)+i)
    const u=round(Math.cos(a)*r),v=round(Math.sin(a)*r*.56-h*.38-p*13)
    g.fillStyle=shades[i%shades.length]
    g.fillRect(u,v,p<.65?2:1,2)
    if(i%5===0&&p<.76){g.fillRect(u-1,v,4,1);g.fillRect(u,v-1,1,4)}
  }
  g.restore()
}
