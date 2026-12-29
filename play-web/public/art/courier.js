import {actor} from './actors.js'
import {heroPose} from './motion.js'

// The combat canvas includes space above and beside the courier for swings.
// Frame the same equipped sprite tightly for portraits and menu artwork.
export function courierPortrait(s,pose=heroPose(s)){
  const sprite=actor('hero',s.gear.blade,0,0,pose)
  const c=document.createElement('canvas')
  const tall=pose.includes('|helmet,u')
  c.width=tall?27:25;c.height=tall?33:29
  c.getContext('2d').drawImage(sprite,(c.width-sprite.width)>>1,c.height-sprite.height)
  return c
}
