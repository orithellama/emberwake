// Keep the final frame over the next scene while its first frame is drawn.
export function dissolve(canvas){
  const veil=document.createElement('canvas')
  veil.className='flightVeil'
  veil.width=canvas.width;veil.height=canvas.height
  veil.getContext('2d').drawImage(canvas,0,0)
  document.querySelector('#world').append(veil)
  const fade=veil.animate([{opacity:1},{opacity:0}],{duration:matchMedia('(prefers-reduced-motion:reduce)').matches?100:480,easing:'ease-in-out'})
  fade.onfinish=fade.oncancel=()=>veil.remove()
}
