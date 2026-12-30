// Lift sprites from the illustration once, keeping the original pixel
// clusters and palette. Only the moving wisps need to be composited.
const unit=v=>Math.max(0,Math.min(1,v))
const warm=(r,g,b)=>unit((r-207)/24)*unit((r-b-30)/25)
const mist=(r,g,b)=>unit((g-93)/14)*unit((b-184)/15)*unit((r-g-20)/13)
const violet=(r,g,b)=>unit((b-65)/13)*unit((100-b)/13)*unit((27-g)/7)

function wisp(art,x,y,w,h,color){
  const sprite=document.createElement('canvas')
  sprite.width=w;sprite.height=h
  const g=sprite.getContext('2d',{willReadFrequently:true})
  g.drawImage(art,x,y,w,h,0,0,w,h)
  const pixels=g.getImageData(0,0,w,h),data=pixels.data
  for(let j=0;j<h;j++){
    const fade=unit((h-j-1)/(h*.36))*unit(j/7)
    for(let i=0;i<w;i++){
      const k=4*(w*j+i)
      const edge=unit(Math.min(i,w-1-i)/(w*.16))
      data[k+3]=255*color(data[k],data[k+1],data[k+2])*edge*fade
    }
  }
  g.putImageData(pixels,0,0)
  return sprite
}

// Fresh billows form upwind and disperse as they rise. Overlap successive
// crests so the cloud bank never moves backwards or jumps to its start.
function bank(surface,x,y,w,h){
  const g=surface('titleClouds',x,y,w,h)
  g.translate(-x,-y)
  g.imageSmoothingEnabled=false
  const currents=[]
  const drift=(sprite,left,top,speed,lift,span,phase,opacity,scale=1)=>{
    currents.push(t=>{
      const age=(phase+t*speed/span)%1
      for(let i=0;i<2;i++){
        const a=(age+i*.5)%1,rise=Math.sin(Math.PI*a)**2
        const size=i?scale*.79:scale
        const offset=(scale-size)*sprite.width/2
        g.globalAlpha=opacity*Math.min(1,rise*2.6)
        g.drawImage(sprite,Math.round(left+offset+span*(a-.5)),Math.round(top-lift*(i?.68:1)*rise),
          Math.round(sprite.width*size),Math.round(sprite.height*size))
      }
    })
  }
  return {drift,draw(t){
    g.clearRect(x,y,w,h)
    for(const current of currents)current(t)
  }}
}

export function clouds(surface,art){
  const sunset=bank(surface,1090,151,582,248)
  const valley=bank(surface,427,650,427,230)
  const night=bank(surface,0,0,660,289)

  const peach=wisp(art,1202,262,206,115,warm)
  const rose=wisp(art,1380,241,146,100,warm)
  const gold=wisp(art,1500,178,172,130,warm)
  const streak=wisp(art,1305,331,230,44,warm)
  sunset.drift(peach,1225,276,3.3,23,79,.38,1,.88)
  sunset.drift(rose,1347,292,3.7,30,75,.12,.99,.86)
  sunset.drift(gold,1500,201,3.5,34,82,.73,1)
  sunset.drift(rose,1135,355,4.7,11,67,.67,.96,.51)
  sunset.drift(streak,1282,347,6.5,15,97,.04,.95)
  sunset.drift(peach,1510,267,5.2,21,104,.53,.99,.86)

  const spray=wisp(art,600,667,76,42,mist)
  const lilac=wisp(art,646,778,157,64,mist)
  valley.drift(spray,542,677,5,9,63,.18,.72,.88)
  valley.drift(spray,594,671,4,12,54,.77,.94)
  valley.drift(lilac,659,692,4.8,10,56,.32,.77,.54)
  valley.drift(spray,695,697,6,12,53,.57,.75,.72)
  valley.drift(spray,490,812,7.4,11,86,.32,.8,1.08)
  valley.drift(spray,545,830,7.8,9,86,.23,.67)
  valley.drift(lilac,597,803,6.8,15,80,.74,.89,.95)
  valley.drift(lilac,655,788,6.3,17,78,.11,.92)

  const dusk=wisp(art,134,0,415,153,violet)
  night.drift(dusk,144,-5,3,8,158,.49,.9)
  night.drift(dusk,-94,127,4.7,9,150,.22,.76)
  let prev=-1
  return t=>{
    if(t-prev<.095)return
    prev=t
    sunset.draw(t);valley.draw(t);night.draw(t)
  }
}
