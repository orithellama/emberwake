import {bole,spray} from './woodland.js'

// A species keeps its shape across habitats. The two columns follow the
// companion timber in timber.js. Profiles with the same growth habit still
// have local seed pods, leaf patterns or mineral deposits.
const crowns={
  char:['spine','slag'],ghost:['willow','thorn'],coral:['brain','kelp'],
  frost:['juniper','larch'],date:['thorn','palm'],metal:['brass','spine'],
  opal:['geode','quartz'],bell:['maple','cedar'],orchid:['bamboo','fig'],
  mirror:['reeds','cypress'],ivory:['fir','pine'],hollow:['thorn','root'],
  salt:['spine','sunstone'],copper:['reeds','ironwood'],lantern:['yew','lantern'],
  saffron:['gum','thorn'],abyss:['fan','coral'],synth:['fibre','optic']
}

const {round,abs,max,sin}=Math
export function wildTimber(g,w,h,home,wood,v,rand){
  const {line:l,box:b,oval:a,poly:p}=g
  const {leaves,tree,variant}=wood
  const [ink,shade,bark,mid,leaf,lit,pale,glow]=leaves
  const form=crowns[tree][variant-1],m=w>>1,y=h-3,r=m-5,t=round(h*.38)
  const sides=[-1,1]
  const ground=branched=>bole(g,m,y,v,[shade,bark,mid,lit],branched)
  const tuft=(x,y,r,h,bias=0)=>spray(g,leaves,rand,x,y,r,h,bias)
  function stem(x,y,u,j,dx=0){
    const k=round((x+u)/2)+dx,q=round((y+j)/2)
    for(const [n,c] of [[-2,ink],[2,ink],[1,shade],[0,bark],[-1,leaf]])
      l(c,x+n,y,k+n,q,u+n,j)
    l(lit,k-1,q,u-1,j)
  }
  function bead(x,y,c=leaf){
    a(ink,x,y,3,3);a(c,x,y-1,2,2);b(glow,x-1,y-2,2);b(pale,x-2,y-1)
  }
  function facet(x,y,len,dx,r){
    const k=x+round(dx*.56),q=y-round(len*.36),u=x+dx,j=y-len
    p(ink,x,y+2,k-r-1,q,u,j-1,k+r+1,q)
    p(bark,x,y,k-r,q,u,j,k+r,q)
    p(leaf,x,y,k-r,q,u,j,k,q+1)
    p(lit,k-r,q,u,j,k,q);l(glow,k-r,q,u,j)
    l(mid,k+1,q,k+r,q,u+1,j+3);b(pale,k,q-1,2)
  }

  if(['spine','brass','sunstone','quartz','geode','slag'].includes(form)){
    // Mineral growth. Show glowing seams between the dark faces of each
    // prong, with broad heavy ore shelves for solidified slag.
    const slag=form==='slag',geode=form==='geode',brass=form==='brass'
    const count=form==='spine'?3:2
    ground(true)
    for(let i=-count;i<=count;i++){
      const n=abs(i),x=m+round(i*(r-6)/count),base=t+6+n*3+rand(4)
      const size=base-5-5*n-rand(5),dx=i*2
      if(i)stem(m,y-18,x,base-6,i)
      if(slag){
        const q=base-size
        p(ink,x-5,base,x-6,q+5,x+2,q,x+6,q+5,x+4,base+2)
        p(shade,x-4,base-4,x-5,q+5,x+4,q+6,x+3,base-7,x,base)
        p(mid,x-5,q+5,x+2,q+1,x+5,q+5,x,q+8)
        l(lit,x-5,q+5,x,q+8,x-1,q+14);l(leaf,x+3,q+9,x+2,base-3)
        for(let k=0;k<6;k++)b(bark,x+rand(6)-3,q+8+rand(8),2)
        l(ink,x-4,q+16,x-1,q+14,x+4,q+17)
        l(home.glass,x-3,q+16,x-1,q+15,x+2,q+17)
        b(home.glow,x-2,q+15,2);b(leaf,x+2,q+20,2)
      }else if(brass){
        stem(x,base,x,base-size)
        for(let j=base;j>base-size;j-=7){
          a(ink,x,j,4,3);a(mid,x,j-1,4,2);b(pale,x-3,j-2,4)
          b(shade,x+1,j-1,2,2)
        }
        bead(x,base-size,home.glass)
      }else{
        facet(x,base,size,dx,form==='spine'?3:5)
        if(geode||form==='sunstone'){
          a(shade,x,base-5,4,5);a(ink,x,base-5,3,4)
          facet(x,base-1,9,0,2)
        }else if(form==='spine'){
          const d=i<0?-1:1
          facet(x,base-2,10,d*6,2)
          l(home.glow,x,base-7,x-1,base-5,x,base-4,x,base-2)
        }
      }
    }
    for(const d of sides){
      const x=m+12*d
      l(mid,m+d,y-12,m+3*d,y-21,x,y-29,x+d,y-34)
      l(leaf,m+2*d,y-18,m+5*d,y-24,x,y-30)
      b(glow,m+4*d,y-23,2,2)
    }
    if(form==='spine'&&tree==='salt'){
      const q=t+3
      for(const d of sides){
        facet(m,q,11,d*10,3)
        facet(m,q,2,d*13,2)
      }
      a(ink,m,q,7,7);a(leaf,m,q,6,6);a(home.trim,m,q,4,4);a(home.glow,m-1,q-1,2,2)
    }
    if(form==='spine'&&tree==='metal')for(const d of sides){
      const x=m+d*10
      b(ink,x-4,t-6,9,4);b(home.trim,x-3,t-5,7,2);b(home.glow,x-2,t-5,2)
      b(ink,x-3,t+4,7,4);b(home.trim,x-2,t+5,5,2)
    }
    return
  }

  if(['bamboo','reeds','kelp','fibre'].includes(form)){
    // A sheaf of culms, including one at the axe pivot. Kelp grows in a
    // current, the optic cables bend at right angles towards their lights.
    const kelp=form==='kelp',optic=form==='fibre',bamboo=form==='bamboo'
    ground(false)
    for(const i of [-2,2,1,-1,0]){
      const n=abs(i),x=m+round(i*(r-6)/2),top=8+n*5+rand(4)
      const u=m+i*2,bend=t+12+n*2
      stem(u,y-9,x,bend,i*2)
      if(kelp){
        for(let j=bend;j>=top;j--){
          const k=x+round(3*sin(j*.27+i))
          b(ink,k-3,j,7);b(bark,k-2,j,5);b(leaf,k-2,j,3);b(lit,k-2,j,1)
          if(j%10===3)bead(k+(i>0?-3:3),j,home.glow)
        }
      }else{
        b(ink,x-2,top,5,bend-top+1);b(bark,x-1,top,3,bend-top)
        b(leaf,x-1,top,2,bend-top);b(lit,x-1,top,1,bend-top)
        if(optic){
          const d=i<0?-1:1
          l(shade,x,top+12,x+5*d,top+7,x+5*d,top+1)
          l(leaf,x+1,top+12,x+5*d+1,top+7,x+5*d+1,top+1)
          b(glow,x+5*d,top,2,3);bead(x,top+3,home.glass)
          for(let j=top+10;j<bend;j+=8)b(glow,x-2,j,5)
        }else{
          for(let j=top+3;j<bend;j+=8){
            b(shade,x-2,j,5,2);b(pale,x-2,j-1,4)
            const d=rand(2)?1:-1
            p(mid,x,j,x+4*d,j-6,x+7*d,j-7,x+5*d,j-2)
            l(lit,x,j,x+7*d,j-7)
          }
          if(!bamboo){
            a(ink,x,top+3,3,6);a(mid,x,top+3,2,5)
            l(pale,x-1,top+6,x-1,top);b(glow,x,top-1,2)
          }
        }
      }
    }
    return
  }

  if(['willow','optic','lantern','root'].includes(form)){
    const optic=form==='optic',root=form==='root',lantern=form==='lantern'
    ground(true)
    for(let i=-r+2;i<r;i+=4){
      const k=m+i,q=t+9+rand(12),d=i<0?-1:1
      if(root){
        stem(k,t,k-d*4,y-3-rand(4),d*4)
        continue
      }
      for(let j=t-4;j<q;j++){
        const x=optic?k:k+round(1.6*sin(j*.36+i))
        b(shade,x,j,2);b(j%7===0?glow:leaf,x,j)
        if(!optic&&(j+i)%6===0)b(mid,x+d,j,2,2)
      }
      if(lantern){
        b(shade,k-3,q-4,7,8);a(ink,k,q,4,5);a(home.trim,k,q,3,4)
        b(home.glow,k-1,q-3,2,6);b(pale,k-2,q-2,5);b(leaf,k-1,q+6,3)
      }else b(glow,k,q,2,2)
    }
    for(const d of sides)tuft(m+d*(r-8),t-2,8,7,-1)
    tuft(m,t-9,r-6,9)
    if(optic)for(let i=-r+5;i<r-4;i+=5){
      const x=m+i,q=t-15+round(abs(i)*.56)
      b(ink,x,q,2,9);b(lit,x,q,1,9);b(home.trim,x-1,q-1,3,3)
    }
    return
  }

  if(['thorn','fan','coral','brain'].includes(form)){
    const fang=form==='thorn',brain=form==='brain',fan=form==='fan'
    ground(false)
    for(let i=-2;i<=2;i++){
      const u=m+round(i*(r-(brain?11:7))/2),q=11+abs(i)*6+rand(4)
      stem(m,y-20,u,q,3*i)
      for(const d of sides){
        const k=u+d*(brain?4:4+rand(3)),j=q-4+rand(6)
        if(fang){
          facet(u,q+9,13,k-u,2);facet(u,q+4,11,-d*2,2)
          p(leaf,u,q+13,u+d*7,q+8,u,q+17)
          if(d>0)bead(k-2,q+9,home.trim)
        }else if(brain){
          const rad=6+rand(3)
          a(ink,k,q+2,rad,rad);a(mid,k,q+1,rad-1,rad-1)
          for(let s=0;s<3;s++){
            const x=k-4+s*3
            l(shade,x,q-3,x+1,q,x,q+3)
            l(lit,x+1,q-3,x+2,q,x+1,q+3)
          }
          l(pale,k-3,q-3,k,q-5,k+2,q-5)
        }else{
          stem(u,q+10,k,j,d*2)
          if(fan){
            for(let n=0;n<3;n++)l(n===0?lit:leaf,u,q+7+n*2,k,j+n*3,k+d*2,j+n*3-3)
            b(glow,k,j,2,2)
          }else bead(k,j)
        }
      }
      if(!fang&&!brain)bead(u,q-3,home.glass)
    }
    return
  }

  if(['larch','cedar','cypress','fir','pine','yew'].includes(form)){
    const narrow=form==='cypress',wide=form==='pine'
    ground(false)
    const tiers=wide?3:5
    for(let n=tiers-1;n>=0;n--){
      const q=5+round(n*(y-34)/tiers),u=m+(n%2?1:-1)
      const span=narrow?6+n:7+round((r-8)*n/(tiers-1))
      const drop=wide?10:15
      p(ink,u,q-1,u+span,q+drop,u,q+drop+3,u-span,q+drop)
      p(shade,u,q,u+span-1,q+drop,u,q+drop+1,u-span+1,q+drop)
      for(const d of sides)for(let i=span-1;i>=0;i-=2){
        const x=u+i*d,j=q+round(drop*i/span)
        l(bark,u,q+6,x,j+2,x+d,j+4)
        l(d<0?leaf:mid,u,q+3,x,j,x+d,j+2)
        l(d<0?lit:leaf,u,q+1,x,j-1)
        if(rand(3)===0)b(pale,x,j-2,2)
        if(form==='yew'&&i>6&&i%5===0)bead(x,j+1,home.trim)
      }
      for(let i=-span+2;i<=span-2;i+=3){
        const j=q+round(abs(i)*drop/span)+rand(3)+1
        const x=u+i,d=i<0?-1:1,len=3+rand(4)
        l(bark,x,j,x+d*2,j+len)
        l(i<0?lit:mid,x-1,j,x+d*2-1,j+len-1)
        b(i<0?pale:leaf,x-1,j,2)
      }
      for(let i=-span+4;i<=span-4;i+=2){
        const j=q+drop+rand(3)-3,u0=u+i
        l(bark,u0-1,j,u0,j+3);b(i<0?mid:bark,u0,j-1,2)
        if(!rand(4))b(leaf,u0,j-2,2)
      }
      if(form==='larch'||form==='fir')l(glow,u-span+1,q+drop-1,u-3,q+2,u,q)
    }
    return
  }

  if(form==='palm'){
    ground(false)
    for(const d of sides){
      for(let i=0;i<4;i++){
        const span=r-i*4,q=7+i*4
        for(let j=0;j<=span;j++){
          const x=m+d*j,k=round(t-2-(t-q)*sin(j*2.6/span))
          b(shade,x,k,2,4);b(leaf,x,k,2,2);b(lit,x,k)
          if(j%3===1)l(mid,x,k+2,x+d*3,k+6)
        }
      }
      for(let j=0;j<3;j++)bead(m+d*(5+j*2),t+2+rand(5),home.glass)
    }
    return
  }

  const juniper=form==='juniper',gum=form==='gum'
  ground(true)
  for(const d of sides){
    const x=m+d*(r-9),q=t+(gum?-4:1)+rand(5)
    tuft(x,q,9,gum?5:8,-1)
    if(form==='ironwood'||form==='maple')tuft(x-3*d,q-11,8,7)
    if(form==='fig')for(let j=0;j<3;j++)bead(x+d*j,q+4+rand(6),home.wall)
  }
  tuft(m,max(t-11,16),juniper?9:r-7,juniper?10:8)
  if(!gum)tuft(m-3,t-1,juniper?7:11,6)
  for(let i=0;i<9;i++){
    const x=m+rand((r-5)*2)-r+5,q=t+rand(13)-8
    if(juniper||form==='fig')bead(x,q,juniper?home.glass:home.trim)
    else l(pale,x-2,q,x,q+2,x+2,q-1)
  }
}
