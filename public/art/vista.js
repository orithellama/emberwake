import {wikiArt} from '../wiki-art.js'

// Small illustrated plates for the journal and encounters. Draw on a true
// pixel grid so sprites retain their edges in both the book and the dialog.
const sets={
  watchpost:[['tree',28,78,46],['tower',85,86,79],['lantern',44,88,32],['fence',135,93,19]],
  observatory:[['tree',136,76,39],['tower',84,84,75],['statue',40,88,34],['flowers',109,91,12]],
  sanctuary:[['tree',22,81,45],['chapel',82,86,78],['angel',54,94,28],['lantern',121,92,34]],
  caravan:[['wagon',41,77,33],['wagon',101,86,49],['hay',40,91,20],['lantern',135,89,34]],
  shipwreck:[['rock',114,76,25],['ship',75,88,62],['crates',116,92,20],['ore',35,94,15]],
  graveyard:[['shrine',31,78,26],['shrine',120,81,24],['statue',79,86,56],['flowers',67,92,15],['lantern',129,94,36]],
  fair:[['awning',31,74,35],['market',94,86,60],['lantern',45,94,41],['flowers',116,94,13]],
  oasis:[['cactus',125,79,38],['well',73,86,45],['cactus',38,88,31],['rock',117,95,15]],
  camp:[['tree',113,79,56],['hero',55,90,36],['log',111,91,16],['fire',82,94,30]],
  fishing:[['tree',24,75,55],['well',109,76,31],['hero',59,90,39],['fish',109,96,18]],
  harbor:[['house',25,77,41],['ship',89,88,66],['crates',43,93,23]],
  village:[['tree',141,77,56],['house',74,86,67],['fence',28,89,18],['flowers',100,92,16]],
  city:[['house',34,77,47],['palace',89,85,81],['lantern',130,90,35]],
}
export function vista(kind,realm=0,night=false){
  const canvas=document.createElement('canvas')
  canvas.width=160;canvas.height=108;canvas.className='vista'
  canvas.setAttribute('aria-hidden','true')
  const c=canvas.getContext('2d')
  c.imageSmoothingEnabled=false
  const rect=(x,y,w,h,color)=>{
    c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
  }
  function oval(x,y,w,h,color){
    for(let row=-h;row<=h;row++){
      const span=Math.round(w*Math.sqrt(1-(row/h)**2))
      rect(x-span,y+row,2*span+1,1,color)
    }
  }
  let seed=157
  for(const ch of kind)seed=(seed*37+ch.charCodeAt(0))>>>0
  const rand=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%n
  const dark=night||['graveyard','camp','observatory','dungeon'].includes(kind)||realm===3
  const sand=kind==='oasis'||realm===1,water=['fishing','shipwreck','oasis'].includes(kind)
  const meadow=!realm&&!dark&&!sand
  const sky=meadow?['#3961a1','#519ecd','#89d6e3','#fff4c9']:dark?['#211934','#463065','#814f87','#f19694']:realm===2?
    ['#453e79','#7294c8','#75d8da','#fff4be']:['#462d61','#a85276','#fa8869','#ffd895']
  const ground=meadow?['#39704c','#80b754','#e3c080']:dark?['#392443','#5e385a','#986179']:sand?['#9f5055','#df7652','#ffbd68']:['#793453','#bd5363','#ff946e']
  const g=c.createLinearGradient(0,0,0,66)
  sky.forEach((col,i)=>g.addColorStop(i/3,col))
  rect(0,0,160,108,g)
  for(let i=0;i<60;i++){
    const x=rand(160),y=rand(44)
    rect(x,y,1,1,'#fff9cd99')
    if(i%12===0){rect(x-1,y,3,1,'#fff4c5');rect(x,y-2,1,5,'#fff4c5')}
  }
  const x=kind==='observatory'?126:32
  oval(x,28,16,16,'#ffdd9c30');oval(x,28,13,13,dark?'#a2eee3':'#ffed9b')
  oval(x,28,11,11,dark?'#ccfff2':'#fffac2')
  if(dark){oval(x-6,29,3,4,'#95d9d8');oval(x,34,3,2,'#abe4da');oval(x+5,22,3,2,'#abe4da')}
  for(let i=0;i<14;i++){
    const x=rand(172)-24,y=25+rand(27),w=6+rand(27)
    rect(x,y,w,1,meadow?'#fff6dfbd':'#ffe0be99');rect(x+4,y-2,w*.45,2,meadow?'#cee7ed88':'#f297ae66')
  }
  for(let layer=0;layer<3;layer++){
    const color=(meadow?['#589399','#387670','#275044']:dark?['#684475','#432857','#291c40']:['#b65875','#733e69','#41294e'])[layer]
    for(let x=0;x<160;x++){
      const y=48+layer*10+10*Math.cos(x*.09+layer*4)+4*Math.sin(x*.24+layer)
      rect(x,y,1,90,color)
      if(layer===2&&rand(5)===0){
        const h=3+rand(8)
        for(let i=0;i<h;i++)rect(x-(i>>2),y-h+i,1+2*(i>>2),1,color)
      }
    }
  }
  for(let i=0;i<30;i++)rect(rand(160),70+rand(7),1,1,'#ffd7a2')
  if(water)rect(0,77,160,31,dark?'#264669':'#346085')
  oval(72,107,water?86:132,35,ground[0]);oval(72,105,water?86:132,31,ground[1])
  if(water)oval(151,112,68,29,dark?'#237081':'#369fa1')
  for(let i=0;i<115;i++){
    const x=rand(160),y=78+rand(30)
    if(water&&x>100&&y>88)rect(x,y,rand(10)+2,1,'#b5f9d295')
    else if(!water||x<95)rect(x,y,rand(5)+1,1,ground[rand(3)])
  }
  if(!water){
    for(let i=0;i<26;i++)rect(77-i*1.1+Math.sin(i*.25)*7,82+i,13+i,1,ground[2])
  }
  const props=sets[kind]||[[sand?'cactus':'tree',22,84,48],[kind,83,87,70],['lantern',131,92,30]]
  for(const [key,x,y,h] of props){
    const img=wikiArt(key,realm,realm)
    const w=Math.round(img.width*h/img.height)
    oval(x,y-1,Math.max(3,Math.round(w*.41)),3,'#2b163b99')
    c.drawImage(img,x-Math.floor(w/2),y-h,w,h)
  }
  for(const side of [0,159]){
    oval(side,105,37,12,'#261831')
    for(let i=0;i<24;i++){
      const x=side+(side?-1:1)*rand(31),y=95+rand(11)
      oval(x,y,rand(6)+2,rand(5)+3,rand(2)?'#312043':'#49284d')
      if(i%3===0)rect(x,y-4,2,2,i%2?'#ffd16f':'#f48085')
    }
  }
  return canvas
}
