import {sampleRows} from './map-terrain.js'

// Each request holds a bounded strip of the current view. Assets, saves,
// simulation state and live zone objects never cross the worker boundary.
self.onmessage=({data})=>{
  const {worldSeed,r,frontier,n,m,points,relief,span=1}=data
  const stride=n*m*(relief?5:4)
  const pixels=new Uint8ClampedArray(points.length*stride)
  let start=0
  for(const [i,j] of points){
    const end=start+stride
    sampleRows({worldSeed,r,frontier,i,j,continent:true},n,m,pixels.subarray(start,end),0,m,span)
    start=end
  }
  self.postMessage(pixels,[pixels.buffer])
}
