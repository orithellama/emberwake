import {hash,random} from '../world.js'

// Small pixel engravings for broad-scale maps. Each motif has one dark
// shadow edge so it stays readable on both the snow line and the valleys.
const ridge=[
  '       i        ',
  '      iWi       ',
  '     iWWBi      ',
  '    iWWWBBi     ',
  '   iWWLBSBBi    ',
  '   iWLWLLSBi    ',
  '  iLWLMMMSBSi   ',
  ' iLLMMSMMSSSSi  ',
  'iMMMSSMSSSDSSSi ',
  ' iiSSSSDDDDSii  ',
  '    iiiiiii     '
]
const pine=[
  '   i   ',
  '  iWi  ',
  '  iLBi ',
  ' iWLSi ',
  '  iMSi ',
  ' iMLBSi',
  'iLLMSSi',
  ' iiSSi ',
  '  iBi  '
]
const colors=[
  {i:'#304458',W:'#ecffff',B:'#aecace',L:'#90b6b9',M:'#648294',S:'#465673',D:'#39495c'},
  {i:'#475074',W:'#fffff5',B:'#bbdfef',L:'#a0bed8',M:'#7594b2',S:'#536589',D:'#404f7b'},
  {i:'#1e3e4b',W:'#a6df94',B:'#62a280',L:'#559a72',M:'#336866',S:'#2b5256'},
  {i:'#301f48',W:'#efa6e6',B:'#c67ab5',L:'#a166b7',M:'#673c75',S:'#4b305c'},
  {i:'#254e48',W:'#deef78',B:'#b7d969',L:'#94c952',M:'#559a5a',S:'#336950'}
]
const symbols=[]
function sprite(type,cluster){
  const id=type*2+Number(cluster)
  if(symbols[id])return symbols[id]
  const peak=type<=2,stamp=peak?ridge:pine
  const c=document.createElement('canvas'),g=c.getContext('2d')
  c.width=cluster?(peak?27:15):stamp[0].length
  c.height=cluster?(peak?14:12):stamp.length
  function glyph(x,y,scale){
    const w=Math.round(stamp[0].length*scale),h=Math.round(stamp.length*scale)
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const p=stamp[Math.floor(j/scale)][Math.floor(i/scale)]
      if(!p||p===' ')continue
      g.fillStyle=colors[type-1][p];g.fillRect(x+i,y+j,1,1)
    }
  }
  if(!cluster)glyph(0,0,1)
  else if(peak){
    glyph(0,4,.78);glyph(14,2,.88);glyph(7,0,1);glyph(4,7,.65)
  }else{
    glyph(0,3,.8);glyph(5,0,1);glyph(9,4,.85)
  }
  symbols[id]=c
  return c
}

function motifs(land){
  const {n,m,sheet,marks}=land
  const free=marks.slice(),w=sheet.width,h=sheet.height,out=[]
  const fits=(x,y,a,b,peak)=>{
    if(x<0||y<0||x+a>w||y+b>h)return false
    for(let j=y;j<y+b;j++)for(let i=x;i<x+a;i++){
      const kind=free[j*w+i]
      if(!kind||peak!==(kind<=2))return false
    }
    return true
  }
  for(const z of land.zones){
    const rng=random(hash(z.seed,1081))
    const x0=(z.i-land.i0)*n,y0=(z.j-land.j0)*m
    const chance=rng()
    for(let k=0;k<7;k++){
      const u=x0+Math.floor(rng()*n),v=y0+Math.floor(rng()*m)
      const type=free[v*w+u]
      if(!type)continue
      const peak=type<=2
      const small=n<=7
      if(chance>(small?(peak?.59:.18):(peak?.92:.43)))break
      const cluster=rng()<(small?.25:.7)
      const art=sprite(type,cluster)
      const a=Math.max(small?(peak?6:4):4,Math.round((cluster?1:.68)*(peak?.91:.59)*n*(.85+.32*rng())))
      const b=Math.max(3,Math.round(a*art.height/art.width))
      const x=u-Math.floor(a/2),y=v-Math.floor(b/2)
      if(!fits(x,y,a,b,peak))continue
      for(let row=y;row<y+b;row++)free.fill(0,row*w+x,row*w+x+a)
      out.push({art,x,y,a,b,alpha:peak?.89:.78})
      break
    }
  }
  return out
}

export function atlasRelief(g,land,left,top,width,height){
  const sx=width/land.sheet.width,sy=height/land.sheet.height
  if(land.pending.size||land.n*sx>145)return
  land.motifs??=motifs(land)
  const fade=Math.min(1,(145-land.n*sx)/54)
  for(const {art,x,y,a,b,alpha} of land.motifs){
    const scale=Math.min(1,46/(a*sx),36/(b*sy))
    const w=Math.round(a*sx*scale),h=Math.round(b*sy*scale)
    if(w<5||h<4)continue
    g.globalAlpha=alpha*fade
    g.drawImage(art,Math.round(left+(x+a/2)*sx-w/2),Math.round(top+(y+b/2)*sy-h/2),w,h)
  }
  g.globalAlpha=1
}
