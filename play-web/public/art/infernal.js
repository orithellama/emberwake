// Pyrestone inside a split obsidian horn. The same palette marks the grip
// on the courier and the eye on the larger inventory and ground sprites.
export const infernalInk=[0x241327,0x462037,0x9d2144,0xf44339,0xff982d,0xffed9a]

export function infernalIcon(slot,{b,o,l,star,finish}){
  const [coal,shade,rust,red,fire,gold]=infernalInk
  const edge=0xbc86aa,white=0xfff9dc

  function eye(x,y){
    o(x,y,8,7,coal)
    o(x,y,7,6,rust)
    o(x,y,7,5,red)
    o(x,y,6,4,fire)
    o(x,y,4,4,gold)
    o(x,y,1,4,coal)
    b(x-3,y-3,2,2,white)
    for(const d of [-1,1]){
      l(x+d,y-5,x+8*d,y-3,coal,1)
      l(x+d,y-6,x+8*d,y-4,edge)
      l(x+d,y+5,x+7*d,y+3,coal)
    }
  }
  function horn(x,y,u,v,a,h){
    l(x,y,u,v,coal,3)
    l(x,y-1,u,v-1,shade,2)
    l(x,y-2,u,v-2,edge)
    l(u,v,a,h,coal,1)
    l(u,v-2,a,h,edge)
    l(u,v,a,h,rust)
    l(a,h,a+2,h-2,gold)
  }
  if(slot==='staff'){
    l(5,42,27,20,coal,3)
    l(5,41,27,19,rust,2)
    l(4,40,26,18,edge)
    l(6,42,28,20,red)
    for(let x=8;x<=20;x+=4){
      l(x-2,45-x,x+2,49-x,coal,1)
      l(x-2,45-x,x+2,49-x,fire)
    }
    o(5,42,3,3,shade)
    star(5,42,2,gold)
    // The horns curve away from a flame rising along the shaft.
    horn(24,22,15,12,22,4)
    horn(25,23,35,32,43,25)
    l(25,22,38,9,rust,5)
    l(38,9,42,3,red,1)
    l(25,22,37,9,red,4)
    l(29,18,40,6,fire,2)
    l(30,17,32,5,fire,1)
    l(31,16,42,14,fire,1)
    l(29,18,37,10,gold,1)
    eye(29,18)
    star(9,23,2,fire)
    star(27,37,2,red)
  }else{
    // A swept grip, trigger guard and glowing bore between two jaws.
    l(12,26,12,33,rust,1)
    l(12,33,21,33,fire)
    l(21,33,23,26,fire)
    l(15,26,16,30,gold)
    l(12,25,7,39,coal,5)
    l(12,26,7,39,rust,3)
    for(let j=0;j<4;j++){
      l(6-j,28+j*3,13-j,30+j*3,shade,1)
      l(6-j,27+j*3,10-j,28+j*3,j%2?rust:red)
    }
    l(6,29,3,38,edge)
    l(4,40,10,42,fire,1)
    b(3,16,36,11,coal)
    b(22,19,20,4,red)
    b(23,20,22,2,gold)
    for(let x=23;x<=35;x+=4){
      l(x,16,x+2,18,fire)
      l(x,25,x+2,23,red)
    }
    horn(9,19,22,11,32,7)
    horn(13,25,30,30,42,26)
    l(24,13,40,13,coal,2)
    l(24,12,40,12,fire)
    l(40,13,44,17,red,1)
    l(41,13,44,17,gold)
    eye(13,20)
    star(8,7,2,red)
    star(35,38,2,fire)
  }
  return finish()
}
