import {icon} from './art/icons.js'
import {positionClock} from './hud-readouts.js'
import {performanceHudEnabled} from './performance-preference.js'

// Illustrate the map without loading terrain generation or a campaign.
function village(canvas){
  const g=canvas.getContext('2d')
  const ink='#1a122c',gold='#ffd25d'
  const box=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)}
  function disk(x,y,r,color){
    for(let j=-r;j<=r;j++){
      const d=Math.floor(Math.sqrt(r*r-j*j))
      box(x-d,y+j,2*d+1,1,color)
    }
  }
  for(const [r,color] of [[60,ink],[58,'#aa7f96'],[56,'#513955'],[54,ink],[52,'#77ad74']])
    disk(60,60,r,color)
  g.save()
  g.beginPath();g.arc(60.5,60.5,52,0,2*Math.PI);g.clip()
  box(24,40,85,4,'#d3976d');box(38,23,4,56,'#d3976d');box(78,23,4,56,'#d3976d')
  for(let x=7;x<=113;x++){
    const y=Math.round(79+4*Math.sin(x*.11)+3*Math.cos(x*.26))
    box(x,y,1,40,'#ffdc98');box(x,y+3,1,40,'#54cccb');box(x,y+6,1,40,'#4888b3')
  }
  box(56,42,9,50,'#d3976d')
  for(const x of [28,47,65,85]){
    box(x,27,9,9,'#644269');box(x-1,25,11,5,'#ff8977');box(x+3,32,3,4,gold)
  }
  for(const [x,y] of [[12,58],[21,50],[29,62],[23,67],[91,70],[102,57],[93,53],[48,18]]){
    disk(x,y,3,'#26435b');disk(x,y-1,2,'#51c69d')
  }
  for(const [x,y,color] of [[45,53,gold],[79,47,'#75ffe7'],[60,60,'#fffbe4']]){
    disk(x,y,4,ink);disk(x,y,2,color)
  }
  g.restore()
  for(const [x,y] of [[4,60],[60,4],[116,60],[60,116]])disk(x,y,2,y===4?'#ff734e':gold)
}

export function previewHud(){
  const fragment=document.importNode(document.getElementById('hudSample').content,true)
  const hud=fragment.getElementById('hud'),toast=fragment.getElementById('toast')
  for(const n of hud.querySelectorAll('[data-icon]'))n.prepend(icon(n.dataset.icon))
  const count=document.getElementById('titleOnline').textContent.split(' · ')[1]
  positionClock(hud.querySelector('#clock'),8*60+15)
  hud.querySelector('.playerTotal').textContent=count||'—'
  hud.querySelector('#performanceHud').hidden=!performanceHudEnabled
  const hotbar=hud.querySelector('#hotbar')
  const icons=['sword','axe','pick','potion','shroom','fire','bow','grimoire']
  for(const [i,name] of icons.entries()){
    const slot=document.createElement('button')
    slot.className=i?'slot':'slot active'
    const key=document.createElement('small'),count=document.createElement('strong')
    key.textContent=i+1
    count.textContent=({potion:5,shroom:12,fire:10})[name]||''
    slot.append(icon(name),key,count)
    hotbar.append(slot)
  }
  village(hud.querySelector('#minimap canvas'))
  return {hud,toast}
}
