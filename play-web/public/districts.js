import {islandTowns} from './island-towns.js'
import {charterCity,charterStyle} from './city-charters.js'

// Districts share the same world coordinates as the wilderness. Roads are built
// together with the lots so entrances and the footstep surface stay aligned.
export const shops=['inn','forge','chapel','library','bakery','guild','house','tower','bank']
export const landmarks=['fountain','well','statue']
export const props=['lantern','wagon','garden','bench','awning','banner','fence','hay','crates','flowers','gate']
export const facades=[...shops.slice(0,6),'bank',...landmarks,...props]
export const wards=['city','garrison','abbey','village','outpost','quays','arts','fort','ward','orchards','fields','haven','borough','hamlet']
export const titles={inn:'The Drowsy Fox',forge:'Anvil & Ember',chapel:'Chapel of Bells',library:'The Reading Room',bakery:'Honeyloaf',guild:'Couriers’ Guild',tower:'The Lookout',house:'Hearthside',well:'Wishing well',statue:'Founders’ memorial',fountain:'Moonwell',bank:'Crown Bank'}
export const roomKind=s=>s?.startsWith('room-')&&shops.includes(s.slice(5))?s.slice(5):''
export function makeRoom(kind,add,r){
  add('door',0,97,r,{exit:true})
  add('villager',0,-43,shops.indexOf(kind)%4,kind==='bank'?{service:kind,prompt:'Open bank'}:{service:kind})
  add('villager',-90,8,(r+1)%4,{resident:1+(r+shops.indexOf(kind))%7,homeX:-90,homeY:8,guest:true})
  if(!['house','tower'].includes(kind))add('villager',87,17,(r+2)%4,{guest:true,resident:1+(r+shops.indexOf(kind)+2)%7,homeX:87,homeY:17})
  if(kind==='bank'){
    add('display',-96,-36,0,{service:kind,prompt:'Open deposit boxes'})
    add('display',96,-36,1,{service:kind,prompt:'Open vault'})
  }else{
    add('display',-99,-36,0,{exhibit:kind})
    add('display',98,-36,1,{exhibit:kind})
  }
}
// Door positions and promenades are part of each world's port, in chart
// order. Keep the north road, ship hatch, relic ID and fishing pool fixed.
const ports=[
  ['orchard',-136,96,166,109,132,'inn','bakery'],
  ['foundry',-171,76,148,141,177,'forge','guild'],
  ['aerie',-112,131,191,85,166,'inn','library'],
  ['crypt',-152,128,158,130,163,'chapel','tower'],
  ['reef',-161,94,191,123,155,'guild','inn'],
  ['tundra',-126,134,174,78,178,'inn','chapel'],
  ['bastion',-175,76,166,77,139,'forge','guild'],
  ['foundry',-141,99,195,146,176,'forge','bank'],
  ['quarry',-115,139,152,112,176,'bank','forge'],
  ['grove',-148,109,191,81,141,'library','bakery'],
  ['orchard',-149,94,178,133,159,'bakery','inn'],
  ['refinery',-158,129,168,84,170,'guild','library'],
  ['quarry',-157,83,159,84,155,'forge','tower'],
  ['crypt',-144,95,191,108,162,'chapel','inn'],
  ['refinery',-148,139,153,142,178,'tower','guild'],
  ['bastion',-177,91,147,133,172,'guild','forge'],
  ['crypt',-117,129,180,113,160,'inn','chapel'],
  ['bastion',-161,111,169,92,141,'forge','inn'],
  ['reef',-172,79,169,119,162,'tower','bank'],
  ['neon',-175,117,174,117,161,'bank','library']
]
const port=z=>ports[Number.isInteger(z.frontier)?z.frontier+4:z.r]||ports[0]
export function landing(z,objects,add){
  const [style,lx,ly,rx,ry,walk,left,right]=port(z)
  z.portStyle=style
  const wagon=Math.min(lx-68,-208)
  // Follow the west bank of the fishing pond, then turn below it to
  // meet both front doors. Include the stone stoops in the same footprint
  // as the walk so scenery placement and footsteps respect their edges.
  z.roads=[
    [-98,-51,0,-51,40],[0,-51,0,-223,31],[0,-51,0,44,28],[-130,-51,-98,-51,21],
    [0,44,0,walk,20],[lx,walk,rx,walk,20],
    [lx,ly+6,lx,walk,18],[lx-14,ly+6,lx+14,ly+6,20],
    [rx,ry+6,rx,walk,18],[rx-14,ry+6,rx+14,ry+6,20]
  ]
  z.plaza=[-93,-53,51,30]
  z.streets=true
  const clear=(x,y,w,h)=>{
    for(const o of objects)if(Math.abs(x-o.x)<w&&Math.abs(y-o.y)<h&&!o.relic&&['flower','tree','shroom','ore','log','bush','rock'].includes(o.kind))o.gone=true
  }
  clear(0,-168,49,35)
  clear(0,-165,20,80)
  clear(lx,ly,55,35)
  clear(rx,ry,50,45)
  clear(wagon,ly-12,38,27)
  for(const x of [-24,24]){
    add('banner',x,-118,z.r)
    add('lantern',x<0?-31:28,-82,z.r)
  }
  add('gate',0,-165,z.r)
  if(Number.isInteger(z.frontier)||z.r===1){
    // The stall gets its own approach above the pond. Preserve the
    // original chest ID so a return visit cannot refill it.
    const x=79+((z.frontier??z.r)%3)*18
    z.roads.push([0,-19,x,-19,18],[x-15,-19,x+15,-19,21])
    Object.assign(objects.find(o=>o.kind==='sign'),{x:34,y:-59})
    Object.assign(objects.find(o=>o.kind==='chest'),{x:-195,y:-40})
    add('market',x,-33,(z.frontier??z.r)%3)
    add('villager',x+30,-18,(z.frontier??z.r)%4,{merchant:true})
  }
  add(left,lx,ly,z.r,{doorway:true})
  add(right,rx,ry,z.r,{doorway:true})
  add('lantern',lx+38,ly+9,z.r);add('lantern',Math.max(rx-43,121),ry+2,z.r)
  add('crates',-152,-44);add('crates',-159,-56)
  add('flowers',lx-47,ly+12);add('flowers',rx+47,ry+5)
  add('wagon',wagon,ly-12,z.r)
  const baker=objects.find(o=>o.resident===2)
  if(baker)baker.homeY=baker.y=walk+2
}

// Lots sit on separate paths off the cross-town boulevards. All coordinates
// mark front doors. Keep the capital's royal approach and eastern landing clear.
const plans={
  garrison:[['tower',-172,-88],['tower',181,-91],['forge',-188,130],['guild',153,124]],
  abbey:[['chapel',-163,-89],['library',183,-80],['bakery',-180,141],['house',168,150]],
  fort:[['guild',-156,-96],['tower',183,-80],['library',-193,123],['chapel',149,120]],
  quays:[['inn',-180,-63],['forge',169,-105],['library',-182,145]],
  arts:[['library',-191,-107],['bakery',148,-56],['chapel',158,134],['tower',-173,135]],
  ward:[['house',-191,-88],['house',163,-58],['inn',-147,159],['bakery',201,115]],
  haven:[['inn',-119,-56],['bakery',155,-86],['forge',-217,-126],['library',-182,132],['guild',167,135]],
  borough:[['guild',-166,-105],['forge',192,-66],['tower',139,128],['inn',-188,140]],
  village:[['house',-127,-66],['bakery',137,-94],['inn',-161,133]],
  outpost:[['inn',-166,-77],['forge',174,-57],['tower',-149,115]],
  hamlet:[['house',-191,-54],['inn',146,-72],['house',-154,143],['chapel',168,141]],
  fields:[['bakery',-150,-61],['house',172,-103]],
  orchards:[['inn',127,-84],['house',-183,-52]]
}

// Avenues meet the same navigable seams in every district, but each court
// designs its own southern square. The throne, archive and shuttle retain
// their story coordinates in the north.
const courts={
  // Bloomreach households keep both original addresses for saved favors.
  orchard:['fountain','house','house',-191,-80,165,-71,131,145,185],
  foundry:['statue','house','house',-174,-59,183,-112,131,145,172],
  aerie:['fountain','library','chapel',-179,-102,201,-64,118,157,188],
  crypt:['statue','chapel','tower',-211,-80,173,-81,133,157,188],
  reef:['well','guild','library',-173,-62,166,-118,122,150,189],
  tundra:['statue','inn','bakery',-184,-104,195,-69,148,147,179],
  bastion:['statue','tower','guild',-200,-98,201,-98,142,150,182],
  quarry:['well','guild','house',-194,-77,171,-102,118,140,172],
  grove:['fountain','chapel','bakery',-196,-67,154,-83,118,144,170],
  refinery:['well','guild','tower',-173,-68,204,-114,129,155,187],
  neon:['statue','library','guild',-186,-83,186,-83,152,152,188]
}
function ruralLots(style){
  if(['crypt','reef','grove'].includes(style))
    return [['house',-171,-98],['bakery',127,-62],['inn',-117,132]]
  if(['foundry','refinery','quarry'].includes(style))
    return [['house',160,-66],['bakery',-150,-113],['inn',-187,121]]
  if(['bastion','neon','tundra'].includes(style))
    return [['house',-177,-84],['bakery',176,-83],['inn',-142,133]]
  return plans.village
}

export function settle(z,objects,rng,add,adjoins){
  const {type:t,r}=z
  const city=t==='city',farm=t==='fields'||t==='orchards'
  const charter=charterCity(z),border=t==='borough'||t==='hamlet'
  const style=charterStyle(z.biome)
  if(z.folk)style.shop=islandTowns[z.folk].store
  const urban=charter||['city','garrison','abbey','arts','ward','quays','fort','borough','haven'].includes(t)
  const side=city?1:rng()<.5?1:-1
  z.portStyle=port(z)[0]
  const [monument,west,east,ix,iy,fx,fy,wy,ey,promenade]=courts[z.portStyle]
  const lots=city?[['inn',ix,iy],['forge',fx,fy],[west,-184,wy],[east,171,ey]]:
    t==='village'?ruralLots(z.portStyle):
    charter?[plans.outpost[0],plans.outpost[1],[style.shop==='forge'?'tower':style.shop,-149,115]]:
    border?plans[t].map(([kind,x,y],n)=>[n===(t==='hamlet'?2:0)?style.shop:kind,x,y]):plans[t]
  const eastMarket=city&&['crypt','refinery','quarry','aerie','tundra'].includes(z.portStyle)
  const gardenWalk=t==='quays'?187:city?promenade:t==='ward'?184:166
  const road=(x,y,u,v,size)=>z.roads.push([x*side,y,u*side,v,size])
  z.streets=true;z.rural=!urban;z.roads=[]
  const place=(kind,x,y,v=r,attr={})=>{
    const o=add(kind,side*x,y,v,attr)
    // Regrouping the lots must never apply a previously gathered mushroom's
    // save flag to a service, character or quest item.
    o.id=z.key+'@town/'+kind+'/'+x+','+y
    return o
  }
  const citizen=(x,y,n)=>place('villager',x,y,(n+r)%4,{resident:1+(n+r*3)%7,homeX:x*side,homeY:y})
  road(-283,0,283,0,urban?40:27)
  road(0,-223,0,223,urban?37:25)
  z.plaza=[0,-4,city?83:urban?70:56,city?54:urban?46:37]
  place(city?monument:charter||border?style.monument:t==='fort'||t==='arts'?'statue':urban?'fountain':'well',0,-14)
  if(city||t==='village'||t==='haven'||charter&&z.seed%3===0)place('shrine',urban?-94:-68,44,r,{waystone:true})
  else place('banner',urban?-94:-68,44,r)
  place('fire',city?-194:-94,city?48:64)
  for(const d of [-1,1]){
    place('lantern',d*(city?94:urban?80:63),-34)
    place('lantern',d*32,urban?73:63)
    if(urban)place('bench',d*67,58)
  }
  if(city){
    // Separate terraces for the throne, the record office and shuttle berth.
    road(-78,-101,70,-101,28)
    road(0,-151,0,-103,57)
    road(189,0,189,54,49)
    place('banner',99,-97);place('banner',-111,-97)
    place('gate',0,202)
  }else if(t==='fort'||t==='haven'||t==='garrison'||charter||border){
    place('gate',0,-157)
    for(const d of [-1,1])place('banner',d*33,-97)
  }

  for(const [kind,x0,y0] of lots){
    const x=x0+Math.round(rng()*12-6),y=y0+Math.round(rng()*10-5)
    const home=place(kind,x,y,Math.floor(rng()*3),{doorway:true})
    if(y<0)road(x,y+5,x,0,urban?26:19)
    else{
      // Southern doors face a transverse garden walk. Avoid running roads
      // through the roofs or blanketing the entire block with stone.
      road(x,y+6,x,gardenWalk,20)
      road(x,gardenWalk,0,gardenWalk,urban?23:18)
    }
    const sign=Math.sign(x)
    if(kind==='house'&&t==='village')place('letter',x+21,home.y+31,0)
    if(kind==='forge'){
      place('crates',x+sign*48,y+9)
      place('villager',x-sign*44,y+25,2,{smith:true})
    }else if(kind==='inn'||kind==='bakery'||kind==='house'){
      place('flowers',x+sign*34,y+10,1)
    }
    if(kind==='inn'||kind==='guild'){
      const u=x-sign*49,v=y>0?Math.min(y+12,gardenWalk-20):y+12
      if(!objects.some(o=>o.kind==='lantern'&&Math.abs(o.x-side*u)<25&&Math.abs(o.y-v)<36))place('lantern',u,v)
    }
  }

  function market(x,y,v){
    place('market',x,y,v)
    place('villager',x+32,y+18,2,{merchant:true})
    road(x,y+9,x,gardenWalk,21)
    road(x,gardenWalk,0,gardenWalk,urban?23:18)
  }
  if(t==='quays'){
    market(116,109,0);market(214,157,1)
    place('wagon',204,69)
    place('crates',220,85)
  }else if(city){
    market(eastMarket?89:-91,126,r%3)
  }else if(!farm&&t!=='hamlet'&&t!=='ward'&&t!=='fort'&&t!=='arts'&&t!=='garrison'&&t!=='abbey'){
    market(t==='haven'?-85:t==='borough'?85:140,t==='haven'||t==='borough'?120:111,r%3)
  }

  // A cross street reaches the next district, or ends at the last
  // turning into a building lot. Never cut the paving off in the wild.
  const cross=z.roads[0]
  const turns=z.roads.slice(1).filter(([a,b,c,d])=>b===0||d===0)
  cross[0]=adjoins(-1)?-283:Math.min(...turns.map(line=>line[0]))
  cross[2]=adjoins(1)?283:Math.max(...turns.map(line=>line[0]))
  if(!farm){
    // Trees frame vistas at the perimeter and leave the centre open.
    for(const d of [-1,1]){
      place('tree',d*243,-15,2)
      if(t!=='quays'||d<0)place('tree',d*242,183,d>0?1:3)
      if(!city)place('tree',d*94,-142,0)
      if(urban&&t!=='quays')place('tree',d*233,62,1)
    }
    if(!urban){
      place('wagon',-215,73)
      place('shroom',219,-136)
      place('shroom',-229,-92)
      place('fence',-239,97)
      place('garden',199,165)
    }
    place('angel',city?126:62,city?11:-95,r)
  }else{
    for(const d of [-1,1])for(let n=0;n<3;n++){
      const x=d*(90+64*n)
      place('fence',x,181)
      for(let q=1;q<=2;q++)place(t==='fields'?'garden':'tree',x,48+56*q,q%4)
      place('hay',x,-161)
      place('flower',x+7,85)
    }
  }

  if(!urban)place('villager',42,17,r%3)
  const homes=urban?
    [[-145,12],[224,-33],[-15,100],[102,171],[-237,-84],[115,47],[-224,177],[-125,-61],[193,98],[-44,197],[131,-160]]:
    [[0,84],[119,25],[-177,11],[32,-113],[-33,125],[205,-27]]
  const count=t==='haven'?11:city?8:urban?7:5
  homes.slice(0,count).forEach(([x,y],n)=>{
    const resident=citizen(x,y,n)
    if(!farm&&n>=(t==='garrison'?count-4:urban?count-2:count-1)){
      resident.sentry=true
      resident.duty={name:'City guard',work:'On patrol',sites:['bank','market','tower','guild','gate','chapel','inn','forge'],speed:26}
    }
    if(t==='haven'&&n===7)resident.homeY=resident.y=-27
  })

  // Use the inner lot along the south walk. Append the branch without
  // consuming random draws or changing existing town addresses.
  if(['city','village','haven','hamlet','borough','outpost'].includes(t)){
    const x=t==='borough'||eastMarket?-77:urban?78:65,y=136
    place('bank',x,y,r,{doorway:true})
    road(x,y+6,x,gardenWalk,20)
  }
}

export function paving(z,x,y){
  if(!z.roads)return 0
  const [u,v,w,h]=z.plaza
  const d=(x-u)**2/(w*w)+(y-v)**2/(h*h)
  if(d<=1)return d>.91?2:d>.85?3:d>.74?2:1
  for(const [a,b,c,e,n] of z.roads){
    if(x<Math.min(a,c)-n/2||y<Math.min(b,e)-n/2||x>Math.max(a,c)+n/2||y>Math.max(b,e)+n/2)continue
    return Math.min(Math.abs(x-a)-Math.abs(c-a),Math.abs(y-b)-Math.abs(e-b))>-1?2:1
  }
  return 0
}
