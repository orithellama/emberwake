// Bottom-center anchors align the base of each sprite with its collision
// footprint. Four shared frames animate signals, flags and campfires.
const cache=new Map()
const ink='#20192f',slate='#48405d',stone='#776b86',rim='#cdc9ce',snow='#fff3d5',
  bark='#522e37',wood='#984a39',oak='#d98a4e',sand='#ffc682',gold='#ffcc43',
  red='#d43f42',ember='#ff7c42',sea='#33988e',mint='#72ffe3'
const flags=['#ad2643','#a73422','#753983','#8d274e']
export function raidSprite(o,r,f){
  const art=o.siteArt,lit=o.lit,frame=Math.floor(f||0)&3
  const key=[art,r,o.slot,lit,frame].join('/')
  if(cache.has(key))return cache.get(key)
  const wide=['tent','wharf','crypt'].includes(art)
  const c=document.createElement('canvas')
  c.width=wide?75:49
  c.height=art==='lighthouse'?78:art==='wharf'||art==='mast'?68:49
  const g=c.getContext('2d')
  g.translate(c.width>>1,c.height)
  const fill=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x|0,y|0,w,h)}
  const box=(x,y,w,h,color,hi)=>{
    fill(x,y,w,h,ink);fill(x+1,y+1,w-2,h-2,color)
    if(hi)fill(x+1,y+1,w-3,2,hi)
  }
  const flag=(x,y)=>{
    box(x,y,4,29,wood,oak)
    for(let k=0;k<10;k++)fill(x+3+k*2,y+2+((k+frame)%6<3?0:2),2,12-(k>7?k-7:0),k<5?ink:slate)
    fill(x+7,y+5,7,6,snow);fill(x+8,y+7,2,2,ink);fill(x+12,y+7,2,2,ink)
    fill(x+9,y+10,4,3,rim)
  }
  const flame=(x,y)=>{
    for(let k=-2;k<3;k++){
      const h=6+((k+3+frame)*7)%9
      fill(x+3*k,y-h,3,h,red);fill(x+3*k,y-h+3,3,h-3,ember)
    }
    fill(x-3,y-7-frame,6,8,gold);fill(x-2,y-5,3,5,snow)
  }
  const arch=(x,y,w,h,color,hi)=>{
    for(let n=0;n<4;n++)fill(x+n*2,y-n*2,w-n*4,h+n*2,ink)
    for(let n=0;n<4;n++)fill(x+n*2+2,y-n*2+2,w-n*4-4,h+n*2-4,color)
    fill(x+6,y-5,w-12,2,hi)
  }
  const shadow=wide?33:15
  fill(-shadow,-7,shadow*2,6,'#21142f66')
  if(art==='tent'){
    box(-28,-17,57,14,bark,wood)
    for(let i=0;i<14;i++){
      const w=5+i*2
      fill(-w-2,-36+i*2,2*w+4,4,ink)
      fill(-w,-35+i*2,w,3,flags[r]);fill(0,-35+i*2,w,3,red)
      fill(-w+1,-35+i*2,3,3,ember)
      if(i>=5)fill(5-(i-5),-34+i*2,2*(i-5)+1,5,ink)
    }
    for(const d of [-1,1]){
      for(let i=0;i<16;i++)fill(d*(17+i),-20+i,2,2,sand)
      box(32*d-2,-12,4,11,bark,oak)
    }
    box(-6,-42,13,6,wood,sand)
    if(lit)fill(1,-14,9,7,slate)
    else box(1,-12,10,7,oak,gold)
  }else if(art==='wharf'){
    for(const x of [-25,-1,21])box(x,-23,6,22,bark,oak)
    box(-28,-39,56,31,wood,oak)
    for(let i=0;i<6;i++)fill(-26,-34+i*4,52,1,bark)
    for(let i=0;i<8;i++){
      const w=14+i*3
      box(-w,-54+i*2,w*2,5,i%2?sea:slate,i%2?mint:stone)
    }
    arch(-8,-26,16,18,ink,wood)
    for(const x of [-21,12]){
      box(x,-29,10,12,lit?slate:gold,sand)
      fill(x+4,-27,2,9,wood)
    }
    box(-32,-11,64,5,bark,oak)
    flag(-19,-68)
  }else if(art==='mast'){
    flag(-3,-62)
    box(-3,-40,5,35,wood,oak)
    for(let k=0;k<7;k++)fill(-19+k,-34+3*k,17-k,3,k%2?sand:snow)
    for(let n=0;n<4;n++)box(-22+n*3,-15+n*3,44-n*6,6,bark,oak)
  }else if(art==='campfire'){
    for(let k=-2;k<3;k++)box(k*6-4,-10+Math.abs(k),10,8,stone,rim)
    flame(0,-8)
  }else if(art==='grave'||art==='crypt'){
    const w=art==='grave'?13:25
    arch(-w,-31,w*2,27,stone,rim)
    box(-w-4,-9,w*2+8,7,slate,rim)
    if(art==='crypt'){
      arch(-12,-23,24,15,ink,slate)
      if(!lit)for(let i=-8;i<=8;i+=4)fill(i,-24,2,16,oak)
      for(const d of [-1,1])box(w*d-4,-30,8,23,slate,stone)
    }else{
      fill(-2,-29,4,17,lit?mint:ink)
      fill(-7,-24,14,4,lit?snow:ink)
      for(let i=0;i<=o.slot;i++)fill(-1-o.slot*3+i*6,-8,3,3,lit?mint:gold)
      if(lit)fill(-2,-44+frame,4,4,mint)
    }
  }else if(art==='lighthouse'||art==='beacon'){
    const high=art==='lighthouse',rise=high?8:3
    for(let k=0;k<rise;k++){
      const w=rise+8-k
      box(-w,-10-k*6,w*2,8,high?(k%4<2?snow:red):stone,high?(k%4<2?rim:ember):rim)
    }
    const y=-rise*6-19
    box(-11,y,22,17,lit?gold:slate,lit?snow:stone)
    for(const x of [-6,4])fill(x,y+1,2,14,ink)
    box(-14,y+13,28,5,bark,sand)
    for(let k=0;k<5;k++)fill(-14+k*2,y-k*2,28-k*4,2,k%2?red:flags[r])
    if(lit&&!high)flame(0,y+6)
    if(high)arch(-6,-15,12,13,ink,wood)
  }else{
    box(-18,-23,36,20,wood,sand)
    box(-18,lit?-30:-24,36,lit?10:12,bark,oak)
    if(lit)fill(-16,-18,32,5,ink)
    for(const x of [-14,10])fill(x,-21,4,16,gold)
    box(-5,-18,10,11,lit?stone:gold,snow)
    fill(-1,-15,3,5,ink)
  }
  cache.set(key,c)
  return c
}
