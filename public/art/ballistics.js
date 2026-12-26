// Draw at the simulation's actual impact point. Keep the trail short so
// the moving head of a shot stays readable on the phone-sized canvas.
export function projectile(rect,glow,f,x,y,t){
  const {tool,element,color,special,art}=f.shot
  const {dx,dy}=f,light='#fffadc'
  const dot=(u,v,n,c)=>rect(x+dx*u-dy*v-n/2,y+dy*u+dx*v-n/2,n,n,c)
  const pulse=t*28
  if(tool==='gun'){
    const rail=art.id==='rifle'
    const tint=rail?'#b8faff':color
    glow(x,y,rail?16:10,tint+'ac')
    for(let i=rail?19:8;i>=0;i--)dot(-i,0,i<4?3:2,i<4?light:tint)
    if(art.id==='scattergun')for(const side of [-1,1])dot(-4,side*4,2,light)
    if(special||rail)for(const side of [-1,1])dot(-10,side*2,2,tint)
    return
  }
  if(tool==='bow'){
    const bolt=art.id==='crossbow'
    for(let i=0;i<13;i++)dot(-i,0,2,i<4?light:'#905769')
    for(const side of [-1,1]){
      dot(-2,side,2,light)
      dot(-11,side*2,2,bolt?'#ff8e63':color)
    }
    if(!bolt||special)glow(x,y,12,color+'ad')
    return
  }

  glow(x,y,special?21:15,color+'bc')
  const wave=element==='firewave'||element==='air'
  const flame=['hell','fire','firewave'].includes(element)
  const shard=element==='ice'||element==='frost'
  for(let i=12;i>0;i--){
    const drift=Math.sin(pulse+i*.85)*i*.27
    if(shard)dot(-i,0,i<7?3:2,i%2?light:color)
    else if(element==='earth')dot(-i,i%3-1,i<6?4:2,i%2?'#a56b51':color)
    else if(element==='spark')dot(-i*1.6,Math.round(drift),2,i%3?color:light)
    else dot(-i,drift,i<6?4:2,flame&&i%3?'#ffc04e':color)
    if(wave)for(const side of [-1,1])dot(-i*i*.06,side*i,3,i%4?color:light)
  }
  if(element==='heaven'||element==='death'||special){
    for(let i=0;i<6;i++)dot(6*Math.cos(pulse/3+i),6*Math.sin(pulse/3+i),2,i%2?color:light)
  }
  dot(0,0,special?8:6,color)
  dot(1,0,3,light)
}
