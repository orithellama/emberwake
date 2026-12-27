// The simulation owns positions, timing and damage. Only the render list is
// offset here. Quantized poses keep the sprite cache independent of play time.
import {dodgeTime} from '../orbit.js'
import {selected} from '../disciplines.js'
import {gearInfo} from '../gear.js'

const frame=p=>Math.min(11,Math.max(0,Math.floor(p*12)))
const round=Math.round

const bodySlots=['helmet','armor','legs','boots','charm','shield','band','ring']
const family={saber:'sword',dagger:'sword',rifle:'gun',scattergun:'gun',longbow:'bow'}
function activeWeapon(s){
  if(s.slot===1)return 'axe'
  if(s.slot===2)return 'pick'
  if(s.slot===6)return selected(s,'bow').id
  if(s.style==='staff')return s.armory?.equipped?.wand!=null?'wand':'staff'
  return s.arts?.[s.style]||s.style||'sword'
}

// The profile, HUD and world share a sprite key. Encode only visible pieces
// so spare axes, bank changes and unequipped drops never invalidate a pose.
export function heroPose(s,action='idle',weapon=activeWeapon(s)){
  const worn=s.armory?.equipped
  let key=action==='roll'?'roll':action+':'+weapon
  if(s.pack?.tier)key+='|pack,'+s.pack.tier
  if(!worn)return key
  const visible=family[weapon]||weapon
  for(const slot of bodySlots){
    const id=worn[slot]
    if(id==null)continue
    const g=gearInfo(id)
    key+='|'+slot+','+g.material+','+g.tier+','+g.rune
  }
  if(visible!=='shield'&&worn[visible]!=null){
    const g=gearInfo(worn[visible])
    if(g.slot===visible)key+='|weapon,'+(g.nightfire?12:g.material)+','+g.tier+','+g.rune
  }
  return key
}

export function heroMotion(game,item){
  const {time:t,s,swing,angling,motion}=game
  let dir=s.dir
  const play=(name,f,weapon)=>({dir,f,pose:heroPose(s,name,weapon)})
  const p=motion?(t-motion.start)/motion.ttl:1
  if(p>=0&&p<1){
    const {dx,dy,id}=motion
    if(dx||dy)dir=Math.abs(dy)>Math.abs(dx)?dy>0?0:2:dx>0?1:3
    item.travel=p
    if(id==='teleport')return play('teleport',frame(p))
    // Preserve the contact point used for shadows, water and depth sorting.
    const height=id==='jump'?18:5
    item.y-=round(4*p*(1-p)*height/Math.sqrt(game.gravity||1))
    return play(id==='jump'?'jump':'roll',frame(p))
  }
  if(game.dash>0){
    const gravity=game.gravity||1,p=1-game.dash/dodgeTime(gravity)
    item.y-=round(Math.sin(p*Math.PI)*6/Math.sqrt(gravity))
    return play('roll',frame(p))
  }
  if(swing&&t-swing.start<swing.ttl){
    const p=(t-swing.start)/swing.ttl,f=frame(p)
    dir=swing.dir
    const {tool,combo,special}=swing
    const name=special?'special':swing.weapon==='dagger'?'thrust':tool==='sword'?['strike','return','thrust'][combo||0]:'strike'
    const push=tool==='gun'?(swing.weapon==='gun'?-2:-4):tool==='bow'?1:name==='thrust'?6:4
    const reach=push*(tool==='gun'?[.4,1,1,.68,.43,.28,.15,.04,0,0,0,0]:[-.15,-.34,-.25,.13,.66,1,1,.75,.58,.31,.14,0])[f]
    item.x+=round(reach*swing.dx);item.y+=round(reach*swing.dy)
    // A quick spell can be cast from a tool slot. Use the equipped focus
    // rather than treating the spell's individual ID as a weapon name.
    const focus=s.armory?.equipped?.wand!=null?'wand':'staff'
    return play(name,f,tool==='staff'?focus:swing.art?.id||swing.weapon||tool)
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
  if((o.crawler||o.kind==='sporecap'||o.kind==='mossguard')&&o.state==='wait'){
    if(t-o.recovery<.24)return show('rush',frame((t-o.recovery)/.24))
    if(t-o.recovery<.85)return show('land',frame((t-o.recovery-.24)/.61))
  }
  if(o.state==='rush')return show('rush',frame(1-(o.until-t)/o.duration))
  if(t-o.recovery<.32)return show('land',frame((t-o.recovery)/.32))
  const chase=o.alert>t||o.champion||o.boss&&game.p.dungeon
  const rate=o.kind==='mossguard'?9:o.kind==='duskwing'?23:o.crawler?11:chase?18:10
  return show(chase?'chase':'patrol',tick(rate))
}

// An impact, a fall and a scattering of pieces. Each piece follows its own
// arc. The boss sheds heavy armor, while the courier dissolves into sparks.
export function paintDefeat(g,sprite,o,x,y,p){
  const {width:w,height:h}=sprite
  const boss=o.defeat==='guardian',hero=o.defeat==='hero',ghost=o.defeat==='wraith'||o.defeat==='duskwing'
  const side=o.dir===3?-1:1
  const progress=frame(p)/11
  const drop=Math.min(1,progress*(hero?2:2.7))
  const scatter=Math.max(0,(p-(hero?.48:.28))/(hero?.52:.72))
  const shades=boss?['#ffdf72','#ff8655','#fffdb1','#de9dff']:ghost?['#5dbeff','#95fff8']:
    o.defeat==='crawler'?['#fee5b0','#e399ff','#ff5246']:['#ffd671','#fffbe2']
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
