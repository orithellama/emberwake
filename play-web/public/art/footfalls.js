// Every imprint belongs to one boot contact. The game shifts the fx coordinates
// when crossing a cell border, so this trail is stable as the camera scrolls.
const {sin,cos,round,PI}=Math
const motion=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)')
const palettes={
  snow:['#456891','#91b7d0','#fffefa'],
  ash:['#431e3c','#844957','#ee8459'],
  sand:['#a9553e','#c67648','#ffe692'],
  mud:['#623b42','#925345','#efb775'],
  wet:['#302648','#424268','#91ddf3']
}
const dust={
  stone:['#86758e','#cabbba'],grass:['#83ab74','#eedd98'],dirt:['#cc855e','#ffd099'],
  moonstone:['#6a6fb7','#b0faff'],crystal:['#9258c9','#e9bfff'],wood:['#8d4e37','#e7a46d'],
  moss:['#537c6c','#82c3a2'],gravel:['#746379','#d8b6af']
}

function print(g,o,x,y,ink,shade,rim){
  const {dx,dy}=o
  // Round in the sprite grid, including the diagonal poses. A rotated
  // canvas rectangle would leave a different edge on each step.
  const dot=(t,d,c)=>{
    g.fillStyle=c
    g.fillRect(round(x+dx*t+dy*d),round(y+dy*t-dx*d),1,1)
  }
  const side=o.foot?1:-1
  if(o.mounted){
    for(const d of [-1,0,1]){
      dot(1,d,ink);dot(2,d,rim)
      dot(0,2*d,d?ink:shade)
      if(d)dot(-1,2*d,ink)
    }
    dot(-2,side,rim)
  }else{
    for(let j=-1;j<=1;j++){
      dot(2,j,rim)
      dot(1,j,shade)
      dot(0,j,ink)
      dot(-2,j,j===-side?shade:ink)
    }
    dot(-1,side,shade);dot(-3,side,rim)
  }
}

function ripple(g,o,x,y,f,q){
  const puddle=o.water==='puddle'
  const wake=puddle?4:o.water==='river'?13:10
  const size=2+wake*f
  const n=q===1?12:22
  for(let i=0;i<n;i++){
    const a=i*PI*2/n,s=sin(a)
    g.fillStyle=puddle?'#c3eafa':i%5?'#a1edff':'#fffef9'
    g.fillRect(round(x+cos(a)*size),round(y+s*size*.42),2,1)
  }
  if(motion?.matches)return
  for(let i=0;i<(puddle?2:q*2);i++){
    const d=i%2?-1:1
    const a=(2+f*wake)*d
    const b=(7+3*i)*f*(1-f)*(puddle?1:2)
    g.fillStyle=i%2?'#dcffff':'#92e9f8'
    g.fillRect(round(x+a*o.dy-5*f*o.dx),round(y-a*o.dx*.57-5*f*o.dy-b),1,i%2?2:1)
  }
}

export function footfalls(g,fx,ox,oy,w,h,q){
  g.save()
  for(const step of fx){
    if(!step.surface)continue
    const x=round(step.x+ox),y=round(step.y+oy)
    if(x< -22||x>w+22||y< -22||y>h+22)continue
    const f=1-step.life/step.ttl
    if(step.surface==='water'||step.water==='puddle'){
      g.globalAlpha=.91*(1-f*f)
      ripple(g,step,x,y,f,q)
      continue
    }
    const colors=palettes[step.mud?'mud':step.wet?'wet':step.surface]
    if(colors){
      g.globalAlpha=(1-f*f)*.82
      print(g,step,x,y,...colors)
    }
    const t=(step.ttl-step.life)/.36
    if(t>=1||motion?.matches||q===1&&!colors)continue
    // A short spray in the wake of the heel, even on a long-lived snow print.
    const tones=colors||dust[step.surface]||dust.gravel
    g.globalAlpha=(1-t)*(colors?.9:.62)
    const d=step.foot?1:-1
    for(let i=0;i<q+(colors?3:0);i++){
      const across=d*(2+i%3)*t*(i%2?-1:1),back=t*(4+i*1.1)
      const u=x+across*step.dy-back*step.dx
      const v=y-across*step.dx-back*step.dy-4*t*(1-t)*(2+i*.86)
      g.fillStyle=tones[tones.length-1-i%2]
      g.fillRect(round(u),round(v),i%3?1:2,1)
    }
  }
  g.restore()
}
