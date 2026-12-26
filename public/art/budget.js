// Measure only active play. Ignore a pause, a tab switch or a single costly
// first frame. Step down sooner than stepping back up to avoid oscillation.
export class GraphicsBudget{
  constructor(max,automatic=true){
    this.max=this.detail=max
    this.automatic=automatic
    this.reset()
  }
  reset(){
    this.elapsed=this.frames=this.slow=this.fast=0
  }
  observe(ms){
    if(!this.automatic||this.max===1)return false
    if(!(ms>0&&ms<250)){this.reset();return false}
    this.elapsed+=ms
    this.frames++
    if(this.elapsed<1000)return false
    const rate=this.frames*1000/this.elapsed
    this.elapsed=this.frames=0
    this.slow=rate<37?this.slow+1:0
    this.fast=rate>54?this.fast+1:0
    const next=this.slow>=3?Math.max(1,this.detail-1):this.fast>=12?Math.min(this.max,this.detail+1):this.detail
    if(next===this.detail)return false
    this.detail=next
    this.reset()
    return true
  }
}
