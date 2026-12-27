import {worlds} from './lore.js'

// Indices are permanent save addresses. Core survey planets, wrecks and
// asteroid seams are generated first, using their original random stream.
export const extent=24000
export const hubs=[
  ['Copper Ring',0,0],
  ['Cinder Watch',4450,3100],['Northlight',1600,-6500],['Keelpost',-5950,950],['Harpsail',-1900,7900],
  ['Iris Anchorage',-16600,-18200],['Daybreak',-2400,-20900],['Bellwright',16000,-15200],
  ['Sunvault',20800,-1900],['Tallow Pier',17800,16900],['Black Lantern',3600,20600],
  ['Sparrow Yard',-15900,15400],['Fallow Deep',-20800,-1100],
  ['Relay Zero',4800,-10600],
]
export const derelicts=[
  ['The Lark',0,'Nobody answer the knock. We counted twelve bunks and thirteen voices.'],
  ['Silver Widow',0,'All hands came home. Something else came with them.'],
  ['Whistler',2,'The station fell quiet. Then the hull began to whistle our call sign.'],
  ['Golden Thread',5,'A loose thread led us to the airlock. It was tied to a star.'],
  ['Wind Daughter',8,'When the sails filled with light the captain ordered us into the dark.'],
  ['The Last Arrow',11,'The compass has stopped turning. Every needle points below deck.'],
]

// Terrain family selects the surface colors and flora. The palette selects
// mountain and tree art. Each world has its own gravity, yields and survey.
export const surveys=[
  ['Coral sea',.85,'ore',0,0,'Turquoise shallows cover the western survey world. Its heavier reefs supply Tide quartz.'],
  ['Frost plain',.56,'flower',1,2,'Cold greenhouses beneath an icy ring grow Glacier stars in perpetual twilight.'],
  ['Amber waste',1.42,'wood',2,1,'Orchards survive in sheltered pockets under the desert cliffs.'],
  ['Brass caldera',1.71,'ore',2,1,'Furnace vents forge metal petals. The oldest still ring when struck.'],
  ['Opal shelf',.42,'crystal',1,2,'A thin shelf of violet ice refracts starlight into shards of aether.'],
  ['Bellwood',.92,'wood',3,0,'Timber from the singing groves chimes softly aboard passing freighters.'],
  ['Rain orchard',1.12,'flower',0,0,'Rain rises at midnight, carrying Monsoon lotus seeds up the terraces.'],
  ['Mirror fen',.76,'crystal',4,3,'Every reflection hangs a heartbeat behind. Violet crystals grow between the reeds.'],
  ['Ivory crown',.28,'ore',1,2,'Mineral spires drift in the weak gravity of the crown.'],
  ['Hollow forest',1.26,'wood',3,0,'The trunks are hollow. A distant voice reads the names of missing pilots.'],
  ['Solar salt',1.57,'crystal',5,1,'Bright salt flats store the last light of two vanished suns.'],
  ['Cinnabar delta',1.88,'ore',2,1,'Red rivers leave magnetic ore in fans along the delta.'],
  ['Lantern moor',.68,'flower',4,3,'Lanterns in the heather glow whenever mail arrives from home.'],
  ['Saffron steppe',1.05,'wood',5,0,'The timber here smells of saffron and bends like sailcloth.'],
  ['Night reef',.51,'crystal',4,3,'Starless pools hide aether spines and the fossils of enormous wings.'],
  ['Neon Meridian',.96,'crystal',4,3,'A planet of electric rain and rented memories. An outlaw transmitter under the rail line is waking the dead.'],
].map(([type,gravity,resource,family,palette,description])=>({type,gravity,resource,family,palette,description}))

export function expandSystem(bodies,seed,random){
  for(const o of bodies){
    o.sector=0
    if(o.kind==='planet')o.palette=surveys[o.index].palette
  }
  const rng=random(seed^0x416993)
  const add=(id,kind,name,x,y,r,index,sector,extra={})=>{
    const o={id,kind,name,x:Math.round(x),y:Math.round(y),r,index,sector,...extra}
    bodies.push(o)
    return o
  }
  bodies[0].tier=0
  const ports=[bodies[0]]
  // Generate the original thirteen sectors before adding fixed contacts.
  // Their saved names, orbits and mined seams depend on this exact stream.
  for(let i=1;i<13;i++){
    const [name,x,y]=hubs[i]
    const drift=()=>Math.round((rng()-.5)*700)
    ports.push(add('port'+i,'port',name,x+drift(),y+drift(),42,i,i,{tier:i<=4?1:2}))
  }
  // An orbit marker is a rendezvous point, never permission to land.
  const anchors=[[0,1500,-180],[1,640,420],[6,-645,-280],[10,500,-650]]
  anchors.forEach(([sector,x,y],index)=>{
    const port=ports[sector]
    add('realm'+index,'realm',worlds[index].name,port.x+x,port.y+y,72,index,sector)
  })
  const roots=['Orra','Merri','Pol','Zinnia','Lucen','Fen','Gale','Astrid','Vail','Syr','Karo','Auri']
  const clear=(x,y,r)=>bodies.every(o=>(x-o.x)**2+(y-o.y)**2>(o.r+r+106)**2)
  for(const port of ports.slice(1)){
    const i=port.index,index=i+2
    function orbit(radius,angle){
      return [port.x+Math.cos(angle)*radius,port.y+Math.sin(angle)*radius]
    }
    let a=rng()*6.28
    // Place the planet on a clear side of the local starport.
    if(!clear(...orbit(810,a),60))a+=Math.PI
    const name=roots.splice(Math.floor(rng()*roots.length),1)[0]+[' Prime',' Drift',' Vale',' Reach'][i%4]
    add('planet'+index,'planet',name,...orbit(810,a),54,index,i,{palette:surveys[index].palette})
    const h=derelicts.findIndex(([,sector])=>sector===i)
    if(h>=0)add('wreck'+h,'wreck',derelicts[h][0],...orbit(645,a+2.61),38,h,i)
    // A local asteroid belt plus loose drifts along the road back to the hub.
    for(let k=0;k<28;k++){
      const radius=k<22?320+rng()*1170:0
      const [x,y]=k<22?orbit(radius,a+k*2.4):
        [port.x*(k-21)/7+rng()*300-150,port.y*(k-21)/7+rng()*300-150]
      const n=90+i*45+k,r=11+Math.floor(rng()*7)
      if(!clear(x,y,r))continue
      add('rock'+n,'rock',n%9===0?'Glass seam':n%5===0?'Aether seam':'Iron drift',x,y,r,n,i)
    }
  }
  const sector=13,[name,x,y]=hubs[sector],index=15
  add('port'+sector,'port',name,x,y,42,sector,sector,{tier:2})
  add('planet'+index,'planet',surveys[index].type,x+700,y,54,index,sector,{palette:surveys[index].palette})
  for(let k=0;k<18;k++){
    const a=k*2.4,d=325+rng()*800,u=x+d*Math.cos(a),v=y+d*Math.sin(a)
    const n=90+sector*45+k
    if(clear(u,v,14))add('rock'+n,'rock',k%3?'Aether seam':'Glass seam',u,v,14,n,sector)
  }
  return bodies
}
