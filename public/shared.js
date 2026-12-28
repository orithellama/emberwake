import { actor } from './art/actors.js'
import { townscape } from './art/townscape.js'
import { scenery } from './art/scenery.js'
import { icon } from './art/icons.js'
import { play } from './sound.js'

const labels={coin:'Crowns',wood:'Quay oak',ore:'Tide iron',tonic:'Tonics',shard:'Shards'}
const icons={coin:'coin',wood:'wood',ore:'ore',tonic:'potion',shard:'crystal'}
const sectorColors=[
  ['#76343d','#964444','#572f3f','#ffac49'],
  ['#87c4cc','#b7d8dd','#63a8ba','#e1ffff'],
  ['#1b515c','#266b69','#194253','#89f5cb'],
  ['#302c54','#413864','#24203e','#ce9dff']
]
const areas={village:'Lantern Quay',raid:'Briar Hollow',arena:'Beacon Hill'}
export function sharedPages(){
  return [
    ['frontier','The shared frontier','portal','Join a private server and choose Enter frontier in Friends. Lantern Quay has its own pilot, supplies, village, shop listings and guilds. The host saves them for this pilot and server seed.',
      {Movement:'Tap ground or use WASD',Gather:'Tap a resource or use E',Healing:'Q or Tonic'},'Use Friends to return to your personal campaign. Keep using the same browser identity on the same host to recover your frontier pilot.'],
    ['raid','Briar Hollow raids','sword','Choose Raid. Fight beside the other pilots in real time. Toggle Attack and stay within range. A red circle marks a coming blast. Tap outside it before it fills.',
      {Reach:'96 px',Tonic:'40 HP','New wave':'18 seconds after a clear'},'Hit a foe in its last 30 seconds to earn XP. Every ten minutes, three guardian and six minion kills pay bounties. Only guardians pay shards. Highest damage earns one extra. Return to Lantern Quay to heal.'],
    ['expedition','Beyond the Quay','compass','Choose Expedition in the shared frontier. Defeat every sentry to expose the guardian. Ashfall strikes twice, Rime Shelf freezes a wide area, Sunken Vault drains life and Starless Spire targets every pilot.',
      {Reach:'96 px','Next sector':'12 seconds','Guardian bounty':'22 crowns and 1–2 shards'},'Strike the guardian within 30 seconds of victory to record a clear. Each circuit increases the challenge. Bounty limits are shared with Briar Hollow. Open ? for the server records.'],
    ['projects','Collaborative building','hammer','Choose Build in the village. Each donation pays for one bundle. All pilots on this host share the same construction sites.',
      {Well:'+20 max HP',Forge:'5 weapon upgrades',Market:'Player shops',Inn:'20 HP restored on each raid kill'},'Walk to a village resource and gather. Every pilot can use finished projects.'],
    ['market','Player shops & trading','coin','Choose Trade and send an offer to a pilot in the frontier. After building the market, list goods in your public shop for crowns. The host reserves the goods until they sell or return.',
      {Offers:'4 per owner',Expiry:'24 hours',Price:'1–999 per lot'},'Choose Buy or Accept for the whole lot. Cancel to recover unsold stock. Shops can sell while the owner is away. Public listings cost 2 crowns each.'],
    ['guild','Guilds & alliances','shield','Found a guild or accept an invitation at Lantern Quay. Leaders can invite unaffiliated pilots and propose a pact. The other leader must accept it.',
      {Members:'Up to 16',Alliances:'No friendly fire'},'Allied guilds share territory bonuses. When a leader leaves, the next member takes over.'],
    ['arena','Beacon Hill territories','skull','Confirm PvP to enter Beacon Hill. Hold any marked ring with your guild for eight seconds. Rival pilots inside interrupt the capture. Allies share each territory’s perk.',
      {Beacon:'+2 crowns per bounty',Tidewell:'+15 HP per tonic',Redoubt:'+3 raid damage',Defeat:'No inventory loss'},'Only pilots who entered Beacon Hill can fight one another. Return to the village to leave PvP.'],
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
const amount=(what,qty)=>qty+' '+labels[what]
const bill=cost=>Object.entries(cost).map(([k,v])=>amount(k,v)).join(' · ')
const complete=p=>p.count>=p.need
const canAfford=(p,cost)=>Object.entries(cost).every(([k,v])=>p.bag[k]>=v)

function surface(w=500,h=280) {
  const c=n('canvas')
  c.width=w;c.height=h
  return c
}

// All art is local. Cache the static village until a project changes stage.
function scene(canvas) {
  const g=canvas.getContext('2d')
  const sprites=new Map(), locations=new Map()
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
    const sector=s.zone==='expedition'?s.raid.number%4:-1
    const key=s.zone+sector+s.projects.map(p=>+complete(p)).join('')
    if(key===painted)return
    painted=key
    base=surface()
    const ctx=base.getContext('2d')
    const village=s.zone==='village',arena=s.zone==='arena'
    const colors=sector>=0?sectorColors[sector]:village?['#db5f6e','#ed7477','#bd485f','#ffd69b']:arena?['#685389','#8872a1','#533f75','#ffbc82']:['#336875','#42828a','#255267','#89f4c8']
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
      for(const o of s.resources)sprite(ctx,picture(o.kind),o.x,o.y)
      sprite(ctx,picture('wagon'),368,236)
      sprite(ctx,picture('garden'),85,256)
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
  function label(x,y,text,color='#fff4c9',font=13) {
    g.font=font+'px Jersey,monospace'
    g.textAlign='center'
    const half=g.measureText(text).width/2+4
    x=Math.round(Math.max(half,Math.min(500-half,x)))
    y=Math.round(Math.max(10,y))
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
  return (s,cursor,received) => {
    backdrop(s)
    const time=performance.now(), frame=Math.floor(time/148)%4, t=s.t+Math.min(280,time-received)
    g.drawImage(base,0,0)
    if(s.zone==='village') {
      for(const p of s.projects)label(p.x,p.y+10,p.name+' '+(complete(p)?'✓':p.count+'/'+p.need),'#ffe587')
      for(const p of s.resources)label(p.x,p.y+12,s.me.ready[p.item]>t?Math.ceil((s.me.ready[p.item]-t)/1000)+'s':labels[p.item],'#b0ffe3')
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
    const deep=s.zone==='expedition'
    const foes=deep||s.zone==='raid'?s.raid.foes.filter(o=>o.hp):[]
    for(const o of foes)if(o.warning) {
      const w=o.warning
      for(const point of [w,...(w.extra||[])]){
        const drain=deep&&s.raid.number%4===2&&!o.id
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
        q.x+=dx*.32;q.y+=dy*.32
        x=q.x;y=q.y;dir=q.dir
        locations.set(p.id,q)
      }
      const art=player?picture('hero',me?0:2,p.walking?frame:0,dir):picture(p.kind,s.raid.number%4,frame)
      if(me)circle(x,y,10,'#ffe774','#fff16740')
      if(p.hit&&t-p.hit<160)g.globalAlpha=.5
      sprite(g,art,x,y)
      g.globalAlpha=1
      if(p.slash&&t-p.slash.at<145){
        g.strokeStyle=me?'#fff5ad':'#86f5ff';g.lineWidth=2
        g.beginPath();g.moveTo(x,y-15);g.lineTo(p.slash.x,p.slash.y-13);g.stroke()
      }
      life(x,y-art.height-6,p,me||p.ally)
      if(player)label(x,y+12,p.name.slice(0,14),me?'#ffde68':s.zone==='arena'&&!p.ally?'#ff9697':'#afffef',13)
    }
    if(deep||s.zone==='raid') {
      const boss=s.raid.foes[0]
      const stage=deep?'Depth ':'Raid '
      const health=deep&&s.expedition.ward?'Shielded · Defeat '+(foes.length-1)+' sentries':'Guardian '+boss.hp+'/'+boss.max+' · '+foes.length+' alive'
      label(250,16,s.raid.until?'Cleared · Next '+(deep?'sector':'raid')+' in '+Math.max(0,Math.ceil((s.raid.until-t)/1000))+'s':
        stage+(s.raid.number+1)+' · '+health,'#ffe287',15)
    }
  }
}

function row(title,description,...controls) {
  const line=n('div','','row'),info=n('div',title,'info')
  info.append(n('div',description,'desc'))
  line.append(info,...controls)
  return line
}
function picker(label,options) {
  const list=n('select')
  list.setAttribute('aria-label',label)
  for(const [key,text] of options)list.add(new Option(text,key))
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
function tradingPanel(host,s,send) {
  const goods=Object.entries(labels)
  const people=s.players.filter(o=>o.id!==s.id)
  const stores=complete(s.projects[1])
  host.append(n('h3','Trade & shops'))
  const targets=people.map(o=>[o.id,'Trade with '+o.name+' · '+o.id.slice(0,5)])
  if(stores)targets.unshift(['','My public shop'])
  if(!stores)host.append(n('div','Build the market to open a shop. Direct offers work with any pilot on the frontier.','desc'))
  else host.append(n('div','Public shop listing fee · 2 crowns, nonrefundable. Direct offers are free.','desc'))
  if(targets.length) {
    const who=picker('Buyer',targets),sell=picker('Offer item',goods),ask=picker('Requested item',goods)
    const count=label=>{
      const n1=n('input')
      n1.type='number';n1.min=1;n1.max=999;n1.value='1';n1.setAttribute('aria-label',label)
      return n1
    }
    const qty=count('Offer quantity'),price=count('Requested quantity')
    sell.value='wood'
    price.value='3'
    const direct=()=>{ask.disabled=!who.value;if(!who.value)ask.value='coin'}
    who.onchange=direct;direct()
    const post=button('Post offer',()=>send('list',{item:sell.value,qty:+qty.value,want:ask.value,price:+price.value,buyer:who.value||null}),true)
    const bid=n('div','','marketForm')
    bid.append(n('span','Offer'),sell,qty,n('span','For'),ask,price)
    host.append(who,bid,post)
  }
  host.append(n('p','Goods stay in escrow until a pilot accepts or the offer expires after 24 hours. Prices cover the whole lot.','desc'))
  const notices=n('div')
  host.append(notices)
  return snap=>{
    notices.replaceChildren()
    if(!snap.orders.length)notices.append(n('div','No open offers.','desc'))
    for(const o of snap.orders) {
      const mine=o.owner===snap.id
      const info=mine?(o.buyer?'Offered to '+o.recipient:'Your shop'):o.name+(o.buyer?' · Personal offer':' · Shop')
      const options=[]
      if(!mine) {
        const accept=button(o.buyer?'Accept':'Buy',()=>send('take',{order:o.id}),true)
        accept.disabled=snap.me.bag[o.want]<o.price
        options.push(accept)
      }
      if(mine||o.buyer)options.push(button(mine?'Cancel':'Decline',()=>send('cancel',{order:o.id})))
      notices.append(row(info,amount(o.item,o.qty)+' for '+amount(o.want,o.price),...options))
    }
  }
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
    if(leader)for(const o of s.players.filter(p=>!p.guild))
      host.append(row(o.name,'Free pilot',button('Invite',()=>send('invite',{to:o.id}))))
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

export function enterFrontier(root,rpc,back) {
  if(!document.getElementById('shared-styles')) {
    const css=n('link')
    css.id='shared-styles';css.rel='stylesheet';css.href='./shared.css'
    document.head.append(css)
  }
  root.replaceChildren()
  root.classList.add('frontier')
  const board=surface(), paint=scene(board), toolbar=n('div','','frontBar'), panel=n('div','','frontSheet')
  board.setAttribute('aria-label','Shared frontier. Tap the ground to move, or use WASD.')
  const stage=n('div','','frontStage'), footer=n('div','','frontBar'), info=n('div','','frontStats')
  const bag=n('div','','frontBag'), hp=n('strong'), title=n('span'), status=n('div','Opening the frontier…','frontNotice')
  status.setAttribute('role','status')
  const abort=new AbortController(), options={signal:abort.signal}
  const keys=new Set()
  let s,received,stopped=false,pending,frame,timer,failed=0,aim=null,auto=false,stop=false,sweep=null
  let view='',renderKey='',tickShop,serial=0,noticeUntil=0,shopData=''
  const returnBtn=button('‹ Friends',leave)
  const village=button('Village',()=>go('village'))
  const raid=button('Raid',()=>go('raid'))
  const trip=button('Expedition',()=>go('expedition'))
  const pvp=button('PvP',()=>sheet('arena'))
  const help=button('?',()=>sheet('help'))
  help.title='Frontier help'
  const action=button('Gather',interact,true)
  const heal=button('Tonic',()=>order('tonic'))
  const build=button('Build',()=>sheet('build'))
  const offers=button('Trade',()=>sheet('trade'))
  const guild=button('Guild',()=>sheet('guild'))
  const done=button('×',()=>sheet(''))
  done.setAttribute('aria-label','Close frontier menu')
  info.append(hp,title)
  toolbar.append(returnBtn,village,raid,trip,pvp,help)
  stage.append(board,panel)
  footer.append(action,heal,build,offers,guild)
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
  }
  function go(zone) {
    if(!s||pending)return
    sheet('')
    keys.clear();aim=null;sweep=null;auto=false;stop=true
    order('travel',{zone,optIn:zone==='arena'})
  }
  function updatePanel() {
    panel.hidden=!view
    if(!view||!s)return
    const peers=s.players.map(o=>[o.id,o.name,o.guild])
    const stamp=JSON.stringify([view,peers,view==='help'?s.expedition.leaders:null,view==='guild'?s.guilds:null,view==='build'?[s.projects,s.me.bag,s.me.power]:null,
      view==='arena'?s.territories.map(p=>[p.owner,p.allied]):null])
    if(stamp!==renderKey) {
      renderKey=stamp
      tickShop=null
      shopData=''
      const host=n('div','','frontBody')
      const at=panel.scrollTop
      panel.replaceChildren(done,host)
      if(view==='build') projectsPanel(host,s,order)
      if(view==='guild') guildPanel(host,s,order)
      if(view==='trade') tickShop=tradingPanel(host,s,order)
      if(view==='help') {
        host.append(n('h3','Frontier · Lv. '+s.me.level+' · '+s.me.attack+' damage'),
          n('div',s.me.exp+' XP · '+s.me.wins+' PvP wins · '+s.me.defeats+' defeats','desc'))
        const payouts=s.me.payouts
        if(payouts && payouts.until>s.t)host.append(n('div',payouts.boss+' guardian and '+payouts.minion+' minion bounties left · refresh in '+Math.ceil((payouts.until-s.t)/60000)+' min','desc'))
        host.append(n('h3','Expedition records'),n('div','My clears · '+(s.me.expeditions||0)+' · Deepest sector '+(s.me.deepest||0),'desc'))
        for(const [i,p] of s.expedition.leaders.entries())host.append(row((i+1)+'. '+p.name,p.clears+' clears · Depth '+p.best))
        for(const entry of sharedPages())host.append(n('h3',entry.name),n('p',entry.description+' '+entry.source))
      }
      if(view==='arena'){
        host.append(n('h3','Enter Beacon Hill?'),
          n('p','Other pilots can attack you here. Hold a ring with your guild for eight seconds. Allies share each bonus. Defeat returns you to the village with all your supplies.'),
          button('Enter PvP',()=>go('arena'),true),button('Stay here',()=>sheet('')))
        for(const p of s.territories)host.append(row(p.name+' · '+(p.owner||'Unclaimed'),p.perk+(p.allied?' · Active':'')))
      }
      panel.scrollTop=at
    }
    const key=tickShop && JSON.stringify([s.orders,s.me.bag])
    if(tickShop && shopData!==key){shopData=key;tickShop(s)}
  }
  function sheet(next) {
    if(!s)return
    view=view===next?'':next
    renderKey=''
    keys.clear()
    if(view){aim=null;sweep=null;stop=true;auto=false}
    updatePanel()
  }
  function interact() {
    if(!s||view)return
    if(s.zone==='village') {
      const me=s.players.find(o=>o.id===s.id)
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
    if(!previous||s.zone!==previous.zone) {
      auto=false;aim=null;sweep=null;keys.clear();sheet('')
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
    for(const [b,z] of [[raid,'raid'],[trip,'expedition'],[village,'village'],[pvp,'arena']]){
      b.classList.toggle('primary',s.zone===z)
      b.disabled=s.zone===z
    }
    build.hidden=offers.hidden=guild.hidden=!peaceful
    heal.hidden=peaceful
    heal.title='Restore up to '+s.me.tonic+' HP'
    heal.disabled=!s.me.bag.tonic||s.me.hp>=s.me.max
    action.textContent=peaceful?'Gather':auto?'Cease fire':'Attack'
    action.setAttribute('aria-pressed',String(auto))
    for(const k of Object.keys(labels))wallet[k].textContent=s.me.bag[k]
    hp.textContent=s.me.hp+'/'+s.me.max+' HP · Lv. '+s.me.level
    title.textContent=(s.zone==='expedition'?s.expedition.name:areas[s.zone])+' · '+s.players.filter(o=>o.zone===s.zone).length+' here'
    if(aim && distance(me,aim)<5){aim=null;stop=true}
    if(sweep && distance(me,sweep)<=42 && !pending) {
      aim=null;stop=true;order('gather',{item:sweep.item});sweep=null
    }
    if(received>noticeUntil)status.textContent=peaceful?'Tap a resource to gather · Tap ground to walk':s.zone==='expedition'?s.expedition.hint:s.zone==='arena'?
      'PvP active · Hold a ring with your guild for 8s':'Attack within 96 px · Move out of red circles'
    updatePanel()
  }
  board.onpointerdown=e=>{
    if(!s||view)return
    const box=board.getBoundingClientRect()
    const target=matchMedia('(orientation:portrait) and (pointer:coarse)').matches?
      {x:(e.clientY-box.top)*500/box.height,y:(box.right-e.clientX)*280/box.width}:
      {x:(e.clientX-box.left)*500/box.width,y:(e.clientY-box.top)*280/box.height}
    if(s.zone==='village'){
      const project=s.projects.find(o=>Math.abs(target.x-o.x)<42 && target.y>=o.y-56&&target.y<=o.y+17)
      if(project)return sheet(complete(project)&&project.kind==='market'?'trade':'build')
    }
    sweep=s.zone==='village' && s.resources.find(o=>distance(target,{x:o.x,y:o.y-11})<=35)
    aim=sweep || target
  }
  const keyboard=e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||!root.isConnected)return
    e.stopPropagation()
    if(e.type==='keyup'){keys.delete(e.key.toLowerCase());return}
    if(e.key==='Escape'){e.preventDefault();if(!e.repeat)view?sheet(''):leave();return}
    if(view||e.target.matches('input,select'))return
    const k=e.key.toLowerCase()
    if(!['a','w','s','d','arrowright','arrowleft','arrowup','arrowdown',' ','e','q'].includes(k))return
    e.preventDefault()
    if(e.repeat)return
    if(k===' '||k==='e')interact()
    else if(k==='q')order('tonic')
    else {keys.add(k);aim=null;sweep=null}
  }
  window.addEventListener('keydown',keyboard,{capture:true,...options})
  window.addEventListener('keyup',keyboard,{capture:true,...options})
  window.addEventListener('blur',()=>{keys.clear();aim=null;sweep=null;auto=false;stop=true},options)
  function draw() {
    if(!root.isConnected){dispose();return}
    if(s&&!document.hidden)paint(s,aim,received)
    frame=requestAnimationFrame(draw)
  }
  async function poll() {
    if(stopped||!root.isConnected)return dispose()
    let move=aim
    if(s && keys.size) {
      const me=s.players.find(o=>o.id===s.id)
      const held=(k,v)=>Number(keys.has(k)||keys.has(v))
      const dx=held('d','arrowright')-held('a','arrowleft'),dy=held('s','arrowdown')-held('w','arrowup')
      move={x:me.x+20*dx,y:me.y+20*dy}
      stop=true
    }
    try{
      const sent=pending
      const result=await rpc({op:'frontier',move,stop,attack:auto,command:sent})
      if(stopped)return
      if(sent&&result.me.sequence>=sent.sequence)pending=null
      if(!move)stop=false
      failed=0
      update(result)
    }catch(err){
      message(err.message)
      if(++failed>=4){dispose();message('Frontier paused. Return to Friends and enter again.');return}
    }
    timer=setTimeout(poll,document.hidden?2500:failed?900:145)
  }
  draw()
  void poll()
  return dispose
}
