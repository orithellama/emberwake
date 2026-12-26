import {W,H} from '../world.js'
import {wards} from '../districts.js'

const {abs,min,max,sin,round,sqrt}=Math
const wild=new Set(['meadow','forest','desert','wetlands','highlands','coast','badlands','tundra'])
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const stride=2*H

// Rivers follow an unbroken centreline through the world. One cross section
// per lattice column defines *both* banks. No road, bridge or land mask can
// cut a hole in the channel. Near towns the valley narrows between districts.
export function watershed(seed,site,hash,noise){
  const columns=new Map()
  function course(x,band){
    const id=band*4294967296+x
    if(columns.has(id))return columns.get(id)
    const row=band*2,axis=row*H-H/2
    const i=round(x/W)
    let freedom=1,estuary=1,shift=0,city=0
    for(let k=i-1;k<=i+1;k++){
      const a=site(k,row-1),b=site(k,row),d=abs(k*W-x)
      if(wild.has(a)&&wild.has(b))continue
      const town=wards.includes(a)||wards.includes(b)||b==='harbor'
      const fall=ease((d-(town?249:182))/(town?213:204))
      if(town)city=max(city,1-fall)
      if(a==='city')shift=12*(1-ease(d/120))
      freedom=min(freedom,town?fall:.16+.84*fall)
      estuary*=fall
    }
    const phase=hash(seed+951,band,0)*.000000004
    const u=x+phase*173
    const sweep=72*sin(u/203)+39*sin(u/96+phase)+32*noise(seed+85,x,axis,238,811)
    const bend=13*sin(u/49)+6*noise(seed+87,x,axis,62,928)
    const coast=estuary*ease((noise(seed+57,x,axis,438,773)-.14)*1.9)
    const middle=axis+shift+(sweep*freedom+bend*(.35+.65*freedom))*(1-coast*.55)
    const banks=32+5*sin(u/114)+2.3*sin(u/38+phase)
    const radius=banks*(1-city)+city*(21+1.7*sin(u/61))+coast*114
    const section={middle,radius,coast}
    columns.set(id,section)
    return section
  }
  function water(x,y,patch,grain){
    const band=round((y+H/2)/stride),axis=band*stride-H/2
    const {middle,radius,coast}=course(x,band)
    const soil=patch*2.7+grain*1.7
    const bed=abs(y-middle)-radius+soil
    const sign=y<axis?-1:1
    const i=round(x/W),j=2*band+(sign<0?-1:0)
    let creek=500,hollow=500
    // A tributary starts at a spring or a small upland lake and runs
    // downhill to this river. Its mouth continues under the near bank.
    for(const side of [-1,1]){
      const dy=(y-axis)*side
      if(dy< -190||dy>410)continue
      const row=side===sign?j:j+side
      const r=hash(seed+931,i,row)
      if(r%10>5||!wild.has(site(i,row)))continue
      const start=280+(r>>>13)%44
      const lake=r%10<3
      const source=i*W+(r>>>8)%169-84
      const phase=(r>>>20)*.002
      const drift=39*sin((dy-start)/91)+24*(sin(dy/49+phase)-sin(start/49+phase))
      const dx=x-source-drift
      if(abs(dx)>112&&abs(x-source)>116)continue
      if(lake){
        // Warp a single connected bowl into coves, with a different
        // prevailing angle and a few smaller notches on every shoreline.
        const ax=(x-source)/(49+(r>>>8)%31),ay=(dy-start)/(33+(r>>>7)%21)
        const theta=Math.atan2(ay,ax)
        const lip=.99+.15*sin(3*theta+phase)+.087*sin(5*theta-phase)+.05*sin(7*theta+phase)
        hollow=min(hollow,(sqrt(ax*ax+ay*ay)-lip)*41+patch*7+grain*3)
      }
      if((y-middle)*side< -4||dy>start+15)continue
      const width=6.5+4*ease((start-dy)/200)+2*sin(dy/36+phase)
      const spring=sqrt(dx*dx+max(0,dy-start)**2)-width
      creek=min(creek,spring+soil*.62)
    }
    return {channel:bed,coast,creek,hollow}
  }
  return {course,water}
}
