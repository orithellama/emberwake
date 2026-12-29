import {naturePanel} from './nature-panel.js'
import {items,recipes,weapons,recipeFor} from './game.js'
import {currencyLabel,moneyIcon,funds} from './currency.js'
import {itemArt} from './pack-art.js'
import {regions,province} from './regions.js'
import {ingredientPlan,ingredientsFor} from './harvests.js'
import {cargo} from './cargo.js'
import {trail} from './trail.js'
import {icon} from './art/icons.js'
import {specimen} from './wiki-art.js'
import {relics,worlds} from './lore.js'
import {trophies} from './bosses.js'

export const panelEmblems={
  hero:'helmet',collection:'chest',departure:'warp',milestones:'relic',village:'house',exchange:'coin',
  craft:'hammer',relics:'relic',realm:'crown',dispatch:'mail',domain:'hammer',council:'sword',professions:'book',adventure:'heart',
  companions:'feather',fish:'fish',hangar:'warp',money:'coin',estate:'house',loadout:'shield',upgrades:'gear',
  settings:'gear',mobile:'compass',friends:'portal',dialog:'book',encounter:'compass'
}

function split(body,el){
  const main=el('div','panelBook'),list=el('div','pageList'),right=el('section','pageRight')
  right.setAttribute('aria-live','polite')
  main.append(list,right)
  body.append(main)
  return {list,right}
}
export function craftPanel(game,body,{el,btn}){
  const {s}=game,{list,right}=split(body,el)
  const title=rec=>rec.id==='blade'?(weapons[s.gear.blade+1]||weapons[3]):recipeFor(s,rec).title
  const cards=new Map(),filters=el('div','craftGroups')
  list.before(filters)
  const category=r=>r.group||(r.output||r.id==='fire'?'Camp':'Equipment')
  const groups=['Camp','Nature','Equipment','Field gear','Planet relics','Ready']
  let current=groups[0]
  function inspect(rec,choice={}){
    for(const [recipe,card] of cards){
      const issue=game.blocked(recipe),done=issue==='Equipped'||issue==='Fully upgraded'
      card.setAttribute('aria-pressed',recipe===rec)
      const label=el('span','',title(recipe))
      if(recipe.group)label.append(el('small','craftOrigin',recipe.biome?regions[recipe.biome].climate:cargo[Object.keys(recipe.cost)[0]].origin))
      const status=!issue?'Ready':done?'Done':issue.startsWith('Visit ')?'Away':issue.startsWith('Requires Crafting')?issue.slice(-5):'Need'
      card.replaceChildren(icon(recipe.icon),label,el('small',issue&&!done?'craftLock':'',status))
    }
    const lock=game.blocked(rec,null,choice)
    const plan=recipeFor(s,rec)
    const heading=el('div','pageTitle'),copy=el('div','pageText'),needs=el('div','ingredients')
    const summary=el('div','',title(rec))
    summary.append(el('small','',rec.id==='fire'?'Firemaking · 15 XP':'Crafting'+(plan.craft?' Lv. '+plan.craft:'')+' · 15 XP'))
    heading.append(icon(rec.icon),summary)
    for(const [base,name] of [['wood','timber'],['ore','ore']]){
      if(!plan.cost[base])continue
      const select=el('select','recipeMaterial')
      select.setAttribute('aria-label','Choose '+name)
      select.append(new Option('Any '+name+' · Mix stacks',''))
      const ids=ingredientsFor(s,base)
      if(choice[base]&&!ids.includes(choice[base]))ids.push(choice[base])
      for(const id of ids)select.append(new Option(game.itemName(id)+' × '+(s.bag[id]||0),id))
      select.value=choice[base]||''
      select.onchange=()=>inspect(rec,{...choice,[base]:select.value})
      copy.append(select)
    }
    for(const [id,n] of Object.entries(ingredientPlan(s,plan.cost,choice))){
      const part=el('div',s.bag[id]<n?'missing':'')
      part.append(itemArt(id),el('span','',game.itemName(id)),el('span','',s.bag[id]+' / '+n))
      needs.append(part)
    }
    if(rec.fee){
      const n=funds(s,rec.mint),part=el('div',n<rec.fee?'missing':'')
      part.append(moneyIcon(rec.mint),el('span','',currencyLabel(rec.mint)),el('span','',n+' / '+rec.fee))
      needs.append(part)
    }
    copy.append(el('div','',rec.desc),needs)
    if(rec.biome){
      const b=regions[rec.biome]
      const where=trail(s,b.id,18)
      copy.append(el('small','craftHint',b.name+' · '+b.tip))
      if(where&&!s.inside)copy.append(btn('Locate '+b.climate.toLowerCase(),()=>game.emit('mapFocus',where)))
    }
    if(rec.mint)copy.append(el('small','craftHint',cargo[Object.keys(rec.cost)[0]].source+' Earn local money from hunts and treasure.'))
    if(current==='Equipment')copy.append(btn('Forge weapons & armor',()=>game.emit('panel','forge')))
    const make=btn(lock||'Craft item',()=>{game.craft(rec.id,choice);current==='Ready'?draw(current):inspect(rec,choice)},'action primary')
    make.disabled=!!lock
    right.replaceChildren(heading,copy,make)
  }
  function draw(group){
    current=group
    filters.replaceChildren(...groups.map(g=>btn(g,()=>draw(g),group===g?'current':'')))
    list.replaceChildren()
    list.scrollTop=0
    cards.clear()
    if(group==='Nature')return naturePanel(game,list,right,{el,btn})
    const available=recipes.filter(r=>group==='Ready'?!game.blocked(r):category(r)===group)
    if(group==='Planet relics')available.sort((a,b)=>Number(b.planet===province(s))-Number(a.planet===province(s)))
    if(group==='Field gear')available.sort((a,b)=>Number(b.biome===game.zone.biome)-Number(a.biome===game.zone.biome))
    for(const rec of available){
      const b=btn('',()=>inspect(rec),'panelChoice')
      list.append(b)
      cards.set(rec,b)
    }
    if(!available.length){
      list.append(el('div','pageGroup','No recipes ready'))
      right.replaceChildren(el('div','pageText','Check a recipe to see where its materials grow.'))
    }else inspect(group==='Camp'?available.find(rec=>!game.blocked(rec))||available[0]:available[0])
  }
  draw(current)
}

export function displayCase(s,body,{el,btn}){
  const {list,right}=split(body,el)
  const entries=[]
  function show(entry){
    for(const item of entries)item.b.setAttribute('aria-pressed',item===entry)
    const art=specimen(entry.kind,entry.index)
    art.classList.toggle('silhouette',!entry.found)
    const box=el('div','relicPortrait')
    box.append(art)
    const text=el('div','pageText')
    text.append(el('div','pageTitle',entry.name),el('small','',entry.origin),el('div','',entry.description))
    right.replaceChildren(box,text)
  }
  function add(kind,index,found,name,description){
    const entry={kind,index,found,name,description,origin:worlds[kind==='relic'?Math.floor(index/3):index].name}
    const b=btn('',()=>show(entry),'panelChoice')
    const image=specimen(kind,index)
    if(!found)image.classList.add('silhouette')
    b.append(image,el('span','',name),el('small','',found?kind==='relic'?'Found':'Active':entry.origin))
    list.append(b)
    entry.b=b
    entries.push(entry)
  }
  list.append(el('div','pageGroup','Guardian trophies · '+s.progress.filter(p=>p.boss).length+' / 4'))
  trophies.forEach((t,i)=>add('trophy',i,!!s.progress[i].boss,t.name,s.progress[i].boss?'Active · '+t.power:'Defeat '+worlds[i].boss+' to unlock this power.'))
  list.append(el('div','pageGroup','Keepsakes · '+s.relics.length+' / 12'))
  relics.forEach((r,i)=>{
    const found=s.relics.includes(i),place=['landing site','cave','dungeon'][i%3]
    add('relic',i,found,found?r.name:'Unknown relic',found?r.description:'Search the '+place+' in '+worlds[Math.floor(i/3)].name+'.')
  })
  show(entries.find(t=>t.found)||entries[0])
}
