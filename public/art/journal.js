import {actor} from './actors.js'
import {scenery} from './scenery.js'
import {icon} from './icons.js'

// Small pixel landscapes for each chapter. The left edge fades behind the
// objective text, so silhouettes and the subject stay in the right half.
export function journalScene(entry,r){
  const canvas=document.createElement('canvas')
  canvas.width=176;canvas.height=72
  const g=canvas.getContext('2d')
  g.imageSmoothingEnabled=false
  const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h)}
  const sprite=(img,x,y,h)=>{
    const w=Math.round(h*img.width/img.height)
    g.drawImage(img,x-(w>>1),y-h,w,h)
  }
  const palette=[
    ['#365388','#478db2','#75c7d5','#ffe7af','#487d83','#275345','#76ae57','#233d41'],
    ['#2d1737','#7b314e','#e45146','#ffbb55','#8d3548','#421f38','#843540','#37203b'],
    ['#354881','#6579ba','#92d3ed','#fff1c3','#7a83b6','#454173','#99c4ce','#384567'],
    ['#261d48','#3c3579','#674b91','#c684ae','#5b4582','#302553','#464278','#241e45']
  ][r]
  for(let k=0;k<4;k++)box(0,k*10,176,11,palette[k])
  for(let n=0;n<42;n++)box(n*97%176,n*13%29,1,1,'#fff7c7')
  for(let y=-13;y<=13;y++){
    const a=Math.floor(Math.sqrt(169-y*y))
    box(103-a,22+y,2*a+1,1,'#fff3bc')
  }
  for(let k=0;k<2;k++)for(let x=0;x<176;x+=2){
    const y=33+7*k+6*Math.sin(x*.069+k*2)+3*Math.cos(x*.19)+1.2*Math.sin(x*.52)
    box(x,y,2,32,palette[4+k])
  }
  box(0,49,176,23,palette[6])
  for(let i=0;i<80;i++)box((i*57)%176,49+(i*i+3*i)%23,2+i%5,1,i%2?palette[5]:palette[3])
  for(const x of [42,69,157,171])sprite(scenery('tree',x%3,r,0),x,56,23+x%16)
  if(entry.picture==='letter'||entry.picture==='villager')sprite(scenery('house',0,r,0),90,55,32)
  for(let n=0;n<12;n++)box(12*n,69-(n%3),18,6,palette[7])
  const image=['crown','portal'].includes(entry.picture)?icon(entry.picture):actor(entry.picture,entry.variant??r)
  sprite(image,125,63,entry.picture==='letter'?26:entry.picture==='guardian'?54:39)
  if(entry.picture!=='hero')sprite(actor('hero',0,0,1),90,68,25)
  return canvas
}
