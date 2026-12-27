import {region} from './world.js'

// Search only the cheap seed data, with no terrain or actor allocations.
export function trail(s,type,limit=36){
  for(let d=0;d<=limit;d++){
    for(let x=-d;x<=d;x++)for(let y=-d;y<=d;y+=Math.abs(x)===d?1:2*d){
      const i=s.i+x,j=s.j+y
      if(region(s.seed,s.r,i,j,s.frontier).type===type)return [i,j]
    }
  }
}
