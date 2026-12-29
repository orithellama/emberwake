import {refinement,canRefine,refine} from './refining.js'
import {guildSupplies} from './guild-supplies.js'
import {raw} from './harvests.js'
import {fieldMaterials,fieldRecipes} from './regions.js'
import {cargo} from './cargo.js'
import {bestBuyer} from './imports.js'
import {icon} from './art/icons.js'
import {itemArt} from './pack-art.js'
import {items,manaPotionGain} from './game.js'
import {supplies} from './wiki-items.js'
import {plants,usePlant} from './botany.js'
import {rarityOrder} from './heirlooms.js'
import {gearInfo,gearRequirement,materials,tiers,bonuses,wearable as slots,canEquip,equip,forgePanel,canSalvage,salvage,salvageYield,handNotes,maxMana} from './gear.js'
import {compareGear} from './gear-comparison.js'
import {equipment,gearPlaces} from './equipment.js'
import {workshopItems} from './professions.js'
import {rares} from './scarcity.js'
import {fishGuide,fishRarity,fishValue,dishes,openFishing} from './fishing.js'
import {capacity,stacks,moveStack,dropStack,atLocker,packUpgrades,upgradePack,fitsPack} from './pack.js'

export function describe({id,count}){
  const [kind,num]=id.split(':'), n=Number(num)
  const item={id,count,art:()=>itemArt(id),group:'Materials',color:'#ffe3a4',tier:0}
  if(id==='escapeScroll')return {...item,name:'Scroll of Escape',type:'Quest item · Dungeons',bonus:'Consumes no backpack space.',text:'Return to this dungeon entrance. Pick it up and open Dungeons after collecting your loot. Starting a rematch replaces it.'}
  if(raw[id]&&!fieldMaterials[id]){
    const a=raw[id]
    const plant=plants[a.base]
    return {...item,name:a.name,color:a.color,type:'Native material · '+a.origin,tier:1,
      group:plant||a.base==='shroom'?'Food':'Materials',text:a.source+(plant?' '+plant.description:''),
      bonus:'Use directly in basic recipes or process for workshop orders. Foreign villages pay an import premium.'}
  }
  if(fieldMaterials[id]){
    const a=fieldMaterials[id],recipe=fieldRecipes.find(r=>r.biome===a.biome)
    return {...item,name:a.name,color:a.color,type:'Field material · '+a.origin,tier:1,text:a.source,bonus:'Collect two to make '+recipe.title+' in Craft → Field gear.'}
  }
  if(cargo[id]){
    const a=cargo[id]
    const {buyer,peak}=bestBuyer(id)
    return {...item,name:a.name,color:a.color,type:'Trade material · '+a.origin,tier:1,text:a.source,bonus:buyer+' pays '+peak+' crowns each. Check Chart → Trade routes for demand.'}
  }
  if(kind==='gear'){
    const g=gearInfo(n)
    return {...item,gear:g,group:'Gear',name:g.name,color:g.color||tiers[g.tier].color,tier:rarityOrder.indexOf(g.rarity),
      type:g.rarity+' · '+g.type+' · Lv. '+g.level,bonus:bonuses(g.bonus),
      text:g.heirloom?g.passive+' · Requires '+g.skill+' '+g.need:g.mythic?g.passive+' · F '+g.special+' · '+g.effect+' · Requires '+g.skill+' '+g.need:
        g.uniform!=null?g.skill+' '+g.need+' · '+g.lore:
        g.guild?g.lore+' · Guild quests → Workshop':g.nightfire?'Crawler fire. Hits with this weapon burn for 5 damage each second for 4 seconds. Hitting again refreshes the burn.':handNotes[g.slot]||materials[g.material].lore}
  }
  if(kind==='metal')return {...item,name:materials[n].name,
    type:'Forge material',text:materials[n].lore,bonus:'Enhances '+materials[n].trait+' when forged.'}
  if(kind==='fish')return {...item,name:fishGuide[n][0],group:'Food',
    type:fishRarity[n%4]+' · Catch',tier:n%4,text:fishGuide[n][2],bonus:'Sell for '+fishValue[n%4]+' crowns or cook by a fire.'}
  if(kind==='meal')return {...item,name:dishes[n][0],group:'Food',
    type:'Cooked meal',text:'A hearty dish to eat on the trail.',bonus:'+'+dishes[n][1]+' HP · −'+(35+n*10)+' hunger'}
  if(rares[id])return {...item,name:rares[id].name,type:'Rare component',tier:2,color:tiers[2].color,
    text:rares[id].source,bonus:'Used in high-tier forging and upgrades.'}
  if(guildSupplies[id])return {...item,name:guildSupplies[id][0],type:'Guild supply',text:guildSupplies[id][3],bonus:guildSupplies[id][2]}
  if(workshopItems[id])return {...item,name:workshopItems[id][0],type:'Workshop supply',text:workshopItems[id][2]+'.'}
  if(plants[id])return {...item,name:plants[id].name,group:'Food',type:'Wild harvest',text:plants[id].description,bonus:plants[id].source}
  if(id==='manaPotion')return {...item,name:items[id],group:'Food',type:'Consumable',color:'#92dcff',
    text:'Restores 40% of max mana. Use here or in a quick slot.'}
  const heal=id==='potion'||id==='shroom'
  return {...item,name:items[id],group:heal?'Food':'Materials',type:heal?'Consumable':id==='flower'?'Herb':'Crafting material',
    text:supplies[id][1],bonus:heal?(id==='potion'?'+36 HP':' +14 HP · −20 hunger'):supplies[id][2]}
}

function decorateSlot(cell,item,el){
  cell.dataset.item=item.id
  cell.title=item.name+' × '+item.count
  cell.setAttribute('aria-label',cell.title)
  cell.style.setProperty('--tint',item.color)
  if(item.tier)cell.classList.add('graded')
  cell.append(item.art())
  if(item.count>1)cell.append(el('span','packQty',item.count>=10000?Math.floor(item.count/1000)+'k':item.count))
}

const orderings={
  'Pack order':null,'Newest':null,
  'Rarest':(a,b)=>b.tier-a.tier,
  'Level':(a,b)=>a.gear.level-b.gear.level,
  'Quantity':(a,b)=>b.count-a.count,
  'Name':(a,b)=>a.name.localeCompare(b.name)
}

function rowControls(shelf,grid,tools,scroll,{btn,el}){
  shelf.tabIndex=0
  shelf.setAttribute('aria-label','Backpack slots')
  const pager=el('div','packPager'), range=el('span')
  range.title='Visible rows'
  const up=btn('',()=>shift(-1),''),down=btn('',()=>shift(1),'')
  up.setAttribute('aria-label','Scroll items up')
  down.setAttribute('aria-label','Scroll items down')
  pager.append(up,range,down)
  tools.append(pager)
  // Restore after the footer has its final height, or the last row can
  // slip below the shelf when equipping an item on a short screen.
  shelf.scrollTop=scroll
  let step=0,rows=0
  function shift(direction){
    shelf.scrollTop=(Math.round(shelf.scrollTop/step)+direction)*step
    update()
  }
  function update(){
    const y=shelf.scrollTop,max=shelf.scrollHeight-shelf.clientHeight
    pager.hidden=max<2
    if(pager.hidden)return
    up.disabled=y<1
    down.disabled=y>=max-1
    const first=Math.max(0,Math.floor((y+1)/step))
    const last=Math.min(rows,Math.ceil(rows-(max-y+1)/step))
    const label=(first+1)+'–'+last+' / '+rows
    if(range.textContent!==label)range.textContent=label
  }
  function measure(){
    if(!shelf.isConnected)return observer.disconnect()
    const layout=getComputedStyle(grid)
    rows=Math.ceil(grid.childElementCount/layout.gridTemplateColumns.split(' ').length)
    step=parseFloat(getComputedStyle(grid.firstElementChild).height)+parseFloat(layout.rowGap)
    update()
  }
  const observer=new ResizeObserver(measure)
  observer.observe(shelf)
  shelf.addEventListener('scroll',update,{passive:true})
  measure()
  return observer
}

export function packPanel(game,body,{btn,el,openPanel,close},armory,forge,wearing=false){
  const {s}=game
  const header=body.previousElementSibling, heading=header.firstElementChild
  heading.prepend(icon(armory?'sword':'bag'))
  const count=el('span','packCount'), purse=el('span','packPurse')
  const expand=btn('Upgrade',()=>{mode=mode==='Upgrade'?'':'Upgrade';draw()},'packExpand')
  header.lastElementChild.before(count,purse,expand)
  const stage=el('div','packStage')
  body.append(stage)
  let filter=forge?'Forge':wearing?'Equipped':armory?'Pack':'All', sort=armory?'Newest':'Pack order', slot=0
  let mode='', selection='', view='', observer
  function draw(receipt){
    observer?.disconnect()
    const key=[filter,sort,slot].join('/')
    const before=view===key&&stage.querySelector('.packShelf')
    const scroll=before?.scrollTop||0
    const index=before?[...before.querySelectorAll('[data-item]')].findIndex(o=>o.dataset.item===selection):-1
    view=key
    const all=stacks(s), limit=capacity(s), locker=Object.entries(s.pack.locker).map(([id,count])=>({id,count}))
    count.textContent=all.length+' / '+limit
    count.classList.toggle('full',all.length>=limit)
    purse.replaceChildren(icon('coin'),s.bag.coin.toLocaleString('en-US'))
    expand.textContent=mode==='Upgrade'?'Back':packUpgrades[s.pack.tier]?'Upgrade':'Max pack'
    const left=el('div','packLeft'), bar=el('div','packFilters')
    const detail=el('section','packDetail')
    detail.setAttribute('aria-live','polite')
    stage.replaceChildren(left,detail)
    left.append(bar)
    const gear=all.filter(o=>o.id.startsWith('gear:'))
    const wearing=Object.values(s.armory.equipped)
    const filters=armory?[['Pack',gear.length],['Equipped',wearing.length+'/'+gearPlaces],['Forge']]:
      [['All'],['Food'],['Materials'],['Bank',locker.length]]
    for(const [key,n] of filters){
      const b=btn(key+(n==null?'':' · '+n),()=>{
        if(key==='Bank')return openPanel('bank')
        filter=key;mode='';slot=0;selection='';draw()
      },'')
      b.setAttribute('aria-pressed',filter===key)
      bar.append(b)
    }
    stage.classList.toggle('smith',filter==='Forge'&&mode!=='Upgrade')
    if(filter==='Equipped'&&!mode){
      equipment(game,left,detail,{btn,openPanel,refresh:()=>{
        const held=stacks(s)
        bar.children[0].textContent='Pack · '+held.filter(o=>o.id.startsWith('gear:')).length
        bar.children[1].textContent='Equipped · '+Object.keys(s.armory.equipped).length+'/'+gearPlaces
        count.textContent=held.length+' / '+capacity(s)
        count.classList.toggle('full',held.length>=capacity(s))
        purse.replaceChildren(icon('coin'),s.bag.coin.toLocaleString('en-US'))
        expand.textContent=packUpgrades[s.pack.tier]?'Upgrade':'Max pack'
      }})
      return
    }
    if(stage.classList.contains('smith')){
      const forge=el('div','smithBody')
      stage.replaceChildren(bar,forge)
      forgePanel(game,forge,draw,id=>{
        filter='Pack';selection='gear:'+id;sort='Newest';slot=0;draw()
      },compareGear)
      return
    }
    let list=(armory?gear:all).map(describe)
    if(filter==='Food'||filter==='Materials')list=list.filter(o=>o.group===filter)
    if(armory&&slot)list=list.filter(o=>o.gear.slot===slots[slot-1].id)
    if(orderings[sort])list.sort(orderings[sort])
    const visible=list
    const frame=el('div','packFrame'),shelf=el('div','packShelf'),grid=el('div','packGrid'),tools=el('div','packTools')
    left.append(frame,tools)
    frame.append(shelf)
    shelf.append(grid)
    function choose(label,options,value,fn){
      const control=el('select','packPicker')
      control.setAttribute('aria-label',label+' · '+value)
      for(const option of options)control.append(new Option(option,option))
      control.value=value
      control.onchange=()=>{fn(control.value);draw()}
      tools.append(control)
    }
    choose('Sort',armory?['Newest','Rarest','Level','Name']:['Pack order','Rarest','Quantity','Name'],sort,v=>sort=v)
    if(armory){
      const names=['All gear',...slots.map(o=>o.label)]
      choose('Slot',names,names[slot],v=>slot=names.indexOf(v))
    }
    tools.append(el('span','',(limit-all.length)+' free slots'))
    const cells=[]
    for(let i=0;i<limit;i++){
      const item=visible[i]
      if(!item){grid.append(el('div','packSlot empty'));continue}
      const cell=btn('',()=>{mode='';show(item)},'packSlot')
      decorateSlot(cell,item,el)
      cell.oncontextmenu=e=>{
        e.preventDefault()
        mode=''
        show(item)
        // Reuse the live action buttons so confirmations and bank restrictions
        // are identical to the detail pane, even with an upgraded backpack.
        stage.querySelector('.packContext')?.remove()
        const menu=el('div','packContext')
        menu.setAttribute('role','group')
        menu.setAttribute('aria-label',item.name)
        const dismiss=()=>{menu.remove();cell.focus({preventScroll:true})}
        menu.append(btn('Inspect',dismiss,''))
        for(const action of detail.querySelectorAll('.packActions button')){
          const option=el('button','',action.textContent)
          option.disabled=action.disabled
          option.onclick=()=>{dismiss();action.click()}
          menu.append(option)
        }
        stage.append(menu)
        const bounds=stage.getBoundingClientRect()
        const x=e.clientX-bounds.left,y=e.clientY-bounds.top
        menu.style.left=Math.max(0,Math.min(x,stage.clientWidth-menu.offsetWidth))+'px'
        menu.style.top=Math.max(0,Math.min(y,stage.clientHeight-menu.offsetHeight))+'px'
        menu.onfocusout=ev=>{if(!menu.contains(ev.relatedTarget))menu.remove()}
        menu.onkeydown=ev=>{if(ev.key==='Escape'){ev.stopPropagation();dismiss()}}
        menu.firstChild.focus({preventScroll:true})
      }
      grid.append(cell)
      cells.push(cell)
    }
    observer=rowControls(shelf,grid,tools,scroll,{btn,el})
    const nearby=visible[Math.min(index,visible.length-1)]||visible[0]
    function focusItem(id){
      selection=id
      for(const cell of cells)cell.setAttribute('aria-pressed',cell.dataset.item===selection)
      detail.replaceChildren()
      detail.scrollTop=0
    }
    function show(item){
      focusItem(item?.id||'')
      expand.textContent=packUpgrades[s.pack.tier]?'Upgrade':'Max pack'
      if(!item){
        const title=filter==='Equipped'?'Nothing equipped':'No matching items'
        const hint=armory?'Find gear in chests or forge a piece from local materials.':'Try another filter or gather supplies on your travels.'
        detail.append(icon(armory?'shield':'bag'),el('h3','',title),el('div','',hint))
        return
      }
      const {id,gear:g}=item
      const worn=g&&wearing.includes(g.id)
      const top=el('div','packHero'), thumb=el('div','packThumb'), name=el('h3','',item.name)
      thumb.append(item.art())
      const meta=el('div','packMeta')
      meta.append(el('small','',item.type),name,el('span','','In pack × '+item.count))
      top.append(thumb,meta)
      detail.style.setProperty('--tint',item.color)
      const copy=el('div','packCopy')
      const actions=el('div','packActions')
      // The portrait can scroll away on a short screen while Equip stays put.
      if(g)copy.append(top)
      else detail.append(top)
      detail.append(copy,actions)
      if(item.bonus)copy.append(el('div','packBonus',item.bonus))
      if(g)copy.append(compareGear(s,g))
      copy.append(el('div','',item.text))
      function action(text,fn,disabled=false){
        const b=btn(text,fn,'action'+(actions.childElementCount?'':' primary'))
        b.disabled=disabled
        actions.append(b)
        return b
      }
      if(g){
        if(!worn){
          const ready=canEquip(s,g.id)
          const lock=gearRequirement(s,g)
          action(lock?'Locked':ready?'Equip':'Pack full',()=>{if(equip(game,g.id))draw()},!ready).title=lock
        }
      }else if(raw[id]){
        const base=raw[id].base
        if(plants[base])action('Eat',()=>{usePlant(game,id,{...plants[base],name:raw[id].name});draw()})
        if(base==='shroom')action('Eat shroom',()=>{game.hot(4,false,id);draw()},s.hp>=game.max&&!s.adventure.hunger)
        action('Recipes',()=>openPanel('craft'))
        if(!refinement(id))action('Village market',()=>openPanel('village'))
      }else if(plants[id]){
        action('Use',()=>{usePlant(game,id);draw()})
      }else if(id==='manaPotion'){
        const max=maxMana(s),mana=Math.floor(s.adventure.mana)
        copy.prepend(el('div','packBonus',mana>=max?'Mana is full':'Mana '+mana+' / '+max+' · +'+manaPotionGain(s,max)+' MP now'))
        action('Drink mana potion',()=>{if(game.drinkMana())draw()},mana>=max)
      }else if(id==='potion'||id==='shroom'){
        action(id==='potion'?'Drink tonic':'Eat shroom',()=>{game.hot(id==='potion'?3:4);draw()},
          s.hp>=game.max&&(id==='potion'||!s.adventure.hunger))
      }else if(id.startsWith('fish:'))action('Catch',()=>openFishing(game,'Catch'))
      else if(id.startsWith('meal:'))action('Meals',()=>openFishing(game,'Meals'))
      else if(rares[id]||id.startsWith('metal:'))action('Go to forge',()=>openPanel('forge'))
      else if(guildSupplies[id])action('Guild quests',()=>openPanel('guild'))
      else if(workshopItems[id])action('Professions',()=>openPanel('professions'))
      else action('Recipes',()=>openPanel('craft'))
      const available=item.count
      if(available){
        if(g)action('Salvage',()=>salvagePanel(item))
        const plan=refinement(id)
        if(plan)action('Refine',()=>{
          actions.replaceChildren()
          const ready=canRefine(s,id)
          copy.replaceChildren(el('div','packBonus','1 '+item.name+' → 1 '+plan.name),
            el('div','',ready?'Consumes one piece for the forge. Extra finds go on the ground if your pack is full.':'Free a slot for the forge material.'))
          if(plan.cargo)copy.append(el('div','desc',plan.chance+'% chance of '+plan.cargo.name))
          action('Refine one',()=>{
            const result=refine(game,id)
            if(result)draw({refined:result})
          },!ready)
          action('Cancel',()=>show(item))
        })
        const drop=n=>{if(dropStack(game,id,n))close()}
        action('Drop',()=>{
          if(available===1&&!g?.nightfire&&!g?.mythic&&!g?.heirloom)return drop(1)
          actions.replaceChildren()
          copy.scrollTop=0
          copy.replaceChildren(el('div','packBonus','Leave '+item.name+' on the ground?'),
            el('div','','Pick it back up with E or tap the item.'))
          action('Drop one',()=>drop(1))
          if(available>1)action('All × '+available,()=>drop(available))
          action('Cancel',()=>show(item))
        })
      }
      if(available&&atLocker(game)){
        action('Deposit',()=>{if(moveStack(game,id))draw()},!game.canRest())
        if(!game.canRest())copy.append(el('small','','Leave combat to store this stack.'))
      }
    }
    // Keep the spent item's name and artwork for the receipt, even if it
    // was the last copy. Read the material balance from the live inventory.
    function salvagePanel(item,previous){
      const g=item.gear,done=previous!=null
      const stock=s.armory.stock[g.material],before=done?previous:stock
      const gain=done?stock-before:salvageYield(g),after=before+gain
      const material='metal:'+g.material,name=materials[g.material].name
      const remaining=visible.find(o=>o.id===item.id)
      focusItem(remaining?.id||'')
      const sheet=el('section','salvageView'),heading=el('div','salvageTitle',done?'Salvage complete':'Salvage')
      heading.prepend(icon(done?'star':'hammer'))
      const source=el('div','salvageSource'),result=el('div','salvageResult')
      source.style.setProperty('--tint',item.color)
      result.dataset.material=material
      result.classList.toggle('credited',done)
      const part=el('div','salvageCaption')
      part.append(el('small','',done?'Dismantled × 1':'Dismantle × 1'),el('div','',item.name))
      source.append(item.art(),part)
      const caption=el('div','salvageCaption')
      caption.append(el('strong','salvageGain','+'+gain+' '+name),el('div','salvageTotals','In pack · '+before+' → '+after))
      result.append(itemArt(material),caption)
      const note=el('div','salvageNote'),actions=el('div','packActions')
      if(done){
        note.textContent='Added to your backpack.'
        actions.append(btn('Done',()=>show(remaining||nearby),'action primary'))
        if(remaining)actions.append(btn('Salvage again',()=>salvagePanel(remaining)))
      }else{
        const ready=canSalvage(s,g.id)
        note.textContent=ready?'Dismantling is permanent.':'Free a slot for the material.'
        const apply=btn('Dismantle one',()=>{
          if(salvage(game,g.id))draw({item,previous:stock})
          else salvagePanel(item)
        },'action primary')
        apply.disabled=!ready
        actions.append(apply,btn('Cancel',()=>show(item)))
      }
      sheet.append(heading,source,result,note,actions)
      detail.append(sheet)
    }
    if(receipt?.item)return salvagePanel(receipt.item,receipt.previous)
    if(!mode){
      show(visible.find(o=>o.id===selection)||nearby)
      if(receipt?.refined)(detail.querySelector('.packCopy')||detail).prepend(el('div','packBonus',receipt.refined))
      return
    }
    const next=packUpgrades[s.pack.tier]
    const upgrade=el('div','packUpgrade'), summary=el('div','packCopy')
    upgrade.append(icon('bag'),el('h3','',next?.name||packUpgrades.at(-1).name))
    summary.append(el('div','packBonus',next?limit+' → '+(limit+7)+' slots':'All '+limit+' slots unlocked'))
    if(next)summary.append(el('div','','Requires courier level '+next.level+' and '+next.coin+' crowns.'))
    summary.append(el('div','','Matching items stack. Equipped gear, your wallet and permanent upgrades take no backpack space.'))
    detail.append(upgrade,summary)
    if(next){
      const apply=btn('Buy · '+next.coin+' crowns',()=>{if(upgradePack(game)){mode='';draw()}},'action primary')
      apply.disabled=s.level<next.level||s.bag.coin<next.coin
      detail.append(apply)
    }
  }
  draw()
}

// Both panes operate on the same ledgers as the backpack. Viewing the vault
// while travelling is read-only. The bank allows partial transfers.
export function bankPanel(game,body,{btn,el,openPanel}){
  const {s}=game, limit=capacity(s), canTrade=atLocker(game)&&game.canRest()
  const header=body.previousElementSibling
  header.firstElementChild.prepend(icon('coin'))
  header.lastElementChild.before(btn('Backpack',()=>openPanel('inventory'),'packExpand'))
  const toolbar=el('div','bankTools'), amount=el('div','packFilters')
  const find=el('input','bankFind')
  find.type='search';find.placeholder='Search items';find.setAttribute('aria-label','Search items')
  const vault=el('div','bankShelves'), footer=el('div','bankTransfer'), note=el('div','bankNote')
  let quantity=1, selected, withdraw=false, page=0
  toolbar.append(find,amount)
  body.append(toolbar,vault,footer,note)
  find.oninput=()=>{page=0;selected=null;draw()}
  const amounts=new Map()
  for(const n of [1,5,10,Infinity]){
    const b=btn(n===Infinity?'All':'×'+n,()=>{quantity=n;draw()},'')
    amounts.set(n,b);amount.append(b)
  }
  function draw(){
    for(const [n,b] of amounts)b.setAttribute('aria-pressed',quantity===n)
    const carried=stacks(s), safe=Object.entries(s.pack.locker).map(([id,count])=>({id,count}))
    vault.replaceChildren()
    footer.replaceChildren()
    const cells=[]
    for(const isBank of [false,true]){
      const stock=isBank?safe:carried
      const pane=el('section','bankPane'), shelf=el('div','packShelf'), grid=el('div','packGrid')
      const title=el('div','bankTitle',isBank?'Bank · '+stock.length:'Backpack · '+stock.length+' / '+limit)
      pane.append(title,shelf)
      shelf.append(grid)
      vault.append(pane)
      const q=find.value.toLowerCase().trim()
      let list=stock.map(describe).filter(o=>!q||o.name.toLowerCase().includes(q))
      if(isBank){
        const pages=Math.max(1,Math.ceil(list.length/28))
        page=Math.min(page,pages-1)
        if(pages>1){
          const prev=btn('‹',()=>{page--;draw()},''),next=btn('›',()=>{page++;draw()},'')
          prev.disabled=!page;next.disabled=page===pages-1
          title.append(prev,el('span','',(page+1)+' / '+pages),next)
        }
        list=list.slice(page*28,page*28+28)
      }
      for(const item of list){
        const b=btn('',()=>select(item,isBank),'packSlot')
        decorateSlot(b,item,el)
        grid.append(b)
        cells.push({item,b,isBank})
      }
      for(let i=list.length;i<(isBank?28:limit);i++)grid.append(el('div','packSlot empty'))
    }
    const initial=cells.find(c=>c.isBank===withdraw&&c.item.id===selected)||
      cells.find(c=>c.isBank===withdraw)||cells[0]
    select(initial?.item,initial?.isBank||false)
    function select(item,bank){
      selected=item?.id
      withdraw=bank
      for(const c of cells)c.b.setAttribute('aria-pressed',c.item===item)
      footer.replaceChildren()
      note.textContent=canTrade?'Branches share your vault. Equipped pieces stay on your character.':
        'View only · Visit a bank to deposit or withdraw items.'
      if(!item){footer.append(el('span','',find.value?'No matching items':'No items yet'));return}
      const summary=el('div','bankSummary',item.name)
      summary.append(el('div','',item.type+' · '+item.count+' held'))
      const n=Math.min(item.count,quantity)
      const blocked=bank&&!fitsPack(s,{[item.id]:n})
      const label=blocked?'Pack full':(bank?'Withdraw ':'Deposit ')+n
      const transfer=btn(label,()=>{
        if(moveStack(game,item.id,bank,n)){
          game.sound('loot')
          draw()
          note.textContent=(bank?'Withdrew ':'Deposited ')+n+' × '+item.name
        }
      },'action primary')
      transfer.disabled=!canTrade||!n||blocked
      footer.append(item.art(),summary,transfer)
    }
  }
  draw()
}
