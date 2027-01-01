import {gameKey} from './game-keys.js'
import { actor } from './art/actors.js'
import {syncDelay} from './game-traffic.js'
import { townscape } from './art/townscape.js'
import { scenery } from './art/scenery.js'
import { icon } from './art/icons.js'
import { paintPlayerLabels,playerAt } from './player-labels.js'
import { play } from './sound.js'
import { exchange,requestGoods } from './exchange-goods.js'
import { harvestRange } from './regrowth.js'
import {wildApproach,wildRules} from './wilderness.js'

const labels={coin:'Crowns',wood:'Quay oak',ore:'Tide iron',tonic:'Tonics',shard:'Shards'}
const icons={coin:'coin',wood:'wood',ore:'ore',tonic:'potion',shard:'crystal'}
const sectorColors=[
  ['#76343d','#964444','#572f3f','#ffac49'],
  ['#87c4cc','#b7d8dd','#63a8ba','#e1ffff'],
  ['#1b515c','#266b69','#194253','#89f5cb'],
  ['#302c54','#413864','#24203e','#ce9dff']
]
const areas={village:'Lantern Quay',raid:'Briar Hollow',arena:'Beacon Hill',wilderness:'Wilderness'}
const remaining=ms=>Math.floor(Math.ceil(ms/1000)/60)+':'+String(Math.ceil(ms/1000)%60).padStart(2,'0')
export function sharedPages(){
  return [
    ['servers','Private servers','portal','Choose Play online and sign in, or choose Play now. On the world selection screen, open My servers under Private servers. Choose a room and enter its password. Create server lets you pick a name, password, seed, player limit and combat rules.',
      {Capacity:'2–8 simultaneous players',Ownership:'One server per account',Rankings:'Official World 1 only'},'PvE disables player attacks and duels. Private PvP allows attacks in settlements and at banks, without a skull. Face a nearby player and attack. In Lantern Quay, tap a rival first. Each server keeps its own progress.'],
    ['parties','Parties and reports','pilot','Press P and select a player. Invite them to a party. They can accept in Players for one minute. Open Party chat to reach the group across the world.',
      {Party:'Up to 8',Chat:'Members only'},'Right-click or hold a player to invite them. Choose Heal teammate within 120 px to spend 12 mana for up to 30 HP, or a tonic during a raid. Block separates party members. Choose Report to alert server operators.'],
    ['frontier','Lantern Quay','portal','Open the map with M or press E at a waystone. Choose Teleports → Trade & raids. For self-hosted co-op, choose Friends → Enter Lantern Quay. The town has its own supplies, shops, guilds and activity levels for each pilot and world.',
      {Movement:'Tap ground or use WASD',Gather:'Tap a resource or use E',Healing:'Q or Tonic',
        Regrowth:'Quay oak and Tide iron return in 2 minutes. Tonics take 1 minute. Official worlds share the timer. Friends hosts track each pilot separately.'},'Leave Lantern Quay to return to your personal campaign. Rejoin the same world to resume your town activities.'],
    ['raid','Briar Hollow raids','sword','Choose Raid. Fight beside the other pilots in real time. Toggle Attack and stay within range. A red circle marks a coming blast. Tap outside it before it fills.',
      {Reach:'96 px',Tonic:'40 HP','New wave':'18 seconds after a clear'},'Hit a foe in its last 30 seconds to earn XP. Every ten minutes, three guardian and six minion kills pay bounties. Only guardians pay shards. Highest damage earns one extra. Return to Lantern Quay to heal.'],
    ['expedition','Beyond the Quay','compass','Choose Expedition in Lantern Quay. Defeat every sentry to expose the guardian. Ashfall strikes twice, Rime Shelf freezes a wide area, Sunken Vault drains life and Starless Spire targets every pilot.',
      {Reach:'96 px','Next sector':'12 seconds','Guardian bounty':'22 crowns and 1–2 shards'},'Strike the guardian within 30 seconds of victory to record a clear. Each circuit increases the challenge. Bounty limits are shared with Briar Hollow. Open ? for the server records.'],
    ['eclipse','Eclipse vault','sword','Defeat an Expedition guardian. In Expedition choose Eclipse, or use the ? menu. Invite your crew before entering. Each party gets a separate vault. Solo pilots can enter alone. Break the sentries first. At Glass Gate dodge diagonally, at Mirror Lake avoid healing the guardian, and at Black Sun spread out for the fast cross at half health.',
      {Floors:3,Party:'1–8 pilots',Relic:'1 in 8, guaranteed by clear 10'},'Hit each guardian in its last 30 seconds and be present for each kill. Earn the Sunbreaker title and gold corona on your first clear. Nightglass Edge automatically adds 8 damage against Quay monsters. If everyone leaves, the run ends.'],
    ['board','World board','star','Press P and choose World board. On official worlds, Pin clearing marks the next Starfall guardian in Bloomreach. A defeated guardian stays down until the next quarter hour. Stay near the fight and land a hit in its last 20 seconds for your share.',
      {Guardians:'4 in rotation',Window:'5 minutes',Cup:'Weekly'},'Paid guardian kills count toward the weekly raid cup. Earn 1 point at Briar Hollow, 2 in Expedition or 3 in Eclipse. The winner receives a title and 25 Quay crowns. The board also lists active Wilderness outlaws worth 12 crowns each.'],
    ['visit','House visits','hammer','After building a house, press P and open My house. Choose Open to friends to let online friends walk through your settlement. Visitors can choose your name in Players and select Visit house.',
      {Access:'Friends only',Movement:'Tap to walk'},'Visitors see the buildings in your current home realm. They cannot access stores, change your settlement or harvest crops. Close to visitors or sign out to end visits.'],
    ['overworld','Hunting together','star','Official worlds share trees, ore, forage and roaming monsters on the same planet. One pilot gets the harvest. Find a new tree while the stump regrows. Help defeat a monster to earn your own XP and loot roll.',
      {Regrowth:'Trees and ore take '+harvestRange('tree')+' real minutes. Logs and wild plants take '+harvestRange('log')+'. The timer keeps running while you’re offline.',Monsters:'5 minutes',Starfall:'First 5 minutes of every quarter hour'},'Stay within 300 pixels and deal damage in the last 20 seconds. Story encounters and farms remain personal. During Starfall on the surface get 4 extra XP per tree or ore node and 10 extra XP per ordinary monster.'],
    ['projects','Collaborative building','hammer','Choose Build in the village. Each donation pays for one bundle. All pilots on this host share the same construction sites.',
      {Well:'+20 max HP',Forge:'5 weapon upgrades',Market:'Player shops',Inn:'20 HP restored on each raid kill'},'Walk to a village resource and gather. Every pilot can use finished projects.'],
    ['market','Quay Exchange','coin','Choose Trade in Lantern Quay. On official worlds, select spare wood, ore, potions or forged equipment and choose To exchange. Send another pilot a direct offer for free. Pick To pack to bring purchases home. Equipped items and two health tonics stay with you.',
      {Offers:'4 per owner',Expiry:'24 hours',Price:'1–999 per lot'},'On official worlds open Players → Exchange from the field. Other hosts must build the market first. Public listings cost 2 Quay crowns and completed trades charge the seller 5% rounded down. Auctions last ten minutes. Bids stay reserved until outbid or settled. Listings stay open while you are away.'],
    ['guild','Guilds & alliances','shield','Found a guild or accept an invitation at Lantern Quay. Leaders can invite unaffiliated pilots and propose a pact. Build three hall levels for +2 raid damage each. Earn guild achievements for construction, a joint boss kill and capturing territory. The other leader must accept it.',
      {Members:'Up to 16',Alliances:'No friendly fire'},'Members deposit Quay supplies and trade goods in the guild bank. Only the leader can distribute them. Two different donors unlock +10 max HP. Defeat four expedition guardians together for +2 raid damage. Allied guilds share territory bonuses. When a leader leaves, the next member takes over.'],
    ['arena','Beacon Hill territories','skull','Confirm PvP to enter Beacon Hill. Hold any marked ring with your guild for eight seconds. Rival pilots inside interrupt the capture. Allies share each territory’s perk.',
      {Beacon:'+2 crowns per bounty',Tidewell:'+15 HP per tonic',Redoubt:'+3 raid damage',Defeat:'No inventory loss'},'Beacon Hill is sanctioned PvP. Territory fights grant no skull. Return to the village to leave.'],
    ['wilderness','The Wilderness','skull','Choose Teleports → Wilderness on the map or PvP in Lantern Quay. Confirm with Enter Wilderness. Outside the bank ring, tap a rival or select Target attacker. Press Attack or Space to approach and fire. Even in retaliation, each hit renews your skull for one real hour across sign-outs. Cease fire to stop, To bank to take shelter or Village to leave.',
      {Reach:'96 px',Cooldown:'0.6 seconds',Defeat:'Lose 10% of carried Quay crowns, or 25% with a skull. Banked funds are safe.'},'Guards attack marked pilots at Lantern Quay, in towns and at ports. Take shelter inside a bank or its mint ring. In other towns, dodge the red circle. Guard shots deal 24 plus three times your local level before armor.'],
    ['bank','Bank sanctuaries','coin','Lantern Quay and the Wilderness share one personal vault. Stand inside a mint ring and select Bank to deposit or withdraw whole stacks of supplies.',
      {Protection:'No attacks in or out',Storage:'Per pilot and world'},'Private PvP servers allow combat at banks. The town vault is separate from the bank in your personal campaign. Banked crowns stay safe on defeat.'],
  ].map(([id,name,art,description,stats,source])=>({id:'shared-'+id,name,category:'Guides',art:['icon',art],description,stats,source}))
}

const n=(tag,text='',cls='')=>{
  const e=document.createElement(tag)
  e.textContent=text
  e.className=cls
  return e
}
const button=(text,fn,primary=false)=>{
  const e=n('button',text,'action'+(primary?' primary':''))
  e.type='button'
  e.onclick=fn
  return e
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const goodsName=what=>labels[what]||exchange.name(what)
const amount=(what,qty)=>qty+' '+goodsName(what)
const bill=cost=>Object.entries(cost).map(([k,v])=>amount(k,v)).join(' · ')
const complete=p=>p.count>=p.need
const canAfford=(p,cost)=>Object.entries(cost).every(([k,v])=>p.bag[k]>=v)

function surface(w=500,h=280) {
  const c=n('canvas')
  c.width=w;c.height=h
  return c
}

// All art is local. Cache the static village until a project changes stage.
function scene(canvas,locations) {
  const g=canvas.getContext('2d')
  const skull=icon('skull')
  const sprites=new Map()
  let painted='',base
  function picture(kind,v=0,frame=0,dir=0,pose='') {
    const key=[kind,v,frame,dir,pose].join(':')
    if(!sprites.has(key))sprites.set(key,
      ['tree','ore','shroom','bush','rock','log','flower','market'].includes(kind)?scenery(kind,v,0,frame):
      ['hero','guardian','slime','demon','shrine','bat','wraith','crawler'].includes(kind)?actor(kind,v,frame,dir,pose):townscape(kind,0,v,frame))
    return sprites.get(key)
  }
  function dot(ctx,x,y,color,w=1,h=1) {
    ctx.fillStyle=color
    ctx.fillRect(Math.round(x),Math.round(y),w,h)
  }
  function sprite(ctx,image,x,y) {
    const xx=Math.round(x-image.width/2),yy=Math.round(y-image.height)
    dot(ctx,xx+4,y-4,'#29143655',Math.max(3,image.width-8),6)
    ctx.drawImage(image,xx,yy)
  }
  function backdrop(s) {
    const sector=s.zone==='eclipse'||s.zone==='expedition'?s.raid.number%4:-1
    const key=s.zone+sector+s.projects.map(p=>+complete(p)).join('')
    if(key===painted)return
    painted=key
    base=surface()
    const ctx=base.getContext('2d')
    const village=s.zone==='village',arena=s.zone==='arena'
    const colors=sector>=0?sectorColors[sector]:village?['#db5f6e','#ed7477','#bd485f','#ffd69b']:arena?['#685389','#8872a1','#533f75','#ffbc82']:s.zone==='wilderness'?['#492438','#673041','#391c32','#f38154']:['#336875','#42828a','#255267','#89f4c8']
    dot(ctx,0,0,colors[0],500,280)
    let seed=33974
    const roll=m=>((seed=Math.imul(seed,1664525)+1013904223>>>0)%m)
    for(let i=0;i<5800;i++) {
      const x=roll(500),y=roll(280)
      dot(ctx,x,y,colors[i%2+1],roll(4)+1)
      if(i%18===0)dot(ctx,x,y-2,colors[3],2,2)
    }
    if(village) {
      for(let y=0;y<280;y++) {
        const offset=roll(6)
        dot(ctx,224+offset,y,'#bc5a53',50)
        dot(ctx,229+offset,y,'#ffb273',41)
      }
      for(let x=0;x<500;x++){
        const offset=roll(6)
        dot(ctx,x,104+offset,'#be6c5a',1,34)
        dot(ctx,x,107+offset,'#f8aa70',1,28)
      }
      for(let i=0;i<390;i++)dot(ctx,roll(500),110+roll(24),'#e48764',3)
      for(const p of s.projects) {
        if(complete(p))sprite(ctx,picture(p.kind),p.x,p.y)
        else {
          for(const d of [-22,22])sprite(ctx,picture('fence'),p.x+d,p.y-18)
          sprite(ctx,picture('crates'),p.x-8,p.y-3)
          sprite(ctx,picture('log'),p.x+14,p.y)
        }
      }
      sprite(ctx,picture('wagon'),368,236)
      sprite(ctx,picture('garden'),85,256)
    }else if(s.zone==='wilderness'){
      for(let i=0;i<16;i++){
        let x=roll(500),y=i%2?280:0
        for(let j=0;j<52;j++){
          x+=roll(5)-2;y+=i%2?-1:1
          dot(ctx,x-2,y,'#2e1126',6,2)
          dot(ctx,x,y,j%7?'#d34437':'#ffb246',2,1)
        }
      }
      for(let i=0;i<17;i++)sprite(ctx,picture(i%3?'rock':'tree',3),i*31,24+roll(20))
      for(const x of [18,480])for(const y of [81,220])sprite(ctx,picture('banner'),x,y)
    }else if(sector>=0){
      const plant=['ore','tree','bush','rock'][sector]
      for(let i=0;i<26;i++)sprite(ctx,picture(plant,[1,4,0,3][sector]),roll(500),i%2?32+roll(10):298+roll(14))
      for(let i=0;i<32;i++){
        const a=i*Math.PI/16
        dot(ctx,380+Math.cos(a)*66,135+Math.sin(a)*44,colors[3],4,2)
        if(i%8===0)sprite(ctx,picture('shrine',sector),380+Math.cos(a)*66,140+Math.sin(a)*44)
      }
    }else{
      for(let k=0;k<8;k++)sprite(ctx,picture(k%2?'tree':'rock',k%3),28+64*k,30+roll(10))
      for(const x of [18,480])for(const y of [81,220])sprite(ctx,picture(arena?'banner':'lantern'),x,y)
      if(!arena)sprite(ctx,picture('shrine'),250,58)
    }
    for(let i=0;i<18;i++)sprite(ctx,picture(i%3?'bush':'flower'),roll(500),277+roll(10))
  }
  const signs=[]
  function label(x,y,text,color='#fff4c9',font=13) {
    g.font=font+'px Jersey,monospace'
    g.textAlign='center'
    const half=g.measureText(text).width/2+4
    x=Math.round(Math.max(half,Math.min(500-half,x)))
    y=Math.round(Math.max(10,y))
    signs.push({left:x-half,right:x+half,top:y-font+2,bottom:y+4})
    dot(g,x-half,y-font+2,'#1b1229de',Math.ceil(half*2),font+2)
    g.fillStyle=color
    g.fillText(text,x,y)
  }
  function circle(x,y,r,stroke,fill) {
    g.beginPath()
    g.arc(x,y,r,0,Math.PI*2)
    g.fillStyle=fill;g.fill()
    g.strokeStyle=stroke;g.lineWidth=1.5;g.stroke()
  }
  function life(x,y,p,me=false) {
    dot(g,x-16,y,'#251636',32,5)
    dot(g,x-15,y+1,me?'#6ef5c4':'#ff676b',Math.ceil(30*p.hp/p.max),3)
  }
  return (s,cursor,received,target) => {
    signs.length=0
    backdrop(s)
    const time=performance.now(), frame=Math.floor(time/148)%4, t=s.t+Math.min(280,time-received)
    g.drawImage(base,0,0)
    if(s.zone==='village') {
      for(const p of s.projects)label(p.x,p.y+10,p.name+' '+(complete(p)?'✓':p.count+'/'+p.need),'#ffe587')
      for(const p of s.resources){
        const wait=s.me.ready[p.item]-t
        if(!(wait>0))sprite(g,picture(p.kind),p.x,p.y)
        label(p.x,p.y+12,wait>0?Math.ceil(wait/1000)+'s':labels[p.item],'#b0ffe3')
      }
      for(const guard of s.watch.guards){
        sprite(g,picture('hero',0,0,guard.x<249?1:3,'shield'),guard.x,guard.y)
        label(guard.x,guard.y+12,'Guard',s.me.skullUntil>t?'#ff8b76':'#ffef9f')
      }
      for(const p of s.players)if(p.zone==='village'&&p.guardShot&&t-p.guardShot.at<260){
        const {x,y,from}=p.guardShot
        g.strokeStyle='#ffae52';g.lineWidth=3
        g.beginPath();g.moveTo(from.x,from.y-15);g.lineTo(x,y-13);g.stroke()
        g.strokeStyle='#fffda2';g.lineWidth=1;g.stroke()
      }
    }
    if(s.zone==='wilderness'){
      for(let i=0;i<30;i++)dot(g,(i*151+time/48)%500,280-(i*27+time/32)%280,'#ffa457',1,2)
      const me=s.players.find(p=>p.id===s.id)
      label(250,18,me.safe?'Safe · Bank sanctuary':'Danger · PvP active',me.safe?'#97ffe3':'#ff9480',16)
      label(62,18,'Village to exit','#ffe299',14)
      if(target&&!me.safe){
        g.setLineDash([4,5])
        circle(me.x,me.y,s.wildReach,'#ffd78399','#ffd7830a')
        g.setLineDash([])
      }
    }
    if(s.bank){
      const {x,y,radius}=s.bank
      if(s.zone==='wilderness'&&s.mode!=='pvp'){
        g.setLineDash([7,4])
        circle(x,y,radius+3,'#ff775f','#ff775f12')
        g.setLineDash([])
      }
      if(s.mode==='pvp')circle(x,y,radius,'#ff947e','#ff5b4133')
      else circle(x,y,radius,'#89ffe3','#3adcac40')
      sprite(g,picture('bank'),x,y-24)
      label(x,y-65,s.mode==='pvp'?'Bank · PvP':'Bank · Safe',s.mode==='pvp'?'#ff9697':'#97ffe3',14)
    }
    if(s.me.skullUntil>t){
      label(441,18,'Skull  '+remaining(s.me.skullUntil-t),'#ff9585',16)
      g.drawImage(skull,379,2,18,18)
    }
    if(s.zone==='arena') {
      for(const point of s.territories){
        const {id,x,y,radius,claim}=point
        const color=point.allied?'#9fffe0':point.owner?'#ff9da0':'#ffed94'
        circle(x,y,radius,color,point.allied?'#5dffd344':point.owner?'#ff536644':'#ffb04a44')
        if(claim)circle(x,y,radius*Math.min(1,claim.seconds/8),'#fff6af','#fdd54933')
        sprite(g,picture(id==='spring'?'well':id==='beacon'?'banner':'statue'),x,y+5)
        const title=claim?claim.name+' · '+Math.ceil(8-claim.seconds)+'s':point.owner||'Unclaimed'
        label(x,y-radius-16,point.name,color,15)
        label(x,y-radius,title,color)
      }
    }
    const eclipse=s.zone==='eclipse',deep=eclipse||s.zone==='expedition'
    const foes=deep||s.zone==='raid'?s.raid.foes.filter(o=>o.hp):[]
    for(const o of foes)if(o.warning) {
      const w=o.warning
      for(const point of [w,...(w.extra||[])]){
        const drain=deep&&s.raid.number%4===(eclipse?1:2)&&!o.id
        const charge=1-(w.until-t)/(w.duration||(o.id?720:1250))
        circle(point.x,point.y,w.radius,'#fff1c8',drain?'#80ff8255':'#f6325255')
        circle(point.x,point.y,w.radius*Math.max(0,Math.min(1,charge)),drain?'#b0ff8e':'#ff5555',drain?'#67ff9b66':'#db253566')
      }
    }
    if(deep){
      const boss=s.raid.foes[0],sector=s.raid.number%4
      if(s.expedition.ward)circle(boss.x,boss.y-23,37,'#bdf9ff','#6bdff238')
      for(let k=0;k<33;k++){
        const f=(k*791+time/32)%280
        dot(g,(k*59+Math.sin(k+f/44)*9)%500,sector===1?f:280-f,sectorColors[sector][3],2,sector===0?3:1)
      }
    }
    if(cursor)circle(cursor.x,cursor.y,5,'#fff6ac','#33204266')
    const pilots=s.players.filter(p=>p.zone===s.zone)
    const nameplates=[]
    const visible=new Set(pilots.map(p=>p.id))
    for(const id of locations.keys())if(!visible.has(id))locations.delete(id)
    for(const p of [...foes,...pilots].sort((a,b)=>a.y-b.y)) {
      const me=p.id===s.id, player=typeof p.id==='string'
      let x=p.x,y=p.y,dir=0
      if(player) {
        let q=locations.get(p.id)
        if(!q||distance(p,q)>83)q={x,y,dir:0}
        const dx=x-q.x,dy=y-q.y
        if(Math.hypot(dx,dy)>1)q.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?1:3):(dy>0?0:2)
        const smooth=me&&s.zone==='wilderness'?.65:.32
        q.x+=dx*smooth;q.y+=dy*smooth
        x=q.x;y=q.y;dir=q.dir
        locations.set(p.id,q)
      }
      const art=player?picture('hero',me?0:2,p.walking?frame:0,dir):picture(p.kind,s.raid.number%4,frame)
      if(player&&p.sunbreaker){
        for(let i=0;i<10;i++){
          const phase=time/1400+i*Math.PI/5
          dot(g,x+Math.round(Math.cos(phase)*15),y-13+Math.round(Math.sin(phase)*14),i%2?'#ffb44b':'#fff8bd',2,2)
        }
      }
      if(me)circle(x,y,10,'#ffe774','#fff16740')
      if(player&&p.id===target)circle(x,y,13,'#ff8368','#ff553650')
      if(p.hit&&t-p.hit<160)g.globalAlpha=.5
      sprite(g,art,x,y)
      g.globalAlpha=1
      if(p.slash&&t-p.slash.at<145){
        g.strokeStyle=me?'#fff5ad':'#86f5ff';g.lineWidth=2
        g.beginPath();g.moveTo(x,y-15);g.lineTo(p.slash.x,p.slash.y-13);g.stroke()
      }
      life(x,y-art.height-6,p,me||p.ally)
      if(player)nameplates.push({id:p.id,name:p.sunbreaker?'Sunbreaker · '+p.name:p.name,x,y,head:y-art.height-6,me,friend:p.ally,skull:p.skulled&&skull,
        hostile:(s.zone==='arena'||s.zone==='wilderness')&&!p.ally&&!p.safe})
    }
    if(deep||s.zone==='raid') {
      const boss=s.raid.foes[0]
      const stage=eclipse?'Floor ':deep?'Depth ':'Raid '
      const health=deep&&s.expedition.ward?'Shielded · Defeat '+(foes.length-1)+' sentries':'Guardian '+boss.hp+'/'+boss.max+' · '+foes.length+' alive'
      label(250,16,s.raid.until?(eclipse&&s.raid.number===2?'Returning to Quay in ':'Cleared · Next '+(eclipse?'floor':deep?'sector':'raid')+' in ')+Math.max(0,Math.ceil((s.raid.until-t)/1000))+'s':
        stage+(s.raid.number+1)+' · '+health,'#ffe287',15)
    }
    return paintPlayerLabels(g,nameplates,23,signs)
  }
}

function row(title,description,...controls) {
  const line=n('div','','row'),info=n('div',title,'info')
  info.append(n('div',description,'desc'))
  line.append(info,...controls)
  return line
}
function choice([key,text]){
  const option=new Option(text,key)
  if(key.startsWith('pack:'))option.dataset.preview=key.slice(5)
  return option
}
function picker(label,options) {
  const list=n('select')
  list.setAttribute('aria-label',label)
  for(const entry of options)list.add(choice(entry))
  return list
}
function projectsPanel(host,s,send) {
  host.append(n('h3','Village projects'),n('div','Contribute a bundle. Every pilot shares these buildings.','desc'))
  for(const p of s.projects) {
    const donate=button(complete(p)?'Built':'Donate',()=>send('build',{project:p.kind}),true)
    donate.disabled=complete(p)||!canAfford(s.me,p.cost)
    const line=row(p.name+' · '+p.count+'/'+p.need,p.help+(complete(p)?'':'\n'+bill(p.cost)),donate)
    line.prepend(p.kind==='market'?scenery('market'):townscape(p.kind))
    host.append(line)
  }
  if(complete(s.projects[2])) {
    const temper=button('Temper',()=>send('upgrade'),true)
    temper.disabled=s.me.power>=5||!canAfford(s.me,s.me.upgradeCost)
    host.append(row('Weapon · '+s.me.power+'/5',s.me.power===5?'Maximum rank':'+4 damage · '+bill(s.me.upgradeCost),temper))
  }
}
function quantity(label){
  const el=n('input')
  el.type='number';el.inputMode='numeric';el.min=1;el.max=999;el.value='1';el.required=true;el.setAttribute('aria-label',label)
  return el
}
const inventory=(...bags)=>[...new Set(bags.flatMap(b=>Object.keys(b)))].map(k=>[k,goodsName(k)])
function transferPanel(host,s,send,guild){
  const bank=!!guild, vault=bank?guild.vault:s.pack
  const options=inventory(vault,s.me.bag).filter(([key])=>bank||key.startsWith('pack:'))
  host.append(n('h3',bank?'Guild bank':'Backpack transfers'))
  if(!options.length){
    host.append(n('p','Bring logs, ore, spare potions or unworn forged gear to trade. Two health tonics stay with you.','desc'))
    return
  }
  const form=n('div','','marketForm')
  const item=picker(bank?'Guild supply':'Backpack item',options)
  if(!bank&&s.exchangeDelta)item.value=s.exchangeDelta.item
  const qty=quantity('Transfer quantity'),stock=n('div','','desc')
  const leader=bank&&guild.leader===s.id
  const member=leader&&picker('Grant to',guild.members.map(p=>[p.id,p.name]))
  const move=kind=>send(kind,{item:item.value,qty:+qty.value,...(kind==='guildGrant'?{to:member.value}:{})})
  const deposit=button(bank?'Deposit':'To exchange',()=>move(bank?'guildDeposit':'consign'),true)
  const withdraw=button(bank?'Grant':'To pack',()=>move(bank?'guildGrant':'collect'))
  const sync=()=>{
    const held=s.me.bag[item.value]||0,stored=vault[item.value]||0
    stock.textContent=bank?'Carried '+held+' · Guild '+stored:'Spare in pack '+stored+' · At exchange '+held
    const invalid=!qty.value||!qty.validity.valid
    deposit.disabled=invalid||+qty.value>(bank?held:stored)
    withdraw.disabled=invalid||+qty.value>(bank?stored:held)
  }
  item.onchange=qty.oninput=sync
  sync()
  form.append(n('span','Item'),item,qty)
  const actions=n('div','','actions')
  actions.append(deposit)
  if(leader)actions.append(member)
  if(leader||!bank)actions.append(withdraw)
  host.append(form,stock,actions,n('div',bank?'Only the leader can grant bank stock to a member.':
    'Use To pack to claim purchases. Direct trades can use spares from your pack. Equipped gear and two health tonics stay with you.','desc'))
  if(bank)for(const entry of guild.ledger)
    host.append(row((entry.qty<0?'Granted to ':'From ')+entry.member,amount(entry.item,Math.abs(entry.qty))+' · '+new Date(entry.at).toLocaleString()))
}
export function marketStats(snapshot,item){
  let supply=0,demand=0,ask=Infinity,bid=0
  for(const o of snapshot.orders){
    if(o.buyer)continue
    if(o.item===item){
      supply+=o.qty
      if(!o.auction)ask=Math.min(ask,o.price/o.qty)
    }else if(o.item==='coin'&&o.want===item){
      demand+=o.price
      bid=Math.max(bid,o.qty/o.price)
    }
  }
  const prices=(snapshot.sales||[]).filter(o=>o.item===item).reverse().map(o=>o.price/o.qty)
  return {supply,demand,ask:Number.isFinite(ask)?ask:null,bid:bid||null,prices}
}
function priceChart(host,snapshot,item){
  const {supply,demand,ask,bid,prices}=marketStats(snapshot,item)
  const fmt=x=>x==null?'—':+x.toFixed(2)
  host.append(row(goodsName(item)+' · '+supply+' offered / '+demand+' wanted',
    'Per unit · Bid '+fmt(bid)+' · Ask '+fmt(ask)+' · Last '+fmt(prices.at(-1))))
  if(!prices.length)return
  const chart=surface(480,86),g=chart.getContext('2d')
  chart.className='marketChart'
  chart.setAttribute('role','img')
  const low=Math.min(...prices),high=Math.max(...prices)
  chart.setAttribute('aria-label',goodsName(item)+' · '+prices.length+' trades · '+fmt(low)+' to '+fmt(high)+' crowns each')
  g.fillStyle='#1b1129';g.fillRect(0,0,480,86)
  g.font='14px monospace'
  for(const [y,value] of [[12,high],[43,(high+low)/2],[74,low]]){
    g.fillStyle='#51415f';g.fillRect(52,y,418,1)
    g.fillStyle='#ffda84';g.fillText(String(fmt(value)),5,y+5)
  }
  g.strokeStyle='#76edc3';g.lineWidth=2;g.beginPath()
  for(const [i,value] of prices.entries()){
    const x=prices.length===1?262:54+i*414/(prices.length-1),y=high===low?43:74-(value-low)*62/(high-low)
    g.lineTo(x,y)
    g.fillStyle='#b6ffdf';g.fillRect(x-2,y-2,4,4)
  }
  g.stroke()
  host.append(chart,n('div','Last '+prices.length+' public trades · Oldest to newest','desc'))
}
function funding(s,item,qty,direct){
  const held=s.me.bag[item]||0,spare=direct?s.pack?.[item]||0:0
  const packQty=Math.max(0,qty-held)
  return {available:held+spare,details:packQty>spare?'Need '+amount(item,packQty-spare)+' more':
    packQty?amount(item,packQty)+' from backpack':'',
    command:packQty&&packQty<=spare?{fromPack:true,packQty}:{}}
}
function tradingPanel(host,s,send,buyer,owner) {
  const people=s.players.filter(o=>o.id!==s.id)
  if(s.tradeTarget&&!people.some(p=>p.id===s.tradeTarget.id))people.push(s.tradeTarget)
  const stores=!buyer&&(s.exchange||complete(s.projects[1]))
  const notices=n('div'),filters=n('div','','actions'),claims=n('div')
  host.append(n('h3',buyer?'Trade with '+buyer.name:'Quay Exchange'),n('div',s.me.bag.coin+' Quay crowns available','desc'))
  if(stores){
    const name=n('input')
    name.placeholder='Name your shop';name.maxLength=24;name.value=s.me.shop||''
    name.setAttribute('aria-label','Shop name')
    const form=n('div','','actions')
    form.append(name,button('Name shop',()=>send('shop',{name:name.value})))
    host.append(form)
  }
  if(buyer){
    host.append(notices)
    for(const [key,qty] of Object.entries(s.me.bag))if(key.startsWith('pack:')&&qty){
      const count=Math.min(qty,999)
      claims.append(row(amount(key,qty),'At exchange',button('Claim '+count,()=>send('collect',{item:key,qty:count}))))
    }
    if(claims.childElementCount<=2)host.append(claims)
  }else if(s.pack){
    transferPanel(host,s,send)
    host.append(n('h3','Trade offers'))
  }
  const targets=people.map(o=>[o.id,'Trade with '+o.name+' · '+o.id.slice(0,5)])
  if(stores)targets.unshift(['','Sell for crowns'],['buy','Buy supplies'],['auction','Auction · 10 minutes'])
  if(buyer)host.append(n('div','Free trade · Your offer is held for up to 24 hours. Cancel anytime before acceptance. Returns go to the exchange.','desc'))
  else if(!stores)host.append(n('div','Build the market to open a shop. Direct offers work with any pilot in Lantern Quay.','desc'))
  else host.append(n('div','2 crowns per listing · 5% seller tax rounded down · Direct trades are free. Prices cover the whole lot.','desc'))
  if(buyer&&!people.some(p=>p.id===buyer.id)){
    host.append(n('div','Waiting for '+buyer.name+' to come online.','serverNotice'))
  }else if(targets.length) {
    const who=picker('Buyer',targets),sell=picker('Offer item',[]),ask=picker('Requested item',Object.entries(labels))
    const search=n('input')
    search.type='search'
    search.placeholder='Find requested goods or forged gear'
    search.setAttribute('aria-label',search.placeholder)
    if(buyer){
      who.value=buyer.id
      who.disabled=true
      who.hidden=true
    }else if(s.exchange&&s.projects&&!complete(s.projects[1])&&people.length)who.value=people[0].id
    const qty=quantity('Offer quantity'),price=quantity('Requested quantity')
    const preview=n('div','','tradePreview desc')
    const personal=()=>!stores||who.selectedIndex>=3
    const post=button('Post offer',()=>{
      const direct=personal(),fund=funding(s,sell.value,+qty.value,direct)
      send(!direct&&who.value==='auction'?'auction':'list',
        {item:sell.value,qty:+qty.value,want:ask.value,price:+price.value,buyer:direct?who.value:null,...fund.command})
    },true)
    const all=button('Max',()=>{qty.value=qty.max;validate()})
    const validate=()=>{
      const key=sell.value,count=+qty.value,direct=personal(),fund=funding(s,key,count,direct)
      const fee=!direct&&key==='coin'?2:0
      qty.max=Math.max(0,Math.min(999,fund.available-fee))
      all.disabled=!+qty.max
      const problem=!key?'Gather supplies to make an offer.':!ask.value?'Choose a requested item.':
        key===ask.value?'Choose two different items.':!direct&&s.me.bag.coin<2?'Listing fee · 2 crowns':
        count>fund.available?fund.details:!qty.validity.valid||!price.validity.valid?'Enter whole quantities within your available stock.':''
      post.disabled=!!problem
      preview.textContent=problem||(direct?'Give '+amount(key,count)+' · Get '+amount(ask.value,+price.value)+
        (fund.details?'\n'+fund.details:''):'')
    }
    const stock=()=>{
      const direct=personal(),previous=sell.value||(s.exchangeDelta?.qty<0?s.exchangeDelta.item:'wood')
      const goods=inventory(labels,s.me.bag,direct?s.pack||{}:{}).map(([key,name])=>{
        const {available}=funding(s,key,0,direct)
        return [key,name+' ×'+available,available]
      }).filter(([,,n])=>!direct||n)
      sell.replaceChildren(...goods.map(choice))
      if(goods.some(([key])=>key===previous))sell.value=previous
      if(!goods.length)sell.add(new Option('No spare goods',''))
    }
    const second=n('span','For')
    const direct=()=>{
      const shop=stores&&who.selectedIndex<3,buy=shop&&who.value==='buy',timed=shop&&who.value==='auction'
      ask.disabled=shop&&!buy
      sell.disabled=buy
      sell.options[0].disabled=shop&&!buy
      search.hidden=!s.pack||ask.disabled
      const query=search.hidden?'':search.value.trim().toLowerCase()
      const choices=Object.entries(labels).filter(([key,text])=>(!buy||key!=='coin')&&text.toLowerCase().includes(query))
      if(!search.hidden)choices.push(...requestGoods(query))
      const previous=ask.value
      ask.replaceChildren(...choices.map(choice))
      if(choices.some(([key])=>key===previous))ask.value=previous
      if(!shop&&ask.value===sell.value&&choices.length>1)ask.value=choices.find(([key])=>key!==sell.value)[0]
      if(!choices.length)ask.add(new Option('No matches',''))
      if(buy)sell.value='coin'
      else if(shop){ask.value='coin';if(sell.value==='coin')sell.value='wood'}
      post.textContent=timed?'Start auction':buy?'Place buy order':'Post offer'
      second.textContent=timed?'Min.':'For'
      validate()
    }
    who.onchange=()=>{stock();direct()}
    qty.oninput=price.oninput=ask.onchange=sell.onchange=validate
    search.oninput=direct
    stock();direct()
    const bid=n('div','','marketForm')
    const controls=n('div','','actions')
    controls.append(all,post)
    bid.append(n('span','Give'),sell,qty,second,ask,price)
    host.append(who,search,bid,preview,controls)
  }
  if(!buyer)host.append(n('p','Orders reserve your offer for 24 hours. Auction bids are binding. Outbid players get their crowns back immediately.','desc'))
  else if(claims.childElementCount>2)host.append(claims)
  const item=picker('Market item',[['','All goods']]),shop=picker('Player shop',[['','All shops']])
  let selected=owner?.id||'',latest
  if(stores){filters.append(shop,item);host.append(filters)}
  if(!buyer)host.append(notices)
  const render=snap=>{
    latest=snap
    notices.replaceChildren()
    const products=new Set((snap.sales||[]).map(o=>o.item)),shops=new Map()
    if(owner)shops.set(owner.id,owner.name)
    for(const o of snap.orders)if(!o.buyer){
      products.add(o.item==='coin'?o.want:o.item)
      shops.set(o.owner,(o.shop?o.shop+' · ':'')+o.name)
    }
    const current=item.value
    item.replaceChildren(choice(['','All goods']),...[...products].map(id=>choice([id,goodsName(id)])))
    if(products.has(current))item.value=current
    shop.replaceChildren(choice(['','All shops']),...[...shops].map(choice))
    if(shops.has(selected))shop.value=selected
    const product=item.value||products.values().next().value
    if(stores&&product)priceChart(notices,snap,product)
    let shown=0
    for(const o of snap.orders) {
      if(buyer&&(!o.buyer||o.owner!==buyer.id&&o.buyer!==buyer.id))continue
      if(shop.value&&o.owner!==shop.value||item.value&&o.item!==item.value&&o.want!==item.value)continue
      shown++
      const mine=o.owner===snap.id
      const info=mine?(o.buyer?'Offered to '+o.recipient:'Your shop'):o.name+(o.buyer?' · Personal offer':' · '+(o.shop||'Shop'))
      const options=[]
      if(o.auction){
        const time=remaining(Math.max(0,o.until-snap.t))
        if(!mine&&!o.leading){
          const minimum=o.price+(o.hasBid?1:0)
          const value=n('input')
          value.type='number';value.min=minimum;value.max=999;value.value=minimum
          value.setAttribute('aria-label','Bid in crowns')
          const bid=button('Bid',()=>send('bid',{order:o.id,amount:+value.value}),true)
          bid.disabled=minimum>999||snap.me.bag.coin<minimum
          options.push(value,bid)
        }else if(mine&&!o.hasBid)options.push(button('Cancel',()=>send('cancel',{order:o.id})))
        notices.append(row((o.leading?'Winning · ':mine?'Your auction · ':o.name+' · ')+time+' left',
          amount(o.item,o.qty)+' · '+(o.hasBid?'High bid ':'Starts at ')+amount('coin',o.price),...options))
        continue
      }
      let terms=amount(o.item,o.qty)+' for '+amount(o.want,o.price)
      if(!mine) {
        const fund=funding(snap,o.want,o.price,!!o.buyer)
        const accept=button(o.buyer?'Accept':o.item==='coin'?'Sell':'Buy',()=>send('take',{order:o.id,...fund.command}),true)
        accept.disabled=fund.available<o.price
        if(o.buyer)terms='Get '+amount(o.item,o.qty)+' · Give '+amount(o.want,o.price)+(fund.details?'\n'+fund.details:'')
        options.push(accept)
      }
      if(mine||o.buyer)options.push(button(mine?'Cancel':'Decline',()=>send('cancel',{order:o.id})))
      notices.append(row(info,terms,...options))
    }
    if(!shown)notices.append(n('div','No open offers.','desc'))
    if(stores){
      notices.append(n('h3','Price history'))
      if(!snap.sales?.length)notices.append(n('p','Completed public trades appear here.','desc'))
      for(const sale of (snap.sales||[]).filter(o=>!item.value||o.item===item.value).slice(0,12)){
        const unit=+(sale.price/sale.qty).toFixed(2)
        notices.append(row(amount(sale.item,sale.qty)+' · '+amount('coin',sale.price),
          unit+' per unit · '+new Date(sale.at).toLocaleString()))
      }
    }
  }
  item.onchange=()=>render(latest)
  shop.onchange=()=>{selected=shop.value;render(latest)}
  return render
}

// Compare prices and consign backpack goods from the main world. Only
// ledger commands go over the wire. No traveller enters the Quay scene.
export function openExchange(root,rpc,owner,back,buyer){
  sharedStyles()
  const host=n('div','','frontBody'),note=n('div','Opening the order book…','serverNotice')
  let busy=false,sequence,update,stamp,orderStamp,timer,queued,previousOrders
  note.setAttribute('role','status')
  const refresh=async(kind,extra)=>{
    if(!host.isConnected)return
    if(busy){
      // A click during a background read must be delivered exactly once.
      if(kind&&!host.inert){queued=[kind,extra];host.inert=true}
      return
    }
    clearTimeout(timer)
    busy=true
    if(kind)host.inert=true
    try{
      const command=kind?{kind,...extra,sequence:sequence+1}:undefined
      const s=await rpc({op:'exchange',command,tradeTarget:buyer?.id})
      if(!host.isConnected)return
      if(!update||kind)note.textContent=s.notice||(buyer?'Private offers · Updates automatically':'Listings and purchases are shared across this world.')
      else if(buyer&&previousOrders?.some(o=>!s.orders.some(active=>active.id===o.id)))
        note.textContent='Offer closed · Check your exchange balance for proceeds or returns.'
      previousOrders=s.orders
      const peer=buyer?s.players.find(p=>p.id===buyer.id):s.players
      const key=JSON.stringify([s.pack,s.me.bag,s.me.shop,peer])
      if(key!==stamp){
        stamp=key
        orderStamp=null
        host.replaceChildren()
        update=tradingPanel(host,s,refresh,buyer,owner)
      }
      sequence=s.me.sequence
      const orders=JSON.stringify(s.orders)
      if(!buyer||orderStamp!==orders){orderStamp=orders;update(s)}
    }catch(error){note.textContent=error.message}
    finally{
      busy=false
      host.inert=false
      if(queued){
        const args=queued
        queued=null
        void refresh(...args)
      }else if(buyer&&host.isConnected)timer=setTimeout(()=>refresh(),1400)
    }
  }
  const tools=n('div','','actions')
  tools.append(button('‹ Players',back))
  if(!buyer)tools.append(button('Refresh offers',()=>refresh()))
  root.append(tools,note,host)
  void refresh()
}

export function visitHouse(root,rpc,owner,mine,back){
  sharedStyles()
  const note=n('div','Finding the house…','desc'),title=n('h3'),tools=n('div','','actions')
  const board=surface(560,440),g=board.getContext('2d')
  board.className='houseVisit';board.setAttribute('aria-label','House grounds · Tap to walk')
  board.hidden=true;g.imageSmoothingEnabled=false
  const door=button('Open to friends',async()=>{
    door.disabled=true
    try{
      const state=await rpc({op:'doors',open:!open})
      open=state.open
    }catch(error){note.textContent=error.message}
    finally{door.disabled=false}
  })
  tools.append(button('‹ Players',back))
  if(mine)tools.append(door)
  door.hidden=true
  root.append(tools,title,note,board)
  let open=false,goal={},step=0
  board.onclick=e=>{
    const rect=board.getBoundingClientRect()
    goal=matchMedia('(orientation:portrait) and (pointer:coarse)').matches?
      {x:(e.clientY-rect.top)*560/rect.height-280,y:220-(e.clientX-rect.left)*440/rect.width}:
      {x:(e.clientX-rect.left)*560/rect.width-280,y:(e.clientY-rect.top)*440/rect.height-220}
  }
  const refresh=async()=>{
    if(!root.isConnected||root.closest('[hidden]'))return
    try{
      const scene=await rpc({op:'visit',target:owner.id,...goal})
      if(!root.isConnected)return
      const {town,guests}=scene
      open=scene.open
      door.hidden=!mine
      door.textContent=open?'Close to visitors':'Open to friends'
      title.textContent=town.name+' · '+guests.length+' visiting'
      note.textContent='Tap the grounds to walk. '+(open?'Friends can visit while the owner is online.':'Your house is private.')
      board.hidden=false
      g.fillStyle=['#547648','#82463d','#577a92','#4a496b'][town.r]
      g.fillRect(0,0,560,440)
      for(let i=0;i<1200;i++){
        g.fillStyle=i%2?'#fae3a722':'#17142826'
        g.fillRect(i*179%560,i*197%440,3,2)
      }
      const house=town.plots.find(o=>o.kind==='house')
      g.strokeStyle='#b67d50';g.lineWidth=18
      for(const p of town.plots){
        g.beginPath();g.moveTo(p.x+280,p.y+245)
        g.lineTo(house.x+280,p.y+245);g.lineTo(house.x+280,house.y+245);g.stroke()
      }
      step++
      for(const p of [...town.plots,...guests].sort((a,b)=>a.y-b.y)){
        const image=p.kind?['market','house'].includes(p.kind)?scenery(p.kind,town.r%3,town.r):townscape(p.kind,town.r):
          actor('hero',p.me?0:2,step%4,0)
        g.drawImage(image,p.x+280-Math.floor(image.width/2),p.y+220-image.height)
        if(!p.kind){
          g.textAlign='center';g.font='bold 14px monospace'
          g.lineWidth=3;g.strokeStyle='#231831';g.fillStyle=p.me?'#b7ffec':'#ffe5a3'
          g.strokeText(p.name,p.x+280,p.y+217-image.height)
          g.fillText(p.name,p.x+280,p.y+217-image.height)
        }
      }
      setTimeout(refresh,300)
    }catch(error){note.textContent=error.message;board.hidden=door.hidden=true}
  }
  void refresh()
}

const banners=['Orchard','Ember','Tide','Moon','Rose','Sun']
function hallPortrait(group){
  const board=surface(432,111),g=board.getContext('2d')
  board.className='marketChart'
  g.imageSmoothingEnabled=false
  g.fillStyle='#302037';g.fillRect(0,0,432,111)
  for(let i=0;i<6;i++)for(let j=0;j<27;j++){
    g.fillStyle=i<4?'#564057':'#764d48';g.fillRect(j*18-(i%2)*9,i*18,17,17)
  }
  for(const x of [40,216,392]){
    g.fillStyle=['#47ad78','#c75337','#2f9aaf','#7556c1','#c0487f','#d69d2e'][group.banner]
    g.fillRect(x-16,4,32,51)
    g.fillStyle='#ffde8b';g.fillRect(x-20,3,40,3)
    const crest=icon(['shield','fire','crystal','moon','flower','sun'][group.banner])
    g.drawImage(crest,x-12,16,24,24)
  }
  for(const [i,p] of group.members.entries()){
    const image=actor('hero',p.id===group.leader?0:2,0,0)
    g.drawImage(image,Math.floor(216+(i-(group.members.length-1)/2)*25-image.width/2),101-image.height)
  }
  board.setAttribute('aria-label',group.name+' · '+banners[group.banner]+' hall banners')
  return board
}
function guildPanel(host,s,send) {
  const current=s.guilds.find(o=>o.id===s.me.guild),leader=current?.leader===s.id
  host.append(n('h3',current?.name||'Guilds & alliances'))
  if(!current) {
    const name=n('input')
    name.placeholder='Guild name'
    name.setAttribute('aria-label','Guild name')
    name.maxLength=20
    const form=n('div','','actions')
    form.append(name,button('Found guild',()=>send('found',{name:name.value}),true))
    host.append(form)
  } else {
    host.append(n('div',current.members.map(o=>o.name+(o.id===current.leader?' ★':'')).join(' · '),'desc'))
    const build=button(current.hall?'Upgrade hall':'Build hall',()=>send('hall'),true)
    build.disabled=!current.cost||!canAfford(s.me,current.cost)
    host.append(row('Guild hall · '+current.hall+'/3 · +'+2*current.hall+' raid damage',
      current.cost?bill(current.cost):'Fully upgraded',...(current.cost?[build]:[])))
    if(current.hall){
      host.append(hallPortrait(current))
      if(leader){
        const banner=picker('Hall banner',banners.map((name,i)=>[String(i),name]))
        banner.value=String(current.banner)
        host.append(row('Hall banners','Visible to all guild members',banner,button('Hang banner',()=>send('banner',{banner:+banner.value}))))
      }
    }
    host.append(n('h3','Guild achievements'))
    for(const [done,title,hint] of [[current.hall,'Under one roof','Build a guild hall.'],
      [current.raids,'Shoulder to shoulder','Two members hit the same boss before the kill. Clears · '+current.raids],
      [current.captured,'Raise the flag','Hold and capture a territory.'],
      [current.donors>=2,'Helping hands','Contribute to the guild bank · '+current.donors+'/2 donors · +10 max HP'],
      [current.expeditions>=4,'Into the depths','Defeat expedition guardians together · '+current.expeditions+'/4 · +2 raid damage']])
      host.append(row((done?'✓ ':'◇ ')+title,hint))
    if(leader)for(const o of s.players.filter(p=>!p.guild))
      host.append(row(o.name,'Free pilot',button('Invite',()=>send('invite',{to:o.id}))))
    if(current.vault)transferPanel(host,s,send,current)
    const leave=button('Leave guild',()=>{
      leave.textContent='Confirm leave'
      leave.onclick=()=>send('leaveGuild')
    })
    host.append(leave)
  }
  host.append(n('p','Allies share beacon rewards and cannot attack each other. Only guild leaders may invite pilots or negotiate a pact.'))
  for(const g of s.guilds.filter(o=>o!==current)) {
    const buttons=[]
    if(g.invited&&!current)buttons.push(button('Join guild',()=>send('joinGuild',{group:g.id}),true))
    if(leader) {
      const allied=g.allies.includes(current.id)
      buttons.push(allied||g.seeking?button(allied?'End pact':'Withdraw',()=>send('break',{group:g.id})):
        button(g.incoming?'Accept pact':'Offer pact',()=>send('pact',{group:g.id}),true))
    }
    host.append(row(g.name,g.members.map(o=>o.name).join(' · '),...buttons))
  }
}

function sharedStyles(){
  if(!document.getElementById('shared-styles')) {
    const css=n('link')
    css.id='shared-styles';css.rel='stylesheet';css.href='./shared.css'
    document.head.append(css)
  }
}
export function enterFrontier(root,rpc,back,{social,buyer,wilderness=false,initial,backLabel}={}) {
  sharedStyles()
  root.replaceChildren()
  root.classList.add('frontier')
  const locations=new Map()
  let playerLabels
  const board=surface(), paint=scene(board,locations), toolbar=n('div','','frontBar'), panel=n('div','','frontSheet')
  board.setAttribute('aria-label','Lantern Quay. Tap the ground to move, or use WASD.')
  const stage=n('div','','frontStage'), footer=n('div','','frontBar'), info=n('div','','frontStats')
  const bag=n('div','','frontBag'), hp=n('strong'), title=n('span'), status=n('div','Entering Lantern Quay…','frontNotice')
  status.setAttribute('role','status')
  const abort=new AbortController(), options={signal:abort.signal}
  const keys=new Set()
  let s,received,stopped=false,pending,frame,timer,failed=0,aim=null,auto=false,stop=false,sweep=null,targetId=null
  let inFlight=false,urgent=false,started=0
  function expedite(){
    if(stopped||failed||document.hidden)return
    urgent=true
    if(inFlight)return
    clearTimeout(timer)
    timer=setTimeout(poll,Math.max(4,started+100-performance.now()))
  }
  let view='',renderKey='',tickShop,serial=0,noticeUntil=0,shopData=''
  const returnBtn=button(backLabel??(social?'‹ Teleports':'‹ Friends'),leave)
  const village=button('Village',()=>go('village'))
  const raid=button('Raid',()=>go('raid'))
  const trip=button('Expedition',()=>go('expedition'))
  const eclipse=button('Eclipse',()=>sheet('eclipse'))
  const pvp=button('PvP',()=>sheet('arena'))
  const help=button('?',()=>sheet('help'))
  help.title='Lantern Quay help'
  const action=button('Gather',interact,true)
  const shelter=button('To bank',()=>{
    if(s?.zone!=='wilderness')return
    sheet('');keys.clear();auto=false;targetId=null;sweep=null;aim=s.bank
    expedite()
  })
  const retaliate=button('Target attacker',()=>{
    const p=s?.players.find(o=>o.attacker&&rival(o))
    if(p){sheet('');selectTarget(p)}
  })
  shelter.hidden=retaliate.hidden=true
  const heal=button('Tonic',()=>order('tonic'))
  const build=button('Build',()=>sheet('build'))
  let contact,tradeWith=buyer
  const offers=button('Trade',()=>{tradeWith=null;sheet('trade')})
  const openSocial=pilot=>{contact=pilot;sheet('social')}
  const chat=button('Chat',()=>openSocial())
  const guild=button('Guild',()=>sheet('guild'))
  const done=button('×',()=>sheet(''))
  done.setAttribute('aria-label','Close activity menu')
  info.append(hp,title)
  toolbar.append(returnBtn,village,raid,trip,pvp,help)
  stage.append(board,panel)
  footer.append(action,retaliate,shelter,heal,eclipse,build,offers,guild)
  if(social)footer.append(chat)
  // Leave is always available, even while waiting for the first world snapshot.
  const controls=[...toolbar.children,...footer.children].filter(b=>b!==returnBtn)
  for(const b of controls)b.disabled=true
  root.append(toolbar,info,bag,stage,status,footer)
  panel.hidden=true
  function leave() {dispose();back()}
  function dispose() {
    if(stopped)return
    stopped=true
    clearTimeout(timer)
    abort.abort()
    cancelAnimationFrame(frame)
    rpc({op:'frontier',exit:true}).catch(()=>{})
  }
  function message(text,seconds=3) {
    status.textContent=text
    noticeUntil=performance.now()+seconds*1000
  }
  function order(kind,extra={}) {
    if(!s||pending||stopped)return
    pending={kind,...extra,sequence:s.me.sequence+1}
    expedite()
  }
  function go(zone) {
    if(!s||pending)return
    sheet('')
    keys.clear();aim=null;sweep=null;auto=false;stop=true
    order('travel',{zone,optIn:zone==='arena'||zone==='wilderness'})
  }
  function updatePanel() {
    panel.hidden=!view
    if(!view||!s)return
    if(view==='social'&&renderKey)return
    const peers=view==='trade'&&tradeWith?s.tradeTarget||s.players.find(p=>p.id===tradeWith.id)?.id:s.players.map(o=>[o.id,o.name,o.guild])
    const stamp=JSON.stringify([view,peers,view==='help'?s.expedition.leaders:null,view==='guild'?[s.guilds,s.me.bag]:null,view==='build'?[s.projects,s.me.bag,s.me.power]:null,
      view==='trade'?[s.pack,s.me.bag,s.me.shop,s.projects[1].count]:null,
      view==='arena'?s.territories.map(p=>[p.owner,p.allied]):null,view==='bank'?[s.me.bag,s.me.vault]:null,
      view==='target'?s.players.map(p=>[p.zone,p.ally,p.safe,p.skulled,p.wanted,p.attacker]):null])
    if(stamp!==renderKey) {
      renderKey=stamp
      tickShop=null
      shopData=''
      const host=n('div','','frontBody')
      const at=panel.scrollTop
      panel.replaceChildren(done,host)
      if(view==='build') projectsPanel(host,s,order)
      if(view==='guild') guildPanel(host,s,order)
      if(view==='social')social.mount(host,{pilot:contact,chat:!contact,aid:p=>{
        sheet('');order('aid',{to:p.id})
        return 'Offering a tonic…'
      },trade:p=>{
        tradeWith=p
        if(s.zone!=='village'){buyer=p;go('village')}
        else sheet('trade')
      }})
      if(view==='trade'){
        // The first reply after opening Trade includes the campaign stock.
        // Do not replace a form under a player while they set their price.
        if(s.exchange&&!s.pack)host.append(n('div','Checking backpack…','desc'))
        else tickShop=tradingPanel(host,s,order,tradeWith)
      }
      if(view==='bank'){
        host.append(n('h3','Lantern Quay bank'),n('p',s.mode==='pvp'?'You can be attacked while banking. Move whole stacks to or from the vault.':'Safe inside the mint ring. Move a whole stack between your pack and the vault shared by both branches.'))
        for(const [item,label] of Object.entries(labels)){
          const carried=s.me.bag[item],stored=s.me.vault?.[item]||0
          const deposit=button('Deposit',()=>order('deposit',{item}))
          const withdraw=button('Withdraw',()=>order('withdraw',{item}))
          deposit.disabled=!carried
          withdraw.disabled=!stored
          host.append(row(label,carried+' carried · '+stored+' stored',deposit,withdraw))
        }
      }
      if(view==='target'){
        const rivals=s.players.filter(rival)
        host.append(n('h3','Choose a target'),n('p',rivals.length?(s.mode==='pvp'?'Select a pilot, then press Attack.':'Attack approaches and fires. Even retaliation marks you for one hour.'):'No rivals available. Choose Village to leave.'))
        for(const p of rivals)host.append(row(p.name,(p.attacker?'Attacked you · ':'')+(p.wanted?'Wanted · 12 crowns':p.skulled?'Skulled':'Unmarked'),button('Target',()=>{sheet('');selectTarget(p)})))
      }
      if(view==='eclipse'||view==='help'){
        const entry=sharedPages().find(o=>o.name==='Eclipse vault')
        host.append(n('h3','Eclipse · '+(s.me.eclipseClears||0)+' clears'),
          n('div',s.me.eclipseBlade?'Nightglass Edge equipped · +8 raid damage':s.me.expeditions?'Nightglass Edge · 1 in 8 · Guaranteed by clear 10':'Clear an Expedition guardian to enter.','desc'))
        if(s.zone!=='eclipse'&&s.me.expeditions)host.append(button('Enter Eclipse',()=>go('eclipse'),true))
        if(view==='eclipse')host.append(n('p',entry.description+' '+entry.source))
      }
      if(view==='help') {
        const damage=['arena','wilderness'].includes(s.zone)?Math.ceil(s.me.attack*.75):s.me.attack
        host.append(n('h3','Lantern Quay · Lv. '+(s.me.courierLevel||s.me.level)+' · '+damage+' damage'),
          n('div',s.me.exp+' XP · '+s.me.wins+' PvP wins · '+s.me.defeats+' defeats','desc'))
        const payouts=s.me.payouts
        if(payouts && payouts.until>s.t)host.append(n('div',payouts.boss+' guardian and '+payouts.minion+' minion bounties left · refresh in '+Math.ceil((payouts.until-s.t)/60000)+' min','desc'))
        host.append(n('h3','Expedition records'),n('div','My clears · '+(s.me.expeditions||0)+' · Deepest sector '+(s.me.deepest||0),'desc'))
        for(const [i,p] of s.expedition.leaders.entries())host.append(row((i+1)+'. '+p.name,p.clears+' clears · Depth '+p.best))
        for(const entry of sharedPages())host.append(n('h3',entry.name),n('p',entry.description+' '+entry.source))
      }
      if(view==='arena'){
        const wild=s.zone==='wilderness'
        host.append(n('h3','Wilderness'),n('p',wildRules(s)),
          button(wild?'Leave Wilderness':'Enter Wilderness',()=>go(wild?'village':'wilderness'),true))
        if(s.players.some(o=>o.id===s.id&&o.atBank))host.append(button('Open bank',()=>sheet('bank')))
        host.append(n('h3','Enter Beacon Hill?'),
          n('p','Other pilots can attack you here. Hold a ring with your guild for eight seconds. Allies share each bonus. Defeat returns you to the village with all your supplies.'),
          button('Enter PvP',()=>go('arena'),true),button('Stay here',()=>sheet('')))
        for(const p of s.territories)host.append(row(p.name+' · '+(p.owner||'Unclaimed'),p.perk+(p.allied?' · Active':'')))
      }
      panel.scrollTop=at
    }
    const key=tickShop && JSON.stringify([s.orders,s.me.bag,s.sales])
    if(tickShop && shopData!==key){shopData=key;tickShop(s)}
  }
  function sheet(next) {
    if(!s)return
    view=view===next?'':next
    if(view!=='trade'&&!buyer)tradeWith=null
    renderKey=''
    keys.clear()
    if(view){aim=null;sweep=null;stop=true;auto=false}
    updatePanel()
  }
  function rival(p){
    return p.id!==s.id&&p.zone===s.zone&&(s.mode==='pvp'||s.zone==='wilderness')&&!p.safe&&!p.ally
  }
  function selectTarget(p){
    auto=false
    if(s.zone==='wilderness'){
      if(s.players.some(o=>o.id===s.id&&o.safe))return message('Leave the bank ring before targeting a rival.')
      aim=null;stop=true;expedite()
    }
    targetId=rival(p)?p.id:null
    if(!targetId)return message(p.safe?'This pilot is safe in the bank.':'Allies cannot be targeted.')
    action.textContent='Attack'
    message(p.name+(s.mode==='pvp'?' · Attack to fire':' · Attack to approach and fire · A hit marks you for 1 hour'))
  }
  function interact() {
    if(!s||view)return
    expedite()
    const me=s.players.find(o=>o.id===s.id)
    if(s.zone==='wilderness'&&targetId&&!me.safe){
      auto=!auto;aim=null;stop=true;noticeUntil=0
      action.textContent=auto?'Cease fire':'Attack'
      return
    }
    if(s.mode==='pvp'&&targetId){auto=!auto;return}
    if(me.atBank||me.safe)return sheet('bank')
    if(s.zone==='wilderness'&&!targetId)return sheet('target')
    if(s.zone==='village') {
      const resource=s.resources.find(o=>distance(me,o)<=48)
      if(resource)order('gather',{item:resource.item})
      else message('Tap a tree, ore vein or glowshroom to gather.')
    } else auto=!auto
  }
  const wallet={}
  for(const [k,text] of Object.entries(labels)) {
    const e=n('span')
    e.title=text
    wallet[k]=n('strong')
    e.append(icon(icons[k]),wallet[k])
    bag.append(e)
  }
  function update(data) {
    const previous=s
    s=data
    received=performance.now()
    const me=s.players.find(o=>o.id===s.id)
    if(!previous)for(const b of controls)b.disabled=false
    if(!previous||s.zone!==previous.zone) {
      auto=false;aim=null;sweep=null;targetId=null;keys.clear();sheet('')
      if(buyer&&s.zone==='village'){tradeWith=buyer;buyer=null;sheet('trade')}
      if(!previous&&wilderness&&!buyer)sheet('arena')
      if(!previous&&initial==='raid')go('raid')
      if(!previous&&initial==='eclipse')go(s.me.expeditions?'eclipse':'expedition')
      if(previous)play('warp')
    }
    if(s.serial!==serial && s.notice) {
      serial=s.serial
      message(s.notice)
      if(s.notice.startsWith('+')||s.notice.includes('complete'))play('loot')
    }
    if(previous&&previous.me.hp>s.me.hp)play('hurt')
    if(me.slash?.at && me.slash.at!==previous?.players.find(o=>o.id===s.id)?.slash?.at)play('gun')
    const peaceful=s.zone==='village'
    const wild=s.zone==='wilderness',target=s.players.find(p=>p.id===targetId&&rival(p))
    shelter.hidden=!wild||me.atBank
    retaliate.hidden=!wild||!s.players.some(o=>o.attacker&&o.id!==targetId&&rival(o))
    if(wild&&previous?.zone===s.zone&&me.safe!==previous.players.find(o=>o.id===s.id)?.safe)noticeUntil=0
    pvp.hidden=s.mode==='pve'
    if((wild||s.mode==='pvp'&&targetId)&&(me.safe||!target)){auto=false;targetId=null}
    if(view==='bank'&&!me.atBank&&!me.safe||view==='target'&&me.safe)sheet('')
    for(const [b,z] of [[raid,'raid'],[trip,'expedition'],[village,'village'],[pvp,'arena']]){
      b.classList.toggle('primary',s.zone===z||wild&&b===village)
      b.disabled=s.zone===z
    }
    build.hidden=offers.hidden=guild.hidden=!peaceful
    eclipse.hidden=s.zone!=='expedition'
    heal.hidden=peaceful
    heal.title='Restore up to '+s.me.tonic+' HP'
    heal.disabled=!s.me.bag.tonic||s.me.hp>=s.me.max
    action.textContent=s.mode==='pvp'&&target?(auto?'Cease fire':'Attack'):me.atBank||me.safe?'Bank':peaceful?'Gather':auto?'Cease fire':wild&&!targetId?'Target':'Attack'
    action.setAttribute('aria-pressed',String(auto))
    for(const k of Object.keys(labels))wallet[k].textContent=s.me.bag[k]
    hp.textContent=s.me.hp+'/'+s.me.max+' HP · Lv. '+(s.me.courierLevel||s.me.level)
    title.textContent=(s.zone==='eclipse'||s.zone==='expedition'?s.expedition.name:areas[s.zone])+' · '+s.players.filter(o=>o.zone===s.zone).length+' here'
    if(aim && distance(me,aim)<5){aim=null;stop=true}
    if(sweep && distance(me,sweep)<=42 && !pending) {
      aim=null;stop=true;order('gather',{item:sweep.item});sweep=null
    }
    if(received>noticeUntil)status.textContent=s.mode==='pvp'?
      (target?'Target · '+target.name+' · '+(distance(me,target)>s.wildReach?'Move closer':auto?'Firing':'Attack to fire'):'PvP everywhere · Tap a rival to target them. Banks are exposed.'):me.safe?'Safe inside the bank ring · No attacks in or out':
      peaceful&&me.skulled?'Guards deal '+s.watch.damage+' damage · Return to the bank!':
      wild?(target?target.name+' · '+Math.ceil(distance(me,target))+' px · '+(!auto?'Attack to approach and fire':distance(me,target)<=s.wildReach?'Firing':wildApproach(s,me,target)?'Approaching':'Move around the bank'):
        !retaliate.hidden?'Target attacker to fight back · A hit marks you for 1 hour':'PvP · Tap a rival or choose Target · Hits mark you for 1 hour'):
      peaceful?'Tap a resource to gather · Tap ground to walk':s.zone==='eclipse'||s.zone==='expedition'?s.expedition.hint:s.zone==='arena'?
      'PvP active · Hold a ring with your guild for 8s':'Attack within 96 px · Move out of red circles'
    updatePanel()
  }
  function pointer(e){
    const box=board.getBoundingClientRect()
    return matchMedia('(orientation:portrait) and (pointer:coarse)').matches?
      {x:(e.clientY-box.top)*500/box.height,y:(box.right-e.clientX)*280/box.width}:
      {x:(e.clientX-box.left)*500/box.width,y:(e.clientY-box.top)*280/box.height}
  }
  function hit(target){
    const label=playerAt(playerLabels,target.x,target.y)
    if(label)return s.players.find(p=>p.id===label.id&&p.id!==s.id&&p.zone===s.zone)
    return s.players.find(p=>{
      const at=locations.get(p.id)
      return at&&p.id!==s.id&&p.zone===s.zone&&Math.abs(at.x-target.x)<16&&target.y>=at.y-34&&target.y<=at.y+10
    })
  }
  let hold
  function cancelHold(){
    clearTimeout(hold?.timer)
    hold=null
  }
  if(social){
    board.oncontextmenu=e=>{
      e.preventDefault()
      if(!s||view)return
      const pilot=hit(pointer(e))
      if(pilot){cancelHold();openSocial(pilot)}
    }
    board.onpointerup=e=>{
      if(hold?.id!==e.pointerId)return
      const {target}=hold
      cancelHold()
      if(!view)moveTo(target)
    }
    board.onpointermove=e=>{
      if(hold?.id===e.pointerId&&distance(hold.target,pointer(e))>10)cancelHold()
    }
    board.onpointercancel=cancelHold
  }
  board.onpointerdown=e=>{
    if(!s||view||(social&&e.button!==0))return
    const target=pointer(e)
    const pilot=social&&e.pointerType==='touch'&&hit(target)
    if(pilot){
      cancelHold()
      board.setPointerCapture(e.pointerId)
      hold={target,id:e.pointerId,timer:setTimeout(()=>{
        cancelHold()
        if(!stopped&&!view)openSocial(pilot)
      },430)}
    }else moveTo(target)
  }
  function moveTo(target){
    if(s.zone==='wilderness'||s.mode==='pvp'){
      const pilot=hit(target)
      if(pilot)return selectTarget(pilot)
      if(s.zone==='wilderness'){auto=false;targetId=null}
      if(s.mode==='pvp'&&targetId){targetId=null;auto=false}
    }
    if(s.zone==='village'){
      const project=s.projects.find(o=>Math.abs(target.x-o.x)<42 && target.y>=o.y-56&&target.y<=o.y+17)
      if(project)return sheet(complete(project)&&project.kind==='market'?'trade':'build')
    }
    sweep=s.zone==='village' && s.resources.find(o=>distance(target,{x:o.x,y:o.y-11})<=35)
    aim=sweep || target
    expedite()
  }
  const keyboard=e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||!root.isConnected)return
    e.stopPropagation()
    const k=gameKey(e).toLowerCase()
    if(e.type==='keyup'){if(keys.delete(k))expedite();return}
    if(k==='escape'){e.preventDefault();if(!e.repeat)view?sheet(''):leave();return}
    if(view||e.target.matches('input,select'))return
    if(social&&k==='enter'){e.preventDefault();if(!e.repeat)openSocial();return}
    if(!['a','w','s','d','arrowright','arrowleft','arrowup','arrowdown',' ','e','q'].includes(k))return
    e.preventDefault()
    if(e.repeat)return
    if(k===' '||k==='e')interact()
    else if(k==='q')order('tonic')
    else {keys.add(k);aim=null;sweep=null;if(s?.zone==='wilderness')auto=false;expedite()}
  }
  window.addEventListener('keydown',keyboard,{capture:true,...options})
  window.addEventListener('keyup',keyboard,{capture:true,...options})
  document.addEventListener('visibilitychange',expedite,options)
  window.addEventListener('blur',()=>{keys.clear();aim=null;sweep=null;auto=false;stop=true},options)
  function draw() {
    if(!root.isConnected){dispose();return}
    if(s&&!document.hidden)playerLabels=paint(s,aim,received,targetId)
    frame=requestAnimationFrame(draw)
  }
  async function poll() {
    if(stopped||!root.isConnected)return dispose()
    inFlight=true
    urgent=false
    started=performance.now()
    let move=aim
    const firing=auto&&s?.zone==='wilderness'&&!!targetId
    if(firing&&!move&&!keys.size){
      const me=s.players.find(o=>o.id===s.id)
      move=wildApproach(s,me,s.players.find(o=>o.id===targetId&&rival(o)))
      stop=true
    }
    if(s && keys.size) {
      const me=s.players.find(o=>o.id===s.id)
      const held=(k,v)=>Number(keys.has(k)||keys.has(v))
      const dx=held('d','arrowright')-held('a','arrowleft'),dy=held('s','arrowdown')-held('w','arrowup')
      move={x:me.x+20*dx,y:me.y+20*dy}
      stop=true
    }
    try{
      const sent=pending
      const result=await rpc({op:'frontier',move,stop,attack:auto,target:targetId,quickStrike:firing,command:sent,trade:view==='trade',
        tradeTarget:view==='trade'?tradeWith?.id:undefined})
      if(stopped)return
      if(sent&&result.me.sequence>=sent.sequence)pending=null
      if(!move)stop=false
      failed=0
      update(result)
    }catch(err){
      message(err.message)
      if(++failed>=4){dispose();message('Connection interrupted. Return to the menu and enter Lantern Quay again.');return}
    }
    inFlight=false
    if(stopped)return
    if(urgent&&!failed&&!document.hidden)return expedite()
    const active=!!(auto||move||pending||targetId)
    timer=setTimeout(poll,failed?900:syncDelay(performance.now()-started,active,document.hidden))
  }
  draw()
  void poll()
  return dispose
}
