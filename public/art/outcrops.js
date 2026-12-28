// Local strata, crust and tiny stones rather than identical rock piles.
const deposits={
  meadow:['#31263f','#553b57','#805668','#b16c77','#e8a381','#fed798'],
  forest:['#21283d','#394157','#536273','#778991','#a6bbaf','#d3dbb4'],
  wetlands:['#232b47','#374455','#416771','#5b8a88','#7bbda4','#d4e59e'],
  coast:['#342e46','#4a4c69','#6a7593','#94a8bb','#c7dbd9','#fff4d8'],
  desert:['#592d45','#833e46','#ad5441','#d67846','#efa75e','#ffe19a'],
  rainforest:['#1f2743','#31384d','#3b5361','#578479','#95ae87','#c8d99a'],
  elfwood:['#291e46','#4a305d','#67427d','#945b92','#ba80c2','#f2b7da'],
  highlands:['#29264a','#433b60','#615779','#867d98','#acaabd','#ece1d9'],
  tundra:['#232745','#39385a','#49597f','#6d92b3','#accfe2','#fffdfa']
}
export function outcrop(g,style,habitat,v,rand){
  const {box:b,poly:p,line:l}=g
  const {id,ink,shade,wall,trim,glow,glass}=style
  const [a,c,d,e,f,h]=id?[ink,shade,wall,glass,trim,glow]:deposits[habitat]||deposits.meadow
  const x=v%2?12:18,y=16
  const r=8+rand(2),top=2+rand(4),lip=top+3
  function stone(x,y,r,t){
    const s=Math.floor(r*.6),u=t+Math.floor((y-t)*.4)
    p(a,x-r,y-2,x-r+1,u,x-s,t+1,x+1,t,x+s,t+1,x+r,u+1,x+r,y-3,x+3,y,x-3,y)
    p(c,x-r+1,y-2,x-r+2,u,x-s,t+1,x+s,t+2,x+r-1,u+1,x+r-1,y-3,x+3,y-1,x-3,y-1)
    p(d,x-r+1,y-3,x-r+2,u,x-s,t+1,x+1,t+1,x+2,u,x-1,y-3,x-s,y-2)
    p(e,x-r+2,u,x-s,t+1,x+1,t+1,x+s,t+2,x+3,u+1,x-3,u+1)
    p(f,x-r+2,u,x-s,t+1,x+2,t+1,x-1,u,x-3,u)
    l(h,x-r+2,u,x-s,t+1,x-1,t+1)
    l(d,x+s,t+2,x+r-1,u+1,x+r-1,y-5)
    l(c,x-3,u+2,x-1,u+2,x+1,u,x+2,t+2)
    b(f,x-4,u+3,2);b(e,x-3,y-3);b(d,x+3,y-4,2)
  }
  const mount=v%2?22:8
  if(v<2)stone(mount,15,6,5+v)
  stone(x,y,r,top)
  if(v>=2)stone(mount,16,6,9-v)
  for(let i=0;i<4;i++){
    const u=3+7*i+rand(3),k=14+rand(3)
    p(a,u-2,k,u,k-2,u+2,k-1,u+2,k+1,u-2,k+1)
    b(d,u-1,k-1,3,2);b(f,u-1,k-1,2);b(c,u+1,k)
  }
  if(id===19){
    l(a,x-5,lip+4,x-1,lip+4,x+2,lip+1,x+4,lip+1)
    l(glass,x-5,lip+3,x-1,lip+3,x+2,lip,x+4,lip)
    b(trim,x-4,lip+3,2)
  }else if((!id&&habitat==='tundra')||id===5){
    p(f,x-r,lip+2,x-5,top,x+2,top-1,x+6,top+1,x+8,lip+2,x+2,lip+2,x-1,lip+4,x-5,lip+3)
    p(h,x-r+1,lip+2,x-5,top,x+2,top-1,x+6,top+1,x+2,lip,x-1,lip+2,x-4,lip+1)
    b(h,mount-4,10,6,2);b(f,mount-3,12,3)
  }else if(!id&&['forest','wetlands','rainforest','meadow'].includes(habitat)){
    for(const [u,k] of [[x-6,lip+1],[x-4,lip],[x-1,lip],[mount-3,12],[mount,11]]){
      b('#254551',u-1,k,4,2);b('#487758',u-1,k-1,3,2)
      b('#81b65a',u-1,k-1,2);b('#c7df84',u,k-2)
      if(rand(3)===0)b('#487758',u,k,1,4)
    }
  }else if(id===4||id===18){
    for(const i of [-1,0,1]){
      const u=mount+3*i,k=8+rand(4)
      l(ink,mount,14,u,k-2);l(glass,mount+1,14,u+1,k-2)
      b(trim,u,k-3,2,2);b(glow,u,k-3)
    }
  }
}
