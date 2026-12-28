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

// Keep simulation time independent of presentation. On a touch screen let
// the world settle to 30 draws/s after five quiet seconds. Carry the
// fractional frame forward on 90/120 Hz displays and wake on first input.
export class TouchFrames{
  constructor(){this.wake()}
  wake(){
    this.quietSince=null
    this.due=0
    this.resting=false
  }
  draw(now,active){
    if(active)this.quietSince=null
    else this.quietSince??=now
    const resting=!active&&now-this.quietSince>=5000
    if(this.resting!==resting){this.resting=resting;this.due=0}
    if(now+.8<this.due)return false
    const step=1000/(resting?30:60)
    this.due=(this.due&&now-this.due<step?this.due:now)+step
    return true
  }
}

// Pixel count bounds the cost of oversized shops and decks. The entry limit
// bounds tiny canvases. Moving a hit once per draw keeps repeated trees from
// churning Map entries for every instance.
export class SpriteCache extends Map{
  constructor(maxCount,maxPixels){
    super()
    this.maxCount=maxCount
    this.maxPixels=maxPixels
    this.pixels=0
    this.frame=0
  }
  get(key){
    const entry=super.get(key)
    if(!entry)return
    if(entry.frame!==this.frame){
      super.delete(key)
      entry.frame=this.frame
      super.set(key,entry)
    }
    return entry.image
  }
  set(key,image){
    if(this.has(key))this.delete(key)
    const area=image.width*image.height
    while(this.size&&(this.size>=this.maxCount||this.pixels+area>this.maxPixels))this.delete(this.keys().next().value)
    this.pixels+=area
    return super.set(key,{image,area,frame:this.frame})
  }
  delete(key){
    const previous=super.get(key)
    if(previous)this.pixels-=previous.area
    return super.delete(key)
  }
  clear(){
    super.clear()
    this.pixels=0
  }
}

// Distance along the current heading until a translated tile first touches
// the viewport. A corner can miss completely despite being close on one axis.
export function approachDistance(left,top,right,bottom,w,h,dx,dy){
  if((!dx&&(left>w||right<0))||(!dy&&(top>h||bottom<0)))return Infinity
  const enter=Math.max(0,dx>0?(left-w)/dx:dx<0?right/dx:0,dy>0?(top-h)/dy:dy<0?bottom/dy:0)
  const exit=Math.min(dx>0?right/dx:dx<0?(left-w)/dx:Infinity,dy>0?bottom/dy:dy<0?(top-h)/dy:Infinity)
  return enter<=exit?enter:Infinity
}
