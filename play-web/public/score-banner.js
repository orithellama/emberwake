import {sky} from './art/sky.js'
import {mountains} from './art/mountains.js'
import {actor} from './art/actors.js'
import {scenery} from './art/scenery.js'
import {royal} from './art/royal.js'

export function paintBanner(c){
  const g=c.getContext('2d')
  const realm=3
  g.imageSmoothingEnabled=false
  g.drawImage(sky(c.width,126,realm),0,0)
  g.drawImage(mountains(c.width,106,realm),0,3)
  function place(img,x,y,scale=1){
    const w=Math.round(scale*img.width),h=Math.round(scale*img.height)
    g.drawImage(img,x-Math.floor(w/2),y-h,w,h)
  }
  place(royal('palace'),506,87,.65)
  place(scenery('house',2),555,93,.62)
  place(scenery('tree',2),463,93,.72)
  place(scenery('tree',1),371,95,.87)
  place(scenery('tree',3),590,102,1.15)
  for(let x=0;x<c.width;x++){
    const y=Math.round(91+Math.sin(x*.063)*2+Math.cos(x*.17))
    g.fillStyle='#311e38'
    g.fillRect(x,y,1,14)
    g.fillStyle=x%6?'#db6c74':'#ffc470'
    g.fillRect(x,y,1,1)
    if(x%9===0)g.fillRect(x,y-(x%4),1,3)
  }
  place(scenery('bush'),562,96,.75)
  place(scenery('flower'),534,94,.86)
  place(scenery('bush'),379,98,.95)
  place(actor('hero',0,1,1),410,92,1.25)
  place(actor('chest',0,1,0),440,94,.86)
}
