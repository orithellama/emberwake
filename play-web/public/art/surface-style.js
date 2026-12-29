import {timberAccent,timberVariant} from '../timber.js'

// Index order follows campaign realms, then permanent survey slots. All
// colours are CSS hex so room, sprite and terrain painters can share them.
//                       roof           tree        road         shade  wall   trim   glass  glow   ink
const styles=[
  /* Bloomreach */       ['gable',     'orchard', 'brick',    '693858 b5736b ffd483 218893 fff4b4 281832'],
  /* Cinderdeep */       ['kiln',      'char',    'rivets',   '683342 ad5543 f9ab4a f84e2a fff490 24142c'],
  /* Highmere */         ['spire',     'fir',     'marble',   '35407c 6686c0 ffcf78 69cbe0 fffdec 231d45'],
  /* The Hush */         ['eclipse',   'ghost',   'runes',    '422967 865a9c f7a7df 4eb0b6 98ffed 1c1431'],
  /* Coral sea */        ['conch',     'coral',   'deck',     '215c70 379d99 ffbb73 ef715e fff1b8 1d263e'],
  /* Frost plain */      ['glass',     'frost',   'glacier',  '405780 6e99bc d3f3ff 40a9be c1fff7 18244c'],
  /* Amber waste */      ['bastion',   'date',    'pavers',   '844340 c46d41 ffce79 c43049 ffeed4 321d31'],
  /* Brass caldera */    ['engine',    'metal',   'grate',    '5b3040 b45735 ffb34c 16a6a2 fff690 261831'],
  /* Opal shelf */       ['prism',     'opal',    'rhombus',  '423483 8a79db ffc1e9 719fff d3ffff 291b46'],
  /* Bellwood */         ['pagoda',    'bell',    'weave',    '264852 247765 f8c066 db6344 fff3a7 1e2037'],
  /* Rain orchard */     ['leaf',      'orchid',  'scales',   '265864 379e66 dfed84 fe76a6 fff6cd 202040'],
  /* Mirror fen */       ['vessel',    'mirror',  'mirrors',  '483372 9656aa eef976 2bc6aa deffda 201930'],
  /* Ivory crown */      ['obelisks',  'ivory',   'star',     '4b5382 919cbc ffe4a3 618def fffffa 242349'],
  /* Hollow forest */    ['thorns',    'hollow',  'roots',    '3e3055 6c5184 deb488 3ca3a1 9dffde 1d1731'],
  /* Solar salt */       ['sun',       'salt',    'salt',     '834244 d4803f ffe480 ee402d fffff4 2a1833'],
  /* Cinnabar delta */   ['ironclad',  'copper',  'plate',    '612a43 b9423b f9a374 46bdc8 ffefa8 1f1a3c'],
  /* Lantern moor */     ['spirelets', 'lantern', 'wicks',    '39316a 714499 fc97ab ee555f fff297 211734'],
  /* Saffron steppe */   ['pavilion',  'saffron', 'cloth',    '7f3b4b cf5652 ffc949 903f79 fff7c5 361f37'],
  /* Night reef */       ['nautilus',  'abyss',   'shells',   '213166 3c508f 67f2e0 d566b9 a0fff9 17142d'],
  /* Neon Meridian */    ['spiregrid', 'synth',   'circuit',  '262253 534090 ff63ce 23efdd c5ffff 100f2c']
].map(([roof,tree,road,colors],id)=>{
  const [shade,wall,trim,glass,glow,ink]=colors.split(' ').map(v=>'#'+v)
  return {id,roof,tree,road,shade,wall,trim,glass,glow,ink}
})

export const surfaceStyle=z=>styles[Number.isInteger(z.frontier)?4+z.frontier:z.r]||styles[0]

// Bloomreach has several regional canopies of its own.
const foliage={
  forest:{glass:'#42a960',trim:'#acd879',glow:'#fff6ae',wall:'#b96054',shade:'#754059'},
  wetlands:{glass:'#4aa884',trim:'#c5e47b',glow:'#fffda4',wall:'#955457',shade:'#5e394b'},
  desert:{glass:'#e88a32',trim:'#ffba40',glow:'#fff6b4',wall:'#d06b3f',shade:'#86323a'},
  coast:{glass:'#39b494',trim:'#75dda0',glow:'#e2ffc5',wall:'#cc8769',shade:'#733456'},
  highlands:{glass:'#328b83',trim:'#75bf99',glow:'#cbeba7',wall:'#537392',shade:'#304769'},
  tundra:{glass:'#bbe8fa',trim:'#dcf6ff',glow:'#fffdf1',wall:'#7099cd',shade:'#40588b'},
  elfwood:{glass:'#b24dc0',trim:'#de7ddd',glow:'#ffb5e7',wall:'#8239a2',shade:'#502b85'},
  rainforest:{glass:'#42b765',trim:'#92cf55',glow:'#ddf786',wall:'#754459',shade:'#183b43'},
  meadow:{glass:'#79ebce',trim:'#ffcb86',glow:'#fff5b1',wall:'#ab5961',shade:'#744059'}
}
// Resolve the cut wood, chips and standing canopy from one cached palette.
// An axe animation carries the original habitat even across cell boundaries.
const woodStyles=styles.map(style=>[style])
function blendHex(from,to,f){
  const a=parseInt(from.slice(1),16),b=parseInt(to.slice(1),16)
  const mix=k=>Math.round((a>>k&255)*(1-f)+(b>>k&255)*f)
  return '#'+(mix(16)*65536+mix(8)*256+mix(0)).toString(16).padStart(6,'0')
}
export function treeColors(o,z){
  const style=surfaceStyle(z),biome=o.habitat||z.biome
  if(!style.id)return foliage[biome]||foliage.meadow
  const variant=timberVariant(style.id,biome,o.v)
  const cached=woodStyles[style.id]
  if(cached[variant])return cached[variant]
  const accent=timberAccent(style.id,biome,o.v)
  const wall=blendHex(style.shade,accent,.38),glass=blendHex(accent,'#fffdec',.38)
  const glow=blendHex(accent,'#fffdec',.8)
  const leaves=[style.ink,style.shade,wall,blendHex(style.shade,accent,.68),accent,glass,
    blendHex(accent,'#fffdec',.59),glow]
  return cached[variant]={...style,variant,accent,trim:accent,wall,glass,glow,leaves}
}
