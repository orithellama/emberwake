// Pixel rings are drawn under the actor and behind danger telegraphs.
const tau=Math.PI*2
export function sealCircle(ctx,boss,x,y,t){
  const color=boss.profile.color
  ctx.save()
  for(let k=0;k<2;k++){
    const r=(boss.sealed?33:23)+k*4+Math.sin(t*4)
    ctx.fillStyle=color
    ctx.globalAlpha=(boss.sealed?.92:.48)-k*.12
    for(let i=0;i<96;i++){
      if((i+4*k)%16<3)continue
      const a=i*tau/96+(k?-t:t)*.38
      ctx.fillRect(Math.round(x+r*Math.cos(a)),Math.round(y+r*.48*Math.sin(a)),2,1)
    }
  }
  ctx.restore()
}
export function courtAura(rect,glow,boss,x,y,t){
  const cold=boss.frostUntil>t
  const color=cold?'#84edff':boss.profile.color
  if(cold)glow(x,y-17,31,'#41c8ff94')
  for(let n=0;n<boss.seals;n++){
    const a=t*1.44+tau*n/boss.seals
    const u=x+Math.cos(a)*32,v=y-35+Math.sin(a)*11
    if(boss.sealed)glow(u,v,12,color+'ab')
    for(let j=-4;j<=4;j++){
      const d=4-Math.abs(j)
      rect(u-d,v+j,2*d+1,1,'#301b40')
      if(d)rect(u-d+1,v+j,2*d-1,1,color)
    }
    rect(u-1,v-2,2,3,boss.sealed?'#fff7c1':'#592951')
  }
}
export function relicBurst(rect,glow,o,x,y,t){
  const id=o.sigil,c=o.color
  const r=Math.sin(t*Math.PI)
  glow(x,y-7,25*r+1,c+'96')
  if(id===9||id===11||id===10){
    for(let k=0;k<3;k++){
      const a=k*tau/3+t*6
      const u=x+Math.cos(a)*(32-29*t),v=y-10-14*t+Math.sin(a)*13
      for(let j=6;j>=0;j--)rect(u-Math.sin(a)*j,v+j,Math.max(1,5-j),2,c)
      rect(u-2,v-2,6,5,c);rect(u,v,1,2,'#291938');rect(u+2,v,1,2,'#291938')
    }
  }else if(id===8||id===5||id===0){
    for(let i=0;i<3;i++){
      const u=x+(i-1)*11
      for(let j=0;j<40*r;j++){
        const bend=id===0?5*Math.sin(j*.5+i):id===5?j*.34:0
        rect(u+bend,y-2*j,3,2,c)
        rect(u+bend+1,y-2*j,1,2,'#fffcdc')
      }
    }
  }else{
    for(let i=0;i<11;i++){
      const a=i*tau/11+id
      const u=x+Math.cos(a)*22*t,v=y+Math.sin(a)*12*t
      for(let j=0;j<14*r;j++){
        const d=(id===1||id===12?1.2:.46)*j
        rect(u+Math.cos(a)*d,v-2*j,2,2,j<6?'#fff7da':c)
      }
    }
  }
}
