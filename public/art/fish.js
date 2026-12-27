import {grid,inks,ink,ivory,gold,steel,teal} from './gear.js'
import {fishGuide,shoals} from '../fish-species.js'

const {sin,cos,abs,round,floor,sqrt}=Math

export function fishSprite(n){
  const {p,b,l,o,star,jewel,disc,finish}=grid()
  if(n<16){
    const m=inks[[2,6,1,7,3,4,5,10,8,2,8,10,9,11,9,11][n]]
    const fin=[inks[4],inks[2],steel,teal][floor(n/4)]
    const a=[10,13,12,16,11,12,16,16,10,13,14,16,11,13,12,16][n]
    const d=[5,8,8,6,7,10,4,5,5,7,14,8,5,8,10,4][n]
    const eel=n===6||n===15,ray=n===10
    for(const k of [-1,1]){
      const x=19+a
      l(x-2,24,42,24+k*(n===2?14:7),fin[2],2)
      l(x-2,24,43,24+k*5,fin[4])
      if(n===2)l(39,24+10*k,45,24+12*k,fin[4])
      if(ray)l(16,24,25,24+k*18,teal[3],2)
    }
    for(let i=0;i<13;i++){
      const t=round(sin(i/13*Math.PI)*4)
      b(14+i,23-d-t,1,t+4,fin[i%3===0?2:4])
    }
    for(let i=-a;i<=a;i++){
      const x=20+i,y=24+(eel?round(4*sin(i*.27)):0)
      const span=round(d*sqrt(1-(i/a)**2)*(1-.3*i/a))
      for(let j=-span;j<=span;j++){
        const shade=j===-span?5:j<0?3:j>span*.6?4:2
        p(x,y+j,m[shade])
        if((i*3+j*5+n)%9===0&&abs(j)<span-2)p(x,y+j,m[shade+1])
      }
      if(n===15&&i%2)p(x,y-span,ivory)
    }
    if(!ray){
      o(10,24,5,d-1,m[3]);b(5,26,6,1,m[1])
      o(11,22,3,3,ivory);o(10,22,2,2,ink);p(10,21,ivory)
      l(18,25,24,29,fin[2],2);l(18,24,24,28,fin[4])
    }else{
      for(const k of [-1,1])o(12,24+k*4,2,2,ink)
    }
    if(n===9){o(16,9,8,3,gold[4]);o(16,9,6,1,0)}
    if(n===14){l(15,16,11,7,m[4]);l(11,7,5,11,m[4]);disc(5,12,3,gold);star(5,12,2,ivory)}
    if(n===3){b(2,27,9,6,ivory);l(2,27,6,30,inks[1][3]);l(10,27,6,30,inks[1][3])}
    if(n===7||n===14)for(let x=6;x<12;x+=2)b(x,26,1,2,ivory)
    if(n===11)for(let i=0;i<5;i++)jewel(16+i*4,16+i,2,4,gold)
    if(n===12||n===5)star(38,13,3,gold[4])
    if(n===1||n===13||n===2)for(let i=0;i<3;i++)l(20+5*i,19,17+i*5,23,m[1],1)
  }else{
    const [name]=fishGuide[n],group=shoals[floor(n/4)],rank=n%4
    const hue=inks[group.color],fin=inks[(n+rank+group.color+1)%inks.length]
    const ray=/ray|skate/.test(name),eel=/eel|oarfish|pipefish/.test(name)
    const puffer=/puff|orb|bubble/.test(name),angler=/angler|lantern/.test(name)
    const radius=puffer?13:eel?3:ray?6:5+(n+rank)%5,span=puffer?12:eel?18:14+rank
    const spine=x=>24+(eel?round(5*sin(x*.21)):0)
    const fork=rank===3?13:6+n%5
    for(const sign of [1,-1]){
      const tip=spine(span)
      l(18+span,tip,44,tip+sign*fork,fin[1],2)
      l(18+span,tip,44,tip+sign*fork,fin[4])
      l(20+span,tip,44,tip+sign*(fork-4),fin[3])
      if(ray)for(let x=8;x<=33;x++){
        const height=round(18*(1-abs(x-21)/13))
        l(x,24,x,24+sign*height,fin[x%3===0?3:2])
        p(x,24+sign*height,fin[5])
      }
    }
    if(!ray&&!eel)for(let j=0;j<12;j++){
      const x=j+16,y=24-radius
      l(x,y+3,x+2,y-2-(j%3===0?3:0),fin[j%2?2:4])
    }
    for(let x=-span;x<=span;x++){
      const y=spine(x),h=round(radius*sqrt(1-(x/span)**2)*(1-.24*x/span))
      for(let z=-h;z<=h;z++){
        const stripe=(x+30+floor(z/3))%(4+rank)===0&&x>-3
        const spot=(x*5+z*3+n)%13===0
        const color=z===-h?hue[5]:z===h?hue[1]:stripe?fin[3]:spot?hue[4]:hue[z>h*.4?4:z<0?3:2]
        p(x+20,y+z,color)
      }
      if(puffer&&x%3===0)for(const sign of [-1,1])l(x+20,y+sign*h,x+20+Math.sign(x),y+sign*(h+3),fin[4])
    }
    const ex=24-span,ey=spine(ex-20)-1
    for(const offset of ray?[-2,4]:[0]){
      o(ex,ey+offset,3,3,ivory);o(ex-1,ey+offset,2,2,ink);p(ex-1,ey+offset-1,ivory)
    }
    if(!ray&&!eel){
      b(ex-4,ey+4,4,1,hue[1])
      l(19,26,24,31,fin[2],2);l(19,25,24,30,fin[4])
    }
    if(angler){l(15,16,11,7,fin[4]);l(11,7,5,11,fin[4]);disc(5,12,3,gold);star(5,12,2,ivory)}
    if(rank===3)for(let x=0;x<3;x++)star(29+x*6,7+(n+x*3)%6,x===1?3:1,gold[4])
  }
  return finish()
}
