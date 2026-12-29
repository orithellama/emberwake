import {regalia} from '../regalia.js'

// Custom pieces share the same six paint swatches as their inventory icons.
// All drawing uses the courier's original feet, knees, shoulder and eye anchors.
function part({style,rank,palette:m,accent:gem}){
  const [a,b,c,d,e,f]=m
  return {style,rank,m,gem,trim:e,tier:[0,1,3,4][rank],tones:{a,b,c,d,e,f,r:gem}}
}
export const uniformParts={
  ...regalia.map(part),
  hide:part({style:'ranger',rank:1,palette:['#261832','#442943','#81453d','#ae623c','#e19a50','#ffe19e'],accent:'#98dc6f'}),
  suit:part({style:'space',rank:1,palette:['#1d2141','#382e5e','#496489','#8497b4','#dfedee','#ffffed'],accent:'#42fdeb'})
}

export function uniformHead(body,helm,x,y,side,rear,blink,phase){
  const {stamp,box,put,line,oval,poly}=body
  const {style,rank,m,gem,tones}=helm
  const [a,b,c,d,e,f]=m,u=x+7,v=u+(side?3:0)
  const swing=phase>=3&&phase<8?1:0
  // Each helm keeps the same eye line when swapping gear or turning.
  function eyes(color='T'){
    for(const offset of side?[0,4]:[-3,3]){
      const l=v+offset-(offset===4?0:1)
      box(color,l,y+(blink?11:9),2,blink?1:3)
      if(!blink)put('C',l,y+9)
    }
  }
  if(style==='mage'||style==='ranger'){
    const death=style==='mage'&&rank===3,ranger=style==='ranger'
    // A sloping hood and asymmetric long folds distinguish cloth from metal.
    const shift=side?-3:ranger?2:0
    poly(b,u-10,y+14,u-7,y+3,u+shift-1,y-2,u+shift+2,y-2,u+7,y+3,u+10,y+14,u+8,y+15,u-8,y+15)
    poly(c,u-9,y+13,u-7,y+3,u+shift,y-2,u+shift+2,y-2,u+6,y+3,u+7,y+13)
    poly(d,u-8,y+9,u-7,y+3,u+shift,y-2,u+shift+1,y-2,u+3,y+3,u-5,y+9)
    line(e,u-7,y+5,u-6,y+3,u+shift,y-2)
    box(f,u+shift-2,y,2)
    line(b,u-8,y+12,u-5,y+5)
    line(e,u-8,y+10,u-9,y+13,u-6,y+15)
    if(!rear){
      poly(a,v-6,y+13,v-6,y+9,v-2,y+5,v+2,y+5,v+6,y+9,v+6,y+13,v+3,y+15,v-3,y+15)
      line(e,v-6,y+11,v-6,y+8,v-2,y+4,v+2,y+4,v+6,y+8,v+6,y+11)
      line(f,v-5,y+7,v-2,y+4)
      eyes()
      if(ranger){
        line(d,v-6,y+12,v,y+14,v+6,y+12)
        line(c,v-6,y+13,v,y+15,v+6,y+13)
        box(e,v-4,y+13,4)
      }
      if(death){
        stamp(v-5,y+7,[
          '..SSWWWSS..','.SWWWWWWIS.','IWNNNINNNIS','SWNNNSNNNIM',
          '.MILISILIM.','..SWWNIIIM.','...IMIMIM..','...ISISIM..'
        ])
        if(!blink)for(const h of [-2,2])put(gem,v+h,y+10)
      }
    }else{
      line(b,u-7,y+7,u+shift,y+2,u+6,y+8)
      line(e,u-7,y+13,u+shift,y+10,u+6,y+13)
      line(d,u-5,y+9,u+shift,y+5,u+4,y+9)
    }
    if(ranger){
      const x=side?u-7:rear?u+7:u-7
      const ty=y-2-swing
      for(let i=0;i<rank;i++){
        const k=x+(rear?-1:1)*i*2
        line(b,k,y+7,k-3,ty+2*i)
        line(gem,k+1,y+6,k-2,ty+2*i)
        line('Y',k+2,y+5,k-1,ty+2*i)
        line('I',k+1,y+5,k+1,ty+3+2*i)
      }
      stamp(x-1,y+5,['.e.','fra','.c.'],tones)
    }else{
      const center=rear?u+shift:v
      stamp(center-2,y+(rear?7:1),['..r..','.ere.','rrfrr','..r..'],tones)
      if(rank>=2)for(const k of [-1,1]){
        const x=u+7*k
        line(gem,x,y+8,x+k,y+13)
        put(f,x,y+11)
        if(death){
          line(d,x,y+4,x+3*k,y+2,x+4*k,y-1)
          line(e,x,y+3,x+3*k,y+1,x+4*k,y-2)
          put(f,x+4*k,y-2)
        }
      }
    }
    return
  }
  oval(b,u,y+7,8,7)
  oval(d,u-1,y+6,7,6)
  oval(e,u-2,y+4,5,4)
  line(f,u-6,y+4,u-3,y+1,u,y+1)
  box(c,u-7,y+7,15,7)
  if(style==='knight'){
    // Slotted steel bevor, winged temple guards and a crest in motion.
    if(rank<3){
      const h=y-3+swing
      line(b,u,y+1,u-3,h+1,u-8,h+2,u-10,y+4)
      line(gem,u,y+1,u-2,h+1,u-7,h+1,u-10,y+3)
      line(gem,u,y,u-2,h,u-7,h,u-10,y+1)
      line(f,u-3,h,u-6,h)
      box(e,u-1,y,3,3)
    }else{
      for(let k=-2;k<=2;k++){
        const t=u+k*3,h=y-3+(k%2?2:0)
        box('O',t-1,h+2,3,5)
        box(gem,t,h,1,6)
        put('F',t,h)
      }
      box(gem,u-7,y+3,15,2)
    }
    box(b,u-7,y+5,15,2)
    if(!rear){
      box(a,v-6,y+7,13,5)
      line(f,v-7,y+6,v,y+8,v+7,y+6)
      eyes()
      line(e,v,y+4,v,y+12)
      poly(d,v-6,y+11,v,y+12,v+6,y+11,v+4,y+14,v,y+15,v-5,y+14)
      for(const i of [-4,-2,2,4])box(b,v+i,y+12,1,2)
      put(f,v,y+13)
    }else{
      box(e,u-7,y+6,15)
      box(d,u-6,y+8,13,4)
      for(let i=0;i<3;i++)box(b,u-6,y+9+2*i,13)
      box(e,u,y+1,1,11)
    }
    stamp(v-1,y+3,['.e.','frd','.e.'],tones)
    for(const k of side?[-1]:[-1,1]){
      const h=u+7*k
      box(c,h-1,y+6,3,7);box(e,h,y+7,1,5);put(f,h,y+7)
      if(rank>1){
        line(d,h,y+9,h+3*k,y+5,h+4*k,y+3)
        line(e,h,y+8,h+3*k,y+4,h+4*k,y+1)
      }
    }
  }else if(style==='gunner'){
    // Leather cap and insulated earcups frame bright optics.
    box(d,u-8,y+5,17,2)
    line(b,u-6,y+2,u-3,y+4,u+3,y+4,u+6,y+2)
    box(e,u-7,y+5,15)
    box(b,u-8,y+7,17,3)
    if(!rear){
      box(a,v-6,y+7,13,7)
      box(c,v-5,y+12,11,2)
      if(rank===1){
        for(const i of [-3,3])stamp(v+i-2,y+7,['.eee.','efrrc','errrc','drrrc','.ccc.'],tones)
      }else{
        stamp(v-6,y+7,['.eeeeeeeeeee.','efrrrrrrrrrrc','errrbbbbbrrrc','.ccc.....ccc.'],tones)
        if(rank===3){
          line(gem,v-5,y+12,v,y+14,v+5,y+12)
          box(gem,u-8,y+1,1,7);put('C',u-8,y+1)
        }
      }
      box(a,v-2,y+11,5,4)
      for(const i of [-1,1])box(d,v+i,y+12,1,2)
      if(blink)box(f,v-3,y+9,7)
    }else{
      box(c,u-6,y+10,13,3)
      stamp(u-3,y+7,['.eeeee.','ebrrrbc','.ccccc.'],tones)
      if(rank>1)box(gem,u-4,y+12,9)
    }
    for(const k of side?[-1]:[-1,1]){
      const x=u+k*(side?5:8)
      stamp(x-2,y+7,['.ede.','eddda','dcrca','dccca','.bba.'],tones)
    }
  }else{
    // Pressure bubble, reinforced collar, radio beacon and reflective visor.
    oval(c,u,y+8,9,7)
    oval(e,u-1,y+7,8,7)
    line(f,u-7,y+4,u-3,y+1,u+2,y+1)
    if(!rear){
      oval(b,v,y+8,7,6)
      oval(a,v,y+8,7,5)
      oval('#293b60',v,y+7,6,4)
      oval('#14172f',v+1,y+9,5,4)
      line('#95ddfb',v-5,y+7,v-3,y+5,v,y+5)
      box('C',v-4,y+6,2);put('Z',v-5,y+8)
      line(gem,v+2,y+12,v+5,y+10)
      eyes()
    }else{
      box(d,u-7,y+9,15,4);box(b,u-5,y+10,11,2)
      for(const j of [-3,0,3])box(gem,u+j-1,y+10,2)
      if(rank>1)box(gem,u-2,y+3,5,2)
    }
    box(b,u-6,y+14,13,2);box(e,u-5,y+14,11)
    for(const k of side?[-1]:[-1,1]){
      const x=u+8*k
      stamp(x-1,y+6,['.e.','edb','fdb','erb','dcb','.b.'],tones)
      if((rank>1&&k===-1)||rank===3){
        box(c,x,y-2,1,8)
        box(gem,x-1,y-2,3,2)
        put('C',x,y-2)
      }
    }
  }
}

export function uniformCoat({stamp,box,line,poly,put},coat,y,side,rear,phase){
  const {style,rank,m,gem,tones}=coat
  const [a,b,c,d,e,f]=m,x=side?14:11,sway=phase>=3&&phase<8?1:0
  stamp(5,y,['.eeeeeeeeeeb.','edddddeedddcb','dccddeeedccba','dbbdddrddccba','bcddddddcccba','.bcbaaeaabc.','..aaarrraaa..'],tones)
  if(style==='mage'){
    poly(b,4,y+1,17,y+1,20,y+8,16,y+7,13,y+9,11,y+6,7,y+9,2,y+8)
    line(d,5,y+2,3,y+7,7,y+7,8,y+3)
    line(e,5,y+3,3,y+8-sway,6,y+8-sway)
    line(e,17,y+3,19,y+8-sway,16,y+8-sway)
    line(c,6,y+1,11,y+5,16,y+1)
    line(gem,x-4,y+2,x,y+5,x+4,y+2)
    put(f,x,y+5)
    if(rank>1)for(const k of [-1,1])put(gem,11+k*7,y+6)
    if(rank===3)stamp(x-2,y+2,['.WWW.','WNMNW','IWIMI','.SIS.'])
  }else if(style==='ranger'){
    line(b,5,y+1,14,y+6)
    line(e,5,y+2,14,y+7)
    line('i',5,y+3,14,y+8)
    box(a,6,y+5,11,2);box('h',6,y+5,11)
    stamp(x-1,y+4,['eee','ara','ddd'],tones)
    const l=rear?16:2
    for(let j=0;j<=rank;j++){
      const h=l+(rear?1:-1)+(rear?1:-1)*j
      line('i',l+1,y+4,h,y-3+j%2)
      box(gem,h-1,y-2+j%2,2,2);put(f,h,y-3+j%2)
    }
    stamp(l-2,y,['.iiii.','ithhhh','htthhD','htthhD','hthhD.','.hhD..'],tones)
  }else if(style==='knight'){
    for(const k of [-1,1]){
      const t=11+k*7
      stamp(t-3,y,['..eee..','.effed.','feddccb','ddddccb','bcceebb','.abbba.'],tones)
      if(rank>1)line(e,t+k,y+2,t+3*k,y-1)
      if(rank===3)box(gem,t-1,y+3,3)
    }
    line(e,x-4,y+1,x,y+5,x+4,y+1)
    stamp(x-1,y+3,['.f.','ere','.d.'],tones)
    box(b,8,y+6,7)
  }else if(style==='gunner'){
    for(const k of [-1,1]){
      const t=11+k*7
      box(b,t-1,y+1,4,6);box(d,t-1,y+1,4,2)
      box(gem,t-1,y+2,3);put(f,t,y+2)
    }
    line(a,6,y+1,15,y+6);line(a,6,y+2,15,y+7)
    for(let i=0;i<5;i++){
      box('O',6+2*i,y+1+i,1,3);put('F',6+2*i,y+1+i)
    }
    if(rank>=2)box(gem,12,y+2,4)
  }else{
    for(const k of [-1,1]){
      const t=11+k*7
      box(b,t-1,y+1,3,6);box(e,t-1,y+2,3,3);box(gem,t-1,y+4,3)
    }
    box(b,x-3,y+2,7,5);box(d,x-2,y+3,5,3)
    box(gem,x-1,y+3,3);put(f,x-2,y+5)
    for(const t of rear?[7,12]:side?[3]:[]){
      stamp(t,y,['.ed.','eedb','fddc','eddc','drrc','dccb','.bb.'],tones)
    }
  }
}

export function uniformLegs({box,put},legs,y,side,rear,phase){
  const {style,rank,m,gem}=legs
  const [a,b,c,d,e,f]=m,sway=phase>=3&&phase<8?1:0
  if(style==='mage'){
    for(let i=0;i<4;i++){
      box(b,7-i+sway,y+i,9+2*i)
      box(c,7-i+sway,y+i,4);box(d,7-i+sway,y+i,2)
      put(e,8-i+sway,y+i);put(e,14+i+sway,y+i)
    }
    box(rank===1?e:gem,5+sway,y+4,13)
    if(rank===3)for(const i of [5,9,14,17])put(d,i+sway,y+5)
    return
  }
  for(const t of [7,12]){
    box(b,t,y,4,4);box(d,t,y,4,2);box(e,t,y,3)
    if(style==='knight'){
      box(e,t,y+2,4);put(f,t,y+2)
    }else if(style==='space'){
      box(e,t,y+1,4);box(gem,t,y+2,4)
    }else{
      const x=t===7?5:15
      box(a,x,y,3,4);box(c,x,y,3,3);box(e,x,y,3)
      put(gem,x+1,y+1)
    }
  }
}
