import {worlds} from './lore.js'
import {surveys} from './starfields.js'

// Origin never depends on which four palettes happen to be in use.
const entries=[
  ['sunamber','Orchard amber','tree',4,'#f6aa34','sap'],
  ['slaglace','Slag lace','ore',6,'#fb603c','ore'],
  ['skythread','Sky silk','tree',7,'#8ee8ff','fiber'],
  ['eclipsestone','Eclipse stone','ore',9,'#b476fe','gem'],
  ['reefpearl','Reef pearl','ore',6,'#74f6da','pearl'],
  ['rimefiber','Rime flax','tree',5,'#adecff','fiber'],
  ['warmica','War mica','ore',7,'#ff975f','ore'],
  ['bellbrass','Bell brass','ore',7,'#eb9743','ingot'],
  ['violetopal','Violet opal','ore',8,'#c090ff','gem'],
  ['chimebark','Chime bark','tree',5,'#9bd647','fiber'],
  ['rainresin','Rain resin','tree',5,'#4dd699','sap'],
  ['fenopal','Vapour opal','ore',8,'#c1f150','gem'],
  ['floatore','Floatstone','ore',7,'#b9dcff','ore'],
  ['hushwood','Hushwood','tree',7,'#9880f4','fiber'],
  ['sunsulfur','Solar sulfur','ore',8,'#ffd456','ore'],
  ['redsteel','Delta steel','ore',8,'#f5745c','ingot'],
  ['ghostwax','Ghost wax','tree',7,'#d079ee','sap'],
  ['saffronsilk','Saffron silk','tree',6,'#ffbf45','fiber'],
  ['abysspearl','Abyss pearl','ore',10,'#6365e4','pearl'],
  ['phasewire','Phase wire','ore',9,'#ff52be','fiber']
].map(([id,name,node,base,color,shape],index)=>{
  const origin=index<4?worlds[index].name:surveys[index-4].type
  const source='Refine '+(node==='tree'?'timber':'ore')+' from '+origin+' in your backpack or buy at its market.'
  return {id,index,name,node,base,color,shape,origin,source}
})
export const cargo=Object.fromEntries(entries.map(item=>[item.id,item]))
export const localCargo=s=>entries[Number.isInteger(s.frontier)?s.frontier+4:s.r]
export function initCargo(s){
  for(const {id} of entries){
    const n=s.bag[id]
    s.bag[id]=Number.isSafeInteger(n)&&n>=0&&n<=1e9?n:0
  }
}
const shapes={
  bloom:['   ## ## ','  #wh#mc#',' ##hmhcs#','#wmggmc# ','#mcggch# ',' ##cs#s# ','#hc##c#  ',' ##sc#   ','   ##    '],
  cap:['   ###   ','  #hwm#  ',' #hmccm# ','#wmccswm#','#ccssscc#',' ###gg## ','   #wg#  ','   #gg#  ','    ##   '],
  fruit:['   # ##  ','    #g#  ','  ###g## ',' #hm#msc#','#whcccss#','#mccscs# ',' #csss#  ','  ####   '],
  ore:['    ##   ','   #ww#  ','  #whmc# ',' ##hccs# ','#whc#ss##','#hmc#hcc#','#css#css#',' ####### '],
  gem:['    #    ','   #w#   ','  #whc#  ',' #whmcs# ','#hhhmcss#',' #mmcss# ','  #css#  ','   #s#   ','    #    '],
  fiber:['      ## ','    ##wh#','  ##whmc#',' #whmccs#','#hmggcs# ','#mcsgg#  ','#csss#   ',' ####    '],
  pearl:['   ###   ','  #hhh#  ',' #hwmcc# ',' #hmccs# ',' #cccss# ','#g#sss#g#','#sg###gs#',' #sgggs# ','  #####  '],
  ingot:['    #### ','   #hhmh#','  #hhmcc#',' #hhmccs#','#whmccss#','#hhccss# ','#ccsss#  ',' #####   '],
  sap:['    ##   ','   #hc#  ','   #mc#  ','  #hmcs# ',' #whmcc# ',' #hmccss#',' #cccsss#','  #mcss# ','   ####  ']
}
export function cargoArt(id,source=cargo){
  const {color,shape}=source[id]
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=20
  const g=canvas.getContext('2d'),v=parseInt(color.slice(1),16)
  const shade=(k,b=0)=>'rgb('+[16,8,0].map(n=>Math.round(((v>>n)&255)*k+b)).join(',')+')'
  const ink={'#':'#24152e',w:'#fff7e4',h:shade(.52,120),m:color,c:shade(.8),s:shade(.5),g:'#ffd584'}
  if(shape==='timber'){
    // End grain, side-lit bark, split branch and a bud in the species tint.
    const log=[
      '             ###','           ##whh##','         ##hhmmmch#',
      '    ##  #whhmmcccs#','   #hm##hmmccmcccs#','   #cm#hmchmcccss#',
      '    #hmmccmcccsss#','    #mmchmccsscs#','   ######ccscsc#',
      '  #wggghh#scss#',' #wgghgggh#sc#',' #ghssshgg#s#',
      ' #ghsgshgh##',' #ghhgshgh#','  #ghhhgg#','   ######'
    ]
    log.forEach((row,y)=>[...row].forEach((c,x)=>{
      if(ink[c]){g.fillStyle=ink[c];g.fillRect(x,2+y,1,1)}
    }))
    return canvas
  }
  shapes[shape].forEach((row,y)=>[...row].forEach((c,x)=>{
    if(ink[c]){g.fillStyle=ink[c];g.fillRect(1+x*2,1+y*2,2,2)}
  }))
  return canvas
}
