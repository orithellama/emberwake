// Bundle a small, independent set of links into the public HTML. The first
// visitors can browse before the full guide (planet art, recipes, etc.) loads.
import {icon} from '../public/art/icons.js'
import {accents} from '../public/wiki-accents.js'

export function opening({count,topics,entries}){
  if(location.hash||location.search)return
  const get=id=>document.getElementById(id)
  const element=(tag,cls,text='')=>{
    const el=document.createElement(tag)
    el.className=cls
    el.textContent=text
    return el
  }
  get('welcome').hidden=false
  get('count').textContent=count
  for(const [topic,total] of topics){
    const link=element('a','category')
    link.href=topic==='All'?'./':'?category='+encodeURIComponent(topic)
    if(topic==='All')link.setAttribute('aria-current','page')
    link.append(icon(accents[topic][0]),element('span','',topic==='All'?'All entries':topic),element('strong','',total))
    get('sections').append(link)
  }
  const batch=element('div','batch')
  for(const [id,title,category,art,label] of entries){
    const link=element('a','card'),frame=element('div','art')
    link.href='#'+id
    const tone=accents[category][1]
    link.style.setProperty('--tone',tone)
    link.style.setProperty('--halo',tone+'25')
    const image=icon(art)
    frame.style.setProperty('--w',Math.round(image.width*2.6)+'px')
    frame.style.setProperty('--h',Math.round(image.height*2.6)+'px')
    frame.append(image)
    link.append(frame,element('span','label',title),element('span','role',label))
    batch.append(link)
  }
  get('grid').replaceChildren(batch)
}
