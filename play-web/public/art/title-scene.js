import {scarf} from './scarf.js'
import {waterfalls} from './waterfalls.js'
import {clouds} from './title-clouds.js'

// The same 1672 × 941 illustration sits behind both menus. Place small
// canvases in its coordinate system so the browser handles every crop.
export function titleScene(landing){
  if(landing.querySelector('.titleWind'))return
  const art=landing.querySelector('#titleArt')||new Image()
  if(!art.src)art.src='./title.webp'
  const layer=document.createElement('div')
  layer.className='titleWind'
  layer.setAttribute('aria-hidden','true')
  function surface(name,x,y,w,h){
    const canvas=document.createElement('canvas')
    canvas.className=name
    canvas.width=w;canvas.height=h
    Object.assign(canvas.style,{
      left:x/1672*100+'%',top:y/941*100+'%',width:w/1672*100+'%',height:h/941*100+'%'
    })
    layer.append(canvas)
    return canvas.getContext('2d')
  }

  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let cloth,water,sky,frame,prev=0,elapsed=0
  function draw(now){
    frame=requestAnimationFrame(draw)
    if(prev&&now-prev<1000/24)return
    if(prev)elapsed+=Math.min(now-prev,100)/1000
    prev=now
    cloth(elapsed)
    water(elapsed)
    sky(elapsed)
  }
  function sync(){
    cancelAnimationFrame(frame)
    layer.hidden=reduced.matches
    if(landing.hidden||document.hidden||layer.hidden||!art.naturalWidth||!art.complete)return
    if(!cloth){
      if(!document.createElement('canvas').getContext('2d'))return
      cloth=scarf(surface)
      water=waterfalls(surface)
      try{
        sky=clouds(surface,art)
      }catch(error){
        // Some privacy settings block sampling the sky from the backdrop.
        if(error.name!=='SecurityError')throw error
        sky=()=>{}
      }
    }
    prev=0
    frame=requestAnimationFrame(draw)
  }
  landing.insertBefore(layer,landing.querySelector('#embers'))
  new MutationObserver(sync).observe(landing,{attributes:true,attributeFilter:['hidden']})
  reduced.addEventListener('change',sync)
  document.addEventListener('visibilitychange',sync)
  if(!art.complete)art.addEventListener('load',sync,{once:true})
  sync()
}
