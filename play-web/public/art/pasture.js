// A side-on dairy herd, sharing the courier’s pixel size and light source.
// Offset hooves carry the weight while the tail and bell have their own beat.
export function pastureCow(surface,variant,f,dir,pose){
  const {box,oval,put,line,stamp,finish}=surface(36,27,dir===3)
  const phase=f*Math.PI/6,step=Math.round(2*Math.sin(phase))
  const bob=Math.round(Math.abs(Math.cos(phase)))
  const coat=['#423346','#93583d','#654155'][variant%3]
  const shadow=['#241d35','#5a3038','#382638'][variant%3]
  for(const [x,s] of [[11,1],[22,-1]]){
    box('M',x+s*step,15,3,7);box('D',x+s*step,21,4,2)
  }
  const tip=4+step
  line('I',10,9+bob,5,10+bob,tip,16+bob)
  oval(coat,tip,18+bob,1,2)
  oval('S',15,18+bob,4,2)
  for(const [x,s] of [[8,-1],[20,1]]){
    box('I',x+s*step,16,3,8-bob)
    box('D',x+s*step,23-bob,4,2)
    box(coat,x+s*step,17,3,3)
  }
  stamp(6,6+bob,[
    '...WWWWWaaaaaaa....','..WWWWWWWaaaaaaWW..','.aaaaWWWWWWWaaaWWW.','aaaaaaWWWWWWWaaaaaW',
    'aaaaaaWWWWWWIaaaaaI','aaaaaWWaaaWWIaaaaaI','baaaIIaaaaWWIIaaaab','bbaIIIaaaaaIIIIaabb',
    '.bbISSSaaIISSIIIbb.','..bMSSSSIIISSSSMb..','....MMMMMMMMMMM....'
  ],{a:coat,b:shadow})
  line('B',23,8+bob,22,16+bob,24,18+bob)
  box('Y',23+Math.sign(step),18+bob,3,2);put('F',24+Math.sign(step),18+bob)
  const nod=pose==='hit'?0:Math.max(0,Math.round(2*Math.sin(phase)-.2))
  stamp(20,3+bob+nod,[
    '...I......I....','...WI....IW....','...SaaaaaaS....','aaWaaaaaWWaWa..',
    '.SbaaaaWWWWWbS.','...baaWWWWWa...','...baNWIWNaI...','...bINWIWNIW...',
    '....IWSSSSSS...','....SAAAAAAAS..','....ASDSSSDSA..','.....SHHHHHS...'
  ],{a:coat,b:shadow,A:'#ffb29b'})
  return finish()
}
