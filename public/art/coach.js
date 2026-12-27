import {actor} from './actors.js'

// A narrow travelling stall fits between the rails. Turn the whole coach at
// junctions, and advance the spokes by distance rolled rather than wall time.
const sprites=new Map()
export function coachSprite(dir,frame,realm){
  const key=realm*16+dir*4+frame
  if(sprites.has(key))return sprites.get(key)
  const side=dir===1||dir===3,forward=dir===0
  const canvas=document.createElement('canvas')
  const w=canvas.width=side?33:23,h=canvas.height=33
  const g=canvas.getContext('2d')
  g.translate(w>>1,h-1)
  if(dir===3)g.scale(-1,1)
  const box=(c,x,y,w=1,h=1)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
  const ink='#21132e',timber='#63354b',oak='#c0694c',rim='#f9b663',gold='#ffdc70'
  const cloth=['#29817f','#ae324e','#455ba8','#713d97'][realm]
  const edge=['#60dfbd','#ff7267','#93d6ff','#d78ceb'][realm]
  const bob=frame===2?1:0
  const driver=()=>g.drawImage(actor('villager',2,0,side?1:0),side?-5:-12,-33+bob)
  driver()
  const left=side?-14:-9,right=side?14:9
  box(ink,left,-13+bob,right-left+1,10)
  box(oak,left+1,-12+bob,right-left-1,7)
  box(timber,left+1,-10+bob,right-left-1,4)
  box(rim,left+2,-12+bob,right-left-3,1)
  const x=side?-6:0,y=(forward?-32:-24)+bob
  const rows=forward?11:12
  for(let row=0;row<rows;row++){
    const radius=row<4?5+row:9
    box(ink,x-radius,y+row,2*radius+1,1)
    if(row===0)continue
    for(let u=1-radius;u<radius;u++){
      const bright=row<5&&u<5
      box((u+9)%8<4?bright?'#fff2bf':'#e9a465':bright?edge:cloth,x+u,y+row)
    }
  }
  for(let i=-6;i<=6;i+=4){
    box(ink,x+i-1,y+rows,3,2)
    box(gold,x+i,y+rows)
  }
  if(forward){
    for(const u of [-9,8])box(timber,u,y+10,2,14)
    box(ink,-5,-21+bob,10,5)
    for(const u of [-3,2])box('#fff6aa',u,-20+bob,1,2)
  }
  box(ink,left,-9,right-left+1,5)
  box(oak,left+1,-8,right-left-1,2)
  box(rim,left+2,-8,right-left-3,1)
  box(gold,-1,-8,3,3)
  if(side){
    for(const cx of [-9,9]){
      for(let i=-4;i<=4;i++){
        const n=Math.round(Math.sqrt(18-i*i))
        box(ink,cx-n,i-4,2*n+1)
        if(n>2)box(oak,cx-n+1,i-4,2*n-1)
      }
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2+frame*Math.PI/8
        for(let d=1;d<=3;d++)box(timber,cx+Math.round(Math.cos(a)*d),-4+Math.round(Math.sin(a)*d))
        box(rim,cx+Math.round(Math.cos(a)*3),-4+Math.round(Math.sin(a)*3))
      }
      box(gold,cx-1,-5,2,2)
    }
  }else{
    for(const cx of [-10,8]){
      box(ink,cx,-9,3,10)
      for(let i=0;i<8;i++)box((i+(forward?-frame:frame)+4)%4?oak:rim,cx+1,-8+i)
    }
  }
  sprites.set(key,canvas)
  return canvas
}
