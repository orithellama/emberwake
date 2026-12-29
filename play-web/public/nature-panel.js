import {scenery} from './art/scenery.js'
import {biomeSprite} from './art/biome-sprites.js'
import {cropRecipe,nativeCrops,plots,plant,plantIssue,waterCost,plotLimit,processCrop,plotLabel,tend,stage} from './nursery.js'
import {itemArt} from './pack-art.js'
import {label,rank} from './professions.js'
import {skillLevel} from './progression.js'
import {distance} from './world.js'
import {localBiome} from './climate.js'

// Draw the plant with the same canopy, variant and palette as the world.
function specimen(s,crop){
  const o={kind:crop.node,v:crop.v,x:0,y:0,habitat:crop.habitat||'meadow'}
  const z={r:s.r,frontier:s.frontier,biome:o.habitat}
  const src=biomeSprite(scenery(o.kind,o.v,s.r),o,z)
  const image=document.createElement('canvas')
  image.width=image.height=80
  image.className='cropPortrait'
  const ctx=image.getContext('2d')
  ctx.imageSmoothingEnabled=false
  const scale=o.kind==='tree'?1:2
  const width=src.width*scale,height=src.height*scale
  ctx.fillStyle='#180f26'
  ctx.fillRect(20,68,40,5)
  ctx.fillRect(25,73,30,2)
  ctx.drawImage(src,Math.floor(40-width/2),72-height,width,height)
  return image
}

export function naturePanel(game,list,right,{el,btn}){
  const {s}=game,crops=nativeCrops(s)
  const ready=bed=>stage(s,bed)==='ready'
  const near=bed=>!s.inside&&bed.i===s.i&&bed.j===s.j&&distance(s,bed)<=35
  const options=[...crops.values()].sort((a,b)=>Number(!s.bag[a.id])-Number(!s.bag[b.id])||
    Number(b.habitat===localBiome(s,game.zone))-Number(a.habitat===localBiome(s,game.zone)))
  if(!options.length){
    right.replaceChildren(el('div','pageText','Visit a planet to plant cuttings. Vesper has no open soil.'))
    return
  }
  function draw(selected,note=''){
    const scroll=list.scrollTop
    list.replaceChildren()
    const entry=(item,text,info)=>{
      const b=btn('',()=>draw(item),'panelChoice')
      const caption=el('span','',text)
      caption.append(el('small','craftOrigin',info))
      b.setAttribute('aria-pressed',selected===item)
      b.append(itemArt(item.id),caption)
      list.append(b)
    }
    list.append(el('div','pageGroup',game.w.name+' · '+plots(s).length+'/'+plotLimit(s)+' beds'))
    for(const bed of plots(s))entry(bed,crops.get(bed.id).name,plotLabel(s,bed))
    list.append(el('div','pageGroup','Native species · In pack'))
    for(const crop of options)entry(crop,crop.name+' × '+s.bag[crop.id],crop.zone)
    list.scrollTop=scroll
    const crop=crops.get(selected.id),r=cropRecipe(crop),n=s.bag[crop.id]
    const heading=el('div','pageTitle'),caption=el('div','',crop.name),copy=el('div','pageText')
    caption.append(el('small','',crop.zone+' · '+r.property))
    heading.append(specimen(s,crop),caption)
    right.replaceChildren(heading,copy)
    if(note)copy.append(el('div','pageGroup',note))
    if(selected!==crop){
      const bed=selected,isReady=ready(bed)
      copy.append(el('div','',plotLabel(s,bed)+' · Region '+bed.i+', '+(-bed.j)),
        el('small','craftHint','Return to this bed to harvest or water it. Press E beside the bed to clear it.'))
      if(!near(bed)){
        right.append(btn('Pin bed',()=>{
          s.pin={r:s.r,i:bed.i,j:bed.j,x:bed.x,y:bed.y}
          game.emit('save');draw(bed,'Pinned on your map')
        },'action primary'))
      }else if(isReady||!bed.due){
        const cost=waterCost(s)
        right.append(btn(isReady?'Harvest × '+(crop.node==='tree'?1:2):cost?'Water · '+cost+' flask':'Collect rain',()=>
          draw(bed,tend(game,bed,isReady?'harvest':'water')||(isReady?'Harvested '+crop.name:'Watered')),'action primary'))
      }
      return
    }
    const error=plantIssue(game,crop.id),water=waterCost(s)
    copy.append(el('div','',crop.source||'Gather this plant on '+game.w.name+'.'),
      el('small','craftHint','Grow from 1 cutting · '+crop.minutes/60+' game hours · '+(water?water+' flask drink'+(water>1?'s':''):'Free rainwater')+'. Water again after harvest.'),
      el('div','pageGroup',r.name+' · Crafting Lv. '+r.level),
      el('div','',r.amount+' × '+crop.name+' → '+r.quantity+' × '+label(r.output)))
    const actions=el('div','natureActions')
    const cultivate=btn(error||'Plant here',()=>{
      const issue=plant(game,crop.id)
      if(!issue)list.scrollTop=0
      draw(issue?crop:plots(s).at(-1),issue||'Planted · Farming Lv. '+rank(s,'farming'))
    },'action primary')
    cultivate.disabled=!!error
    const make=btn(r.name,()=>draw(crop,processCrop(game,crop.id)||'Made '+r.quantity+' × '+label(r.output)),'action')
    make.disabled=n<r.amount||skillLevel(s.skill.craft)<r.level
    actions.append(cultivate,make)
    right.append(actions)
  }
  draw(plots(s).find(ready)||options[0])
}
