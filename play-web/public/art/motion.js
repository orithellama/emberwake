// The simulation owns positions, timing and damage. Only the render list is
// offset here. Quantized poses keep the sprite cache independent of play time.
import {dodgeTime} from '../orbit.js'
import {selected} from '../disciplines.js'
import {gearInfo,weaponStyle} from '../gear.js'

const frame=p=>Math.min(11,Math.max(0,Math.floor(p*12)))
const round=Math.round

// A strike connects immediately in the simulation. Get the weapon to its
// contact cel during the initial recoil and spend the rest recovering.
export function swingFrame(swing,elapsed){
  const {tool,ttl,special}=swing
  if(special||!['sword','axe','pick'].includes(tool))return frame(elapsed/ttl)
  const contact=swing.hitTime??ttl*.22
  if(elapsed<contact)return Math.max(0,Math.floor(5*elapsed/contact))
  return Math.min(11,5+Math.floor(7*(elapsed-contact)/(ttl-contact)))
}

const bodySlots=['helmet','armor','legs','boots','charm','shield','band','ring']
const family={saber:'sword',dagger:'sword',rifle:'gun',scattergun:'gun',longbow:'bow'}
function activeWeapon(s){
  if(s.slot===1)return 'axe'
  if(s.slot===2)return 'pick'
  const tool=weaponStyle(s)
  if(tool==='bow')return selected(s,tool).id
  if(tool==='staff')return tool
  return s.arts?.[tool]||tool
}

// The profile, HUD and world share a sprite key. Encode only visible pieces
// so spare axes, bank changes and unequipped drops never invalidate a pose.
export function heroPose(s,action='idle',weapon=activeWeapon(s)){
  const worn=s.armory?.equipped||{}
  // A technique controls the projectile and timing. Keep the assigned
  // grip and its colours through both the draw and the attack.
  if(weapon==='staff'&&worn.wand!=null)weapon='wand'
  if(weapon==='crossbow'&&worn.bow!=null)weapon='bow'
  else if((weapon==='bow'||weapon==='longbow')&&worn.crossbow!=null)weapon='crossbow'
  const suit=s.adventure?.outfit==='suit'
  let key=action==='roll'?'roll':action+':'+weapon
  const h=s.hero
  if(h&&(h.dye||h.mask||h.eyes||h.cape))key+='|look,'+[h.dye,h.mask,h.eyes,h.cape].join(',')
  if(s.pack?.tier)key+='|pack,'+s.pack.tier
  const visible=family[weapon]||weapon
  for(const slot of bodySlots){
    const id=worn[slot]
    if(id==null){
      if(suit&&(slot==='helmet'||slot==='armor'||slot==='legs'))key+='|'+slot+',usuit'
      continue
    }
    const g=gearInfo(id)
    const set=g.uniform??(g.guild&&g.bonus.bow?'hide':null)
    key+='|'+slot+','+(set!=null?'u'+set:g.material+','+g.tier+','+g.rune)
  }
  if(visible!=='shield'&&worn[visible]!=null){
    const g=gearInfo(worn[visible])
    const material=g.infernal?13:g.nightfire?12:g.material
    if(g.slot===visible)key+='|weapon,'+(g.uniform!=null?'u'+g.uniform:material+','+g.tier+','+g.rune)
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
    const f=swingFrame(swing,t-swing.start)
    dir=swing.dir
    const {tool,combo,special}=swing
    const name=special?'special':swing.weapon==='dagger'?'thrust':tool==='sword'?['strike','return','thrust'][combo||0]:'strike'
    const push=tool==='gun'?(swing.weapon==='gun'?-2:-4):tool==='bow'?1:name==='thrust'?7:swing.weapon==='saber'?6:4
    const reach=push*(tool==='gun'?[.4,1,1,.68,.43,.28,.15,.04,0,0,0,0]:[-.15,-.34,-.25,.13,.66,1,1,.75,.58,.31,.14,0])[f]
    item.x+=round(reach*swing.dx);item.y+=round(reach*swing.dy)
    // Even from a tool slot a quick spell uses the character's magic grip.
    return play(name,f,tool==='staff'?tool:swing.art?.id||swing.weapon||tool)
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

// A creature's foot cycle belongs to its movement through the world,
// independent of camera motion, a hit recoil or the player's frame rate.
// Do not persist presentation state on a saved or respawning monster.
const tracks=new WeakMap()
function gait(o,t){
  if(o.native?.flies || o.kind==='bat'||o.kind==='wraith'||o.kind==='duskwing'||o.boss||o.profile||
      !Number.isFinite(o.x)||!Number.isFinite(o.y))return
  let track=tracks.get(o)
  if(!track){
    track={x:o.x,y:o.y,time:t,moved:t,step:((o.phase||0)*2)%12}
    tracks.set(o,track)
  }
  const d=Math.hypot(o.x-track.x,o.y-track.y)
  if(d>.001){
    // Discard scene changes, jumps across a seam and movement while hidden.
    if(t>=track.time&&t-track.time<.3&&d<32){
      const period=o.kind==='mossguard'||o.native?.shape==='mammoth'?27:
        o.kind==='slime'?13:o.crawler?20:17
      track.step=(track.step+d*12/period)%12
    }
    track.x=o.x;track.y=o.y;track.moved=t
  }
  track.time=t
  return track
}
export function monsterMotion(game,item,dir){
  const {o}=item,t=game.time
  const stride=gait(o,t)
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
  if((o.crawler||o.kind==='sporecap'||o.kind==='mossguard'||o.native?.pulse)&&o.state==='wait'){
    if(t-o.recovery<.24)return show('rush',frame((t-o.recovery)/.24))
    if(t-o.recovery<.85)return show('land',frame((t-o.recovery-.24)/.61))
  }
  if(o.state==='rush')return show('rush',frame(1-(o.until-t)/o.duration))
  if(t-o.recovery<.32)return show('land',frame((t-o.recovery)/.32))
  const chase=o.alert>t||o.champion||o.boss&&game.p.dungeon
  if(stride){
    if(t-stride.moved>.16)return show('idle',tick(o.crawler?7:5))
    return show(chase?'chase':'patrol',Math.floor(stride.step+1e-6)%12)
  }
  const rate=o.kind==='mossguard'?9:o.kind==='duskwing'?23:o.crawler?11:chase?18:10
  return show(chase?'chase':'patrol',tick(rate))
}

const echoes={
  slime:'#ffa2fc',bat:'#ca99ff',duskwing:'#de76ff',wraith:'#76eeff',
  mossguard:'#8af5ca',reedstalker:'#4fffef',thornling:'#c7f96e',
  demon:'#ff7836',crawler:'#ff6597',sporecap:'#ffa742'
}

// An impact, a fall and a scattering of pieces. A grounded creature breaks
// from the impact outwards, while a spirit unravels from the hem upwards.
export function paintDefeat(g,sprite,o,x,y,p){
  const {width:w,height:h}=sprite
  const boss=o.defeat==='guardian'||o.native?.lair,hero=o.defeat==='hero'
  const ghost=o.native?o.native.shape==='ghost'||o.native.flies:o.defeat==='wraith'||o.defeat==='duskwing'
  const tint=o.profile?.color||o.native?.color||echoes[o.defeat]||'#ffd671'
  const side=o.dir===3?-1:1
  const progress=frame(p)/11
  const drop=Math.min(1,progress*(hero?2:2.7))
  const scatter=Math.max(0,(p-(hero?.48:.28))/(hero?.52:.72))
  const shades=boss?['#ffdf72',tint,'#fffdb1','#de9dff']:[tint,'#fffbe2']
  g.save()
  g.translate(round(x),round(y))
  g.save()
  g.translate(round(-side*drop*(hero?4:6)),round(-Math.sin(drop*Math.PI)*(boss?3:6)))
  g.rotate(-side*(hero?1.34:ghost?.12:boss?.18:.34)*drop*drop)
  if(!scatter)g.drawImage(sprite,-Math.floor(w/2),-h)
  else {
    const size=boss?Math.ceil(Math.max(w,h)/12):4
    for(let j=0;j<h;j+=size)for(let i=0;i<w;i+=size){
      const seed=17*i+31*j+(i*j>>2)
      const delay=hero?0:ghost?.32*(1-j/h):.44*Math.abs(i/w-.5)
      const life=Math.min(1,Math.max(0,(scatter-delay)/(1-delay))*(1+(seed%7)*.09))
      if(life>=1)continue
      const dx=ghost?Math.sin(seed+4*life)*life*9:(i-w*.5)*life*.75+Math.sin(seed)*life*11
      const dy=life*((hero||ghost?-12:48)*life-10-seed%23)
      g.globalAlpha=1-life*life
      const a=Math.min(w-i,size),b=Math.min(h-j,size)
      g.drawImage(sprite,i,j,a,b,round(i-w/2+dx),round(j-h+dy),a,b)
    }
  }
  g.restore()
  if(p<.35){
    const r=round((1-p/.35)*(boss?26:12)),v=-round(h*.47)
    for(let j=-r;j<=r;j+=2){
      const k=round((r-Math.abs(j))*.31),top=v+round(j*.42)*side
      g.fillStyle=tint;g.fillRect(j,top-k-1,2,k*2+3)
      g.fillStyle='#fffee6';g.fillRect(j,top-k,2,k*2+1)
    }
    g.fillRect(-1,v-r,2,2*r)
  }
  if(!hero&&!ghost&&p>.28){
    // A low front of dust meets the ground after the body's recoil.
    const u=(p-.28)/.72,r=(1-(1-u)**3)*(boss?47:18)
    g.globalAlpha=(1-u)*.8
    for(let j=0;j<18;j++){
      const a=j*Math.PI/9,radius=r*(1+.08*(j%3))
      g.fillStyle=j%3?'#fdd79c':tint
      g.fillRect(round(Math.cos(a)*radius)-1,round(Math.sin(a)*radius*.31),3,1)
    }
  }
  g.globalAlpha=Math.min(1,(1-p)*3)
  for(let i=0;i<(boss?36:16);i++){
    const a=i*2.4,r=(1-(1-p)**2)*((boss?28:10)+i*.68)
    const u=round(Math.cos(a)*r),v=round(Math.sin(a)*r*.56-h*.38-p*(ghost?26:13))
    g.fillStyle=shades[i%shades.length]
    g.fillRect(u,v,p<.65?2:1,ghost?3:2)
    if(i%5===0&&p<.76){
      g.fillRect(u-2,v,5,1);g.fillRect(u,v-2,1,5)
      g.fillStyle='#fffcee';g.fillRect(u,v,1,1)
    }
  }
  g.restore()
}
