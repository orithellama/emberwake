import test from 'node:test'
import assert from 'node:assert/strict'
import {generate,layout,region,W,H,areaAt} from '../public/world.js'
import {paving,wards} from '../public/districts.js'
import {continent,landscape,mapMaterial,surfacePalette,terrainBlock} from '../public/art/continents.js'
import {occupiedBase} from '../public/obstacles.js'

test('a courier can follow the painted routes from the harbor through a wilderness bridge to the next valley',t=>{
  const before=globalThis.document
  t.after(()=>{globalThis.document=before})
  globalThis.document={createElement:()=>({getContext:()=>({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}
  })})}
  // Four rows cover two river valleys. Test what actually got painted,
  // including the steps, the town walk, the bridge deck and its approaches.
  const step=4,w=4*W/step,h=4*H/step
  const road=new Uint8Array(w*h)
  const index=(x,y)=>(x+W*2.5)/step+(y+H/2)/step*w
  for(let i=-2;i<=1;i++)for(let j=0;j<=3;j++){
    const z=generate(413,0,i,j,'',true,landscape)
    continent(z)
    const ink=surfacePalette(z)
    for(let v=0;v<H;v+=step)for(let u=0;u<W;u+=step){
      const row=ink[u+v*W]>>3
      if(row!==9&&row!==12&&row!==26&&row!==31)continue
      const x=u-W/2,y=v-H/2
      if(terrainBlock(z,x,y)||occupiedBase(z,x,y))continue
      road[index(i*W+x,j*H+y)]=1
    }
  }
  const queue=[index(0,0)]
  assert.ok(road[queue[0]])
  road[queue[0]]=2
  for(let n=0;n<queue.length;n++){
    const p=queue[n]
    for(const delta of [-1,1,-w,w]){
      if(delta===-1&&p%w===0||delta===1&&(p+1)%w===0)continue
      if(road[p+delta]!==1)continue
      road[p+delta]=2
      queue.push(p+delta)
    }
  }
  // The old fixed-length ramp ended in grass south of this specific deck.
  for(const [x,y] of [[-136,112],[164,120],[-2*W-32,H+196],[-2*W-32,H+288]]){
    assert.equal(road[index(x,y)],2,'route to '+[x,y])
  }
  for(const y of [H/2,2*H+H/2]){
    for(let x=-2*W;x<=W;x+=step){
      let linked=false
      for(let v=y-88;v<=y+88;v+=step)if(road[index(x,v)]===2){linked=true;break}
      assert.ok(linked,'dry path near '+[x,y])
    }
  }
})

test('district streets reach the next district or finish at a turning, and atlas paving follows the same plan',()=>{
  for(const seed of [413,106,668,7]){
    const {city:[c,d],village:[a,b]}=layout(seed,0,true)
    for(const [i,j] of [[c,d],[c,d-1],[c-1,d],[c+1,d],[a,b],[a+1,b],[a-1,b]]){
      const z=generate(seed,0,i,j,'',true,landscape)
      if(!wards.includes(z.type))continue
      const tile=region(seed,0,i,j)
      for(const side of [-1,1]){
        const linked=wards.includes(areaAt(seed,0,i+side,j,true))
        assert.equal(!!paving(z,side*(W/2-1),0),linked)
      }
      for(const [x,y] of [[0,0],[24,0],[0,56]]){
        assert.ok(paving(z,x,y))
        assert.equal(mapMaterial(tile,x,y,true),'road')
      }
    }
  }
})
