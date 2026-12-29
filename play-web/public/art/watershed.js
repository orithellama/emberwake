import {W,H} from '../world.js'
import {wards} from '../districts.js'

const {abs,min,max,sin,round,sqrt}=Math
const wild=new Set(['meadow','forest','desert','wetlands','highlands','coast','badlands','tundra','rainforest','elfwood','obsidian','sulfur'])
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const stride=2*H

// Each catchment has its own meanders, rain shadow and flood basins.
// The same cross section feeds the painter, collision and bridge survey.
export function watershed(seed,site,hash,noise){
  const columns=new Map()
  function course(x,band){
    const id=band*4294967296+x
    if(columns.has(id))return columns.get(id)
    const row=band*2,axis=row*H-H/2
    const i=round(x/W)
    let freedom=1,estuary=1,shift=0,city=0,cave=0,north=1,south=1
    for(let k=i-1;k<=i+1;k++){
      const a=site(k,row-1),b=site(k,row),d=abs(k*W-x)
      if(wild.has(a)&&wild.has(b))continue
      const town=wards.includes(a)||wards.includes(b)||b==='harbor'
      const fall=ease((d-(town?249:182))/(town?213:204))
      if(town)city=max(city,1-fall)
      if(a==='cave'||b==='cave')cave=max(cave,1-fall)
      if(a==='city')shift=12*(1-ease(d/120))
      if(!wild.has(a)||town)north=min(north,town?fall:.16+.84*fall)
      if(!wild.has(b)||town)south=min(south,town?fall:.16+.84*fall)
      freedom=min(freedom,town?fall:.16+.84*fall)
      estuary*=fall
    }
    const phase=hash(seed+951,band,0)*.000000004
    const u=x+phase*173
    // The harbour drains into a broad main river. Keep its established
    // crossings and the nearby cave mouths stable as smaller basins vary.
    const delta=band===0?1-ease((abs(x)/W-6.8)/1.35):band===1?1-ease((abs(x)/W-2.6)/1.25):0
    const shelter=max(delta,cave)
    const old=72*sin(u/203)+39*sin(u/96+phase)+32*noise(seed+85,x,axis,238,811)
    const drift=165*noise(seed+908,x,axis,1090,550)+87*sin(u/503+phase)+62*sin(u/175+phase)
    const sweep=old*shelter+(1-shelter)*202*Math.tanh(drift/155+old/220)
    // A settlement on one bank still leaves the opposite bank free.
    // Move into that space rather than straightening the entire river.
    freedom+=(1-shelter)*((sweep<0?north:south)-freedom)
    const bend=13*sin(u/49)+6*noise(seed+87,x,axis,62,928)
    const coast=estuary*ease((noise(seed+57,x,axis,438,773)-.14)*1.9)
    let middle=axis+shift+(sweep*freedom+bend*(.35+.65*freedom))*(1-coast*.55)
    // Give the harbor's eastern run room to rise into the open bank,
    // keeping the town gates and the next trading shelf level.
    if(!band){
      const reach=ease((x-348)/248)*(1-ease((x-1312)/265))*(1-cave)
      const turn=Math.tanh(sin(u/166+phase)*1.35+1.9*(south-north))
      const target=axis+shift+turn*(turn<0?north:south)*177*(1-coast*.72)+bend*.4
      middle+=reach*(target-middle)
    }
    const banks=32+5*sin(u/114)+2.3*sin(u/38+phase)
    // Runoff wanes gradually into round pools and finally dry valleys.
    // A negative radius gives a genuine stretch of land. Never mask a
    // strip of existing water with a road or abruptly stop at a tile edge.
    const rain=max(shelter,coast,noise(seed+990,x,axis,1010,557)+.15*noise(seed+991,x,axis,383,314))
    const pool=estuary*ease((.56-rain)/.33)*(1-coast)
    const loss=ease((.32-rain)/.38)
    const radius=banks*(1-city)+city*(21+1.7*sin(u/61))+coast*114+pool*93-loss*246
    const section={middle,radius,coast,pool}
    columns.set(id,section)
    return section
  }
  function water(x,y,patch,grain){
    const band=round((y+H/2)/stride),axis=band*stride-H/2
    const {middle,radius,coast,pool}=course(x,band)
    const soil=patch*2.7+grain*1.7
    const bed=abs(y-middle)-radius+soil
    const sign=y<axis?-1:1
    const i=round(x/W),j=2*band+(sign<0?-1:0)
    let creek=500,hollow=pool>.45?bed-.1:500
    // A tributary starts at a spring or a small upland lake and runs
    // downhill to this river. Its mouth continues under the near bank.
    for(const side of [-1,1]){
      const dy=(y-axis)*side
      if(dy< -228||dy>410)continue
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
      // Keep upland lakes in dry country, but only draw an outflow
      // where the winding channel can actually reach its parent river.
      if(course(source,band).radius<18||course(source-88,band).radius<18||course(source+88,band).radius<18)continue
      const width=6.5+4*ease((start-dy)/200)+2*sin(dy/36+phase)
      const spring=sqrt(dx*dx+max(0,dy-start)**2)-width
      creek=min(creek,spring+soil*.62)
    }
    return {channel:bed,coast,creek,hollow}
  }
  return {course,water}
}
