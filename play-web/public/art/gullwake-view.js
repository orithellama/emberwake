import {islandScene} from './rookery.js'
import {stations} from '../island-lessons.js'

// Render the graduated island once on approach, with the beacon lit and
// no lesson markers or controls. Blend the shallows into the world sea.
export function distantIsland(){
  const scene=document.createElement('canvas')
  islandScene(scene,stations,{}).draw({overview:true,flyover:true,station:stations.length,time:1})
  const island=document.createElement('canvas')
  island.width=704;island.height=480
  const g=island.getContext('2d')
  g.drawImage(scene,(island.width-scene.width)/2,(island.height-scene.height)/2)
  g.globalCompositeOperation='destination-in'
  for(const axis of [0,1]){
    const gradient=g.createLinearGradient(0,0,axis?0:island.width,axis?island.height:0)
    gradient.addColorStop(0,'transparent')
    gradient.addColorStop(.07,'black')
    gradient.addColorStop(.93,'black')
    gradient.addColorStop(1,'transparent')
    g.fillStyle=gradient
    g.fillRect(0,0,island.width,island.height)
  }
  return island
}
