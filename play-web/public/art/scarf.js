// Local coordinates in the 490 × 230 window of sky at (1170,320) in
// title.webp. The painted collar stays visible under the first stitch.
const width=490,height=230

// Continue the sunset behind the two tails. Paint this layer just once.
function sunset(){
  const sky=document.createElement('canvas')
  sky.width=width;sky.height=height
  const g=sky.getContext('2d')
  const outline=[
    [58,181],[59,176],[67,171],[78,159],[93,133],[112,117],[134,108],[153,108],
    [165,113],[198,84],[218,70],[265,55],[296,55],[318,63],[340,77],[364,77],
    [386,50],[404,50],[409,55],[426,53],[440,40],[454,39],[456,51],[441,57],
    [432,69],[417,73],[406,95],[384,106],[366,110],[338,103],[313,94],[292,96],
    [254,111],[232,120],[220,151],[214,154],[224,160],[236,159],[264,139],[289,127],
    [313,128],[331,138],[338,151],[338,159],[330,159],[315,146],[296,145],
    [267,177],[239,191],[211,192],[171,175],[154,176],[133,197],[99,210],[64,206],[56,196]
  ]
  g.beginPath()
  for(const [x,y] of outline)g.lineTo(x,y)
  g.closePath()
  const dusk=g.createLinearGradient(0,45,0,211)
  const colors=['#a551ba','#b258b9','#ba56b6','#c359b0','#d05dae','#dc64aa','#ec6fa2','#fb7d97','#ff9093']
  colors.forEach((color,i)=>dusk.addColorStop(i/(colors.length-1),color))
  // Blend the sky into the painting, stopping short of the helmet and ship.
  g.fillStyle=dusk
  g.fill()
  g.save()
  g.clip(new Path2D('M52 171L150 62L454 23L488 150L340 173L260 194L142 227L58 217Z'))
  g.lineJoin='round'
  g.strokeStyle=dusk
  for(const size of [29,24,19,14,9]){
    g.lineWidth=size;g.globalAlpha=size===9?1:.32
    g.stroke()
  }
  g.restore()
  g.globalCompositeOperation='source-atop'
  // Stepped, backlit edges of the clouds running behind the fabric.
  function cloud(x,y,c,steps){
    g.fillStyle=c
    for(const [w,dy,h] of steps){g.fillRect(x,y+dy,w,h);x+=w}
  }
  cloud(318,68,'#d564ad',[[13,0,3],[10,-3,5],[15,-3,3],[20,-6,4],[13,-8,3],[31,-8,2],[12,-11,3],[21,-9,2],[27,-8,3]])
  cloud(304,93,'#d96ca8',[[14,0,2],[9,-2,3],[24,-2,2],[6,-4,4],[19,-6,4],[10,-9,6],[21,-5,2]])
  cloud(158,88,'#e774a1',[[27,0,3],[31,-4,5],[14,-7,6],[12,-9,7],[14,-5,3],[20,-6,3],[7,-9,3]])
  cloud(189,112,'#ed77a4',[[19,0,3],[22,-3,4],[9,-6,6],[18,-6,4],[12,-4,3],[15,-6,2]])
  cloud(81,139,'#f57e9f',[[22,0,3],[13,-4,6],[18,-6,6],[12,-9,7],[26,-6,3],[12,-6,2],[12,-8,2]])
  cloud(234,163,'#ff9095',[[9,0,2],[20,-3,3],[24,-8,6],[8,-10,6],[15,-12,7],[19,-14,6],[11,-10,2],[14,-14,6],[17,-13,4]])
  cloud(192,186,'#ff9693',[[15,0,2],[10,-3,4],[18,-4,4],[16,-3,3],[26,-7,3],[12,-8,4],[11,-11,3]])
  cloud(91,213,'#ffa28c',[[16,0,2],[22,-3,4],[17,-4,4],[24,-5,2],[24,-9,3]])
  cloud(55,199,'#ff9991',[[39,0,3],[9,-2,3],[26,-5,3],[16,-6,3],[34,-8,4],[25,-9,2]])
  return sky
}

// Tail cross sections at rest: distance from the left edge, center,
// half width and the fraction of the fold facing the light.
const long=[
  [39,191,7,.57],[53,191,7,.76],[68,191,10,.62],[88,190,15,.55],[110,182,17,.57],
  [142,161,17,.8],[164,142,24,.93],[188,125,28,.98],[208,109,31,.88],
  [231,92,24,.32],[255,84,23,.23],[276,79,20,.18],[301,76,15,.29],
  [322,82,10,.65],[342,91,9,.92],[362,93,12,.98],[377,85,17,.98],
  [393,74,20,.96],[410,66,10,.94],[427,61,6,.97],[443,49,5,.95],[452,45,2,.92]
]
const short=[
  [55,181,4,.5],[73,178,10,.8],[91,158,12,.72],[106,138,12,.5],
  [130,127,14,.24],[145,126,15,.2],[168,139,19,.24],[188,159,16,.18],
  [217,175,13,.4],[237,175,12,.89],[258,162,16,.97],[275,146,12,.95],
  [294,137,7,.95],[310,137,6,.8],[324,143,4,.5],[334,154,2,.55]
]
const clamp=(n,min,max)=>Math.max(min,Math.min(n,max))

// Sample a smooth strip once. The moving folds have a two-pixel grain,
// independent of the screen's resolution.
function ribbon(keys){
  const strip=[]
  for(let x=keys[0][0],i=0;x<=keys.at(-1)[0];x+=2){
    while(x>keys[i+1][0])i++
    const a=keys[i-1]||keys[i],b=keys[i],c=keys[i+1],d=keys[i+2]||c
    const span=c[0]-b[0],u=(x-b[0])/span
    const sample=k=>b[k]+(c[k]-b[k])*u*u*(3-2*u)+span*u*(1-u)*
      ((1-u)*(c[k]-a[k])/(c[0]-a[0])-u*(d[k]-b[k])/(d[0]-b[0]))
    const s=x-keys[0][0]
    strip.push({x,y:sample(1),radius:sample(2),light:sample(3),s,
      flex:Math.min(1,s/80)*(.15+s/(keys.at(-1)[0]-keys[0][0]))})
  }
  return strip
}

function flutter(g,strip,t,back){
  const gust=Math.sin(t*1.21)+.4*Math.sin(t*2.3)
  let pull=0,last
  for(const q of strip){
    // Waves travel away from the knot. The shorter, sheltered tail lags
    // the first. Keep the hem taut by drawing it in as each bend steepens.
    const phase=q.s/(back?32:41)-t*2.56+.35*gust+(back?.9:0)
    const twist=q.s/19-t*4.1+.32*gust
    const wave=Math.sin(phase)+(back?.33:.28)*Math.sin(twist)
    const y=q.y+q.flex*((back?11:17)*wave+gust*4)
    if(last){
      const rest=Math.hypot(2,q.y-last.y),bent=Math.hypot(2,y-last.center)
      pull+=clamp(rest-bent,-.65,.48)
    }
    q.center=y
    q.left=q.x+2*Math.round(pull/2)
    const fold=Math.sin(twist-.75)
    const half=q.radius*(1+q.flex*fold*.16)
    q.top=2*Math.round((y-half)/2)
    q.bottom=Math.max(q.top+4,2*Math.round((y+half)/2))
    q.turn=clamp(q.light+q.flex*(.19*fold+.14*Math.cos(phase)),.08,1)
    last=q
  }
  // Stagger the contour and fill passes so a bend never exposes a seam.
  g.fillStyle='#86172a'
  for(const q of strip)g.fillRect(q.left-(q.s?2:0),q.top-2,6,q.bottom-q.top+4)
  for(let i=0;i<strip.length;i++){
    const q=strip[i],x=q.left,w=Math.max(2,(strip[i+1]?.left??x+2)-x)
    const h=q.bottom-q.top,lit=Math.min(h,2*Math.round(h*q.turn/2))
    const edge=q.top+lit
    g.fillStyle='#c64910'
    g.fillRect(x,q.top,w,h)
    g.fillStyle=back?'#e65b0e':'#f36b07'
    g.fillRect(x,q.top,w,h-2)
    if(h-lit>10){
      g.fillStyle='#d94e04'
      g.fillRect(x,q.top,w,lit+2*Math.round((h-lit)*(.23+.09*Math.sin(q.s/15-t*3))))
    }
    g.fillStyle='#ff9c0c'
    g.fillRect(x,q.top,w,Math.min(h,lit+2))
    g.fillStyle=back?'#ffd326':'#ffce18'
    g.fillRect(x,q.top,w,lit)
    const rim=2*Math.round(lit*(.65+.29*Math.sin(q.s/26-t*2.56))*Math.min(1,q.s/65)/2)
    g.fillStyle=back?'#ffe439':'#ffe739'
    g.fillRect(x,q.top,w,rim)
    if(lit>4&&rim>2&&q.s>50){
      g.fillStyle='#fff26b'
      g.fillRect(x,q.top,w,2)
    }
    if(lit>=12&&edge<q.bottom-2){
      g.fillStyle='#ffad06'
      g.fillRect(x,edge-4,w,4)
    }
  }
}

export function titleScarf(landing){
  if(landing.querySelector('.titleWind'))return
  // Use the existing edge image or the same URL as the CSS fallback.
  // On a slow connection the scarf should never appear before its wearer.
  const art=landing.querySelector('#titleArt')||new Image()
  if(!art.src)art.src='./title.webp'
  const layer=document.createElement('div'),canvas=document.createElement('canvas')
  layer.className='titleWind'
  layer.setAttribute('aria-hidden','true')
  canvas.width=width;canvas.height=height
  const g=canvas.getContext('2d')
  if(!g)return
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let sky,front,back,frame,prev=0
  function draw(now){
    frame=requestAnimationFrame(draw)
    if(now-prev<1000/24)return
    prev=now
    g.clearRect(0,0,width,height)
    g.drawImage(sky,0,0)
    flutter(g,back,now/1000,true)
    flutter(g,front,now/1000,false)
  }
  function sync(){
    cancelAnimationFrame(frame)
    layer.hidden=reduced.matches
    if(landing.hidden||document.hidden||layer.hidden||!art.naturalWidth||!art.complete)return
    sky??=sunset()
    front??=ribbon(long)
    back??=ribbon(short)
    frame=requestAnimationFrame(draw)
  }
  layer.append(canvas)
  landing.insertBefore(layer,landing.querySelector('#embers'))
  new MutationObserver(sync).observe(landing,{attributes:true,attributeFilter:['hidden']})
  reduced.addEventListener('change',sync)
  document.addEventListener('visibilitychange',sync)
  if(!art.complete)art.addEventListener('load',sync,{once:true})
  sync()
}
