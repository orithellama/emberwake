// A basalt mask, upward-curving tusks and a furnace visible through
// the ribs. The horns lower as the shoulders draw back before a rush.
export function hellBeast(surface,f,dir,pose){
  const {box,line,poly,stamp,finish}=surface(65,55,dir===3)
  const wind=pose==='windup',rush=pose==='rush'
  const walking=pose==='chase'||pose==='patrol'||rush
  const {sin,cos,round,PI}=Math,t=f*PI/6
  const crouch=wind?round(f*.4):rush?3:pose==='land'?round((11-f)*.4):0
  const x=32+(rush?3:wind?-round(f/4):pose==='hit'?-2:0)
  const y=15+crouch+round(sin(t*2))
  const hot=wind&&f>6||rush,fire=hot?'Y':'R',light=hot?'W':'F'

  // Four hooves plant in diagonal pairs. The shoulders move independently.
  for(const k of [-1,1])for(const front of [false,true]){
    const phase=t+PI*(front?1:0)
    const step=walking?k*round(3*cos(phase)):0
    const u=32+k*(front?10:15)+step,v=(front?52:47)-(walking?Math.max(0,k*round(4*sin(phase))):0)
    poly('N',x+k*4,y+14,x+k*14,y+13,u+4,v-4,u+5,v,u-5,v,u-4,v-6)
    poly(front?'P':'D',x+k*8,y+20,u+3,v-9,u+2,v-4,u-3,v-4)
    line(front?'B':'V',u-4,v-4,u,v-6,u+4,v-4)
    for(const j of [-3,0,3])line(front?fire:'M',u+j,v-2,u+j+1,v-1)
  }
  for(const k of [-1,1]){
    // Flame spines rise through the gaps behind the horn silhouette.
    for(let i=0;i<4;i++){
      const u=x+k*(3+i*5),height=6+(f+3*i)%6+(hot?4:0)
      const v=y+1+i*2
      poly('B',u-5,v+6,u-k,v-4,u+3*k,v-height,u+3,v+3)
      poly(fire,u-3,v+4,u+2*k,v-height+3,u+3,v+5)
      line('A',u,v,u+k,v-3)
    }
    const u=x+k*(wind?19:21),v=y+14+(wind?-round(f*.6):round(k*cos(t)*2))
    poly('N',x,y+5,u+k*2,v-7,u+k*5,v+2,u+k*4,v+12,x,y+21)
    poly('P',x+k*7,y+7,u+k*4,v-8,u+k*3,v+4,u-k*5,v+8)
    line('V',u-k*9,v-4,u+k*4,v-8,u+k*4,v-2)
    for(let i=0;i<3;i++){
      const a=u+k*(4-i*3)
      poly('D',a-k*3,v+2,a+k,v,a+2*k,v+8,a-k,v+11)
      line(fire,a+k,v+2,a+2*k,v+8,a,v+11)
      line('I',a+k,v+10,a-k,v+15)
    }
    poly('D',x,y+5,x+15*k,y+10,x+11*k,y+24,x,y+30)
    for(let i=0;i<3;i++)line(i===0?fire:'B',x+12*k,y+13+i*4,x+4*k,y+16+i*4)
    // Bone tips on the forward edge of each curled horn.
    poly('P',x+6*k,y+2,x+15*k,y-2,x+19*k,y-10,x+20*k,y,x+15*k,y+6,x+8*k,y+9)
    line('S',x+7*k,y+2,x+15*k,y-2,x+19*k,y-10)
    poly('I',x+16*k,y-1,x+19*k,y-10,x+20*k,y-3)
    line('W',x+17*k,y-5,x+19*k,y-10)
    line(fire,x+14*k,y,x+16*k,y+4)
  }
  poly('B',x-4,y+19,x,y+14,x+4,y+19,x,y+27)
  poly(fire,x-2,y+19,x,y+16,x+2,y+19,x,y+25)
  line(light,x,y+18,x,y+21)
  stamp(x-11,y-4,[
    '.........RAYAR.........',
    '.......VPPRYRPPV.......',
    '.....VPPPNNFNNPPPV.....',
    '...VPDDNNNYWYNNNDDPV...',
    '..PPPPDDNNNFNNNDDPPPP..',
    '.PVMMPPPDDNNNDDPPPMMVP.',
    '.PDDDVVVPPDNDPPVVVDDDP.',
    '..DNNRDNNPPPPPNNDRNND..',
    '..DNRYFFRYDNDYRFFYRND..',
    '..PNNRYFWRDNDRWFYRNNP..',
    '...PNNNNNPPDPPNNNNNP...',
    '...PDDSIPVVVVVPISDDP...',
    '...DSSIIDPNNNPDIISSD...',
    '....SIIPNNPPPNNPIIS....',
    '....IIPDSNNNNNSDPII....',
    '....IPDSSSIIISSSDPD....',
    '......DDDSNNNSDDD......',
    '........PBBBBBP........',
    '..........PRP..........'
  ],hot?{R:'A',Y:'F',F:'W',V:'M'}:{})
  return finish()
}
