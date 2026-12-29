import {paths,titles,sets,masteries,suitBonus,combatLevel,normalizeHero,validCourierName} from './hero.js'
import {dyes,masks,lenses} from './art/heraldry.js'
import {actor} from './art/actors.js'
import {heroPose} from './art/motion.js'
import {icon} from './art/icons.js'
import {combatOdds} from './bloodsteel.js'
import {drawnStyle,equippedWeapon} from './gear.js'
import {selected,tempo} from './disciplines.js'
import {culture} from './cultures.js'

export function heroPanel(game,body,{btn,el,openPanel,save,begin,online}){
  const {s}=game,h=s.hero,lv=combatLevel(s),badges=titles(s),skills=masteries(s)
  const shell=el('div',begin?'courierBook creating':'courierBook'),profile=el('div','courierSheet')
  const portrait=btn('',()=>{dir=(dir+1)%4;paint()},'courierTurn')
  portrait.setAttribute('aria-label','Turn courier')
  let dir=0,commitName
  const display=el('h3'),tag=el('div','courierTitle'),tabs=el('div','tabs'),list=el('div','courierList')
  function paint(){
    // Trim the empty area reserved for weapons raised during an attack.
    const frame=actor('hero',s.gear.blade,0,dir,heroPose(s)),crop=el('canvas')
    crop.width=43;crop.height=36
    crop.getContext('2d').drawImage(frame,(crop.width-frame.width)>>1,crop.height-frame.height-2)
    portrait.replaceChildren(crop,el('span','','↻'))
    display.textContent=h.name
    tag.textContent=badges[h.title][0]+' · '+paths[h.path].name
  }
  function change(key,value){
    Object.assign(h,normalizeHero(s,{...h,[key]:value}))
    paint()
    save()
  }
  const label=(text,detail)=>{const n=el('div','courierLabel',text);n.append(el('strong','',detail));return n}
  profile.append(portrait,display,tag,label('Combat level',lv+' / 99'),label('Courier level',s.level),
    ...begin?[btn('Start journey',()=>{if(!commitName||commitName())begin()},'action primary')]:[btn('Skill guide',()=>openPanel('skills')),btn('Collection',()=>openPanel('collection'),'action primary')])
  const details=el('div','courierDetails')
  details.append(tabs,list)
  shell.append(profile,details)
  body.append(shell)
  paint()
  const note=text=>list.append(el('p','desc',text))
  const title=text=>list.append(el('h3','',text))
  function addRow(art,name,desc,control){
    const row=el('div','courierRow'),copy=el('div')
    copy.append(el('strong','',name),el('small','',desc))
    row.append(icon(art),copy)
    if(control)row.append(control)
    list.append(row)
  }
  function ledger(){
    const tool=drawnStyle(s),odds=combatOdds(s),set=suitBonus(s)
    const attack=tool&&selected(s,tool)
    const weapon=tool?equippedWeapon(s,tool)?.name||'Standard weapon':s.slot===1?'Axe':'Pickaxe'
    addRow(tool||'axe',weapon,attack?attack.name+' · '+Math.round(tempo(s,attack).delay*1000)+' ms per attack':'Gathering tool equipped')
    const grid=el('div','courierStats')
    const guard=1-game.damageTakenFactor
    grid.append(label('Damage',attack?game.damageFor(tool,attack):game.damage('sword',false,true)),
      label('Resistance',Math.round(guard*100)+'%'),label('Critical',odds.critical+'%'),label('Accuracy',odds.accuracy+'%'),
      label('Dodge',odds.dodge+'%'),label('Max mana',game.maxMana))
    list.append(grid)
    const levels=el('div','courierMobileLevels','Combat '+lv+' / 99 · Courier '+s.level)
    list.append(levels)
    note('Base hit and chances before target defenses, consumables and special attacks.')
    title('Armor set')
    if(set)addRow('shield',set.name,Object.entries(sets[set.style]).map(([key,n])=>'+'+n+(key==='power'?' damage':'% '+key)).join(' · '))
    else note('Wear the matching helmet, torso and legs of a uniform to activate its set bonus.')
    title('Kingdom standing')
    const visited=new Map()
    const add=(a,z)=>{if(a&&!visited.has(a.name))visited.set(a.name,[culture(z),a])}
    add(s.realms[s.r],s)
    const realms=s.campaign?.realms||s.realms
    realms.forEach((a,r)=>add(a,{r}))
    for(const [frontier,entry] of Object.entries(s.surfaces||{}))add(entry.realms?.[entry.r],{frontier:Number(frontier)})
    for(const [c,a] of visited.values())addRow('crown',a.name+' · '+a.rep+' standing',c.faith+' · '+(a.war?'At war':'At peace'))
  }
  function editCourierName(){
    const edit=el('div','courierName'),input=el('input')
    input.setAttribute('aria-label','Courier name');input.value=h.name;input.maxLength=18
    const rename=commitName=()=>{const next=input.value.trim()
      if(!validCourierName(next)){
        input.setCustomValidity('Start with a letter or number. Use up to 18 letters, numbers, spaces, hyphens or apostrophes.')
        input.reportValidity();return false
      }
      if(next!==h.name)change('name',next)
      input.blur();return true
    }
    input.oninput=()=>input.setCustomValidity('')
    input.onkeydown=e=>{if(e.key==='Enter')rename()}
    edit.append(input,btn('Save name',rename,'action primary'))
    list.append(edit)
  }
  function style(){
    title(begin?'Create your courier':'Change your look')
    if(online)addRow('gear','Pilot name','Manage your one-time name change in Settings.',btn('Settings',()=>openPanel('settings'),'action'))
    else editCourierName()
    for(const [key,text,options,tone] of [['mask','Mask',masks,2],['eyes','Lens',lenses,1],['dye','Scarf',dyes.map(d=>d[0]),2]]){
      const group=el('div','dyeSwatches')
      const name=el('span','',text)
      group.append(name)
      options.forEach((value,i)=>{
        const b=btn('',()=>{
          change(key,i)
          for(const n of group.querySelectorAll('button'))n.setAttribute('aria-pressed',String(n===b))
        },'dyeSample')
        b.style.setProperty('--dye',!i&&key!=='dye'?(key==='mask'?'#fff3ce':'#63e9ff'):dyes[i][tone])
        b.title=value+' '+text.toLowerCase()
        b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(h[key]===i))
        group.append(b)
      })
      list.append(group)
    }
    note('Your colors travel with you. Helmets and uniforms can cover the mask and scarf. Tap the portrait to turn.')
  }
  function choose(key,i,page,locked=false){
    const b=btn(h[key]===i?'Active':locked?'Locked':'Wear',()=>{
      const top=list.scrollTop
      change(key,i);show(page);list.scrollTop=top
    },h[key]===i?'action primary':'action')
    if(key==='path'&&!locked&&h[key]!==i)b.textContent='Choose'
    b.disabled=locked||h[key]===i
    return b
  }
  function pathsPage(){
    const locked=lv<10||!game.canRest()
    note(lv<10?'Unlock a path at Combat 10. Train Combat, Defense and your best weapon skill.':locked?'Leave danger to switch paths.':'Switch here while safe. Only the matching active weapon triggers a path.')
    paths.forEach((p,i)=>addRow(p.art,p.name+' · '+p.label,p.detail,choose('path',i,2,locked)))
  }
  function rewards(){
    title('Titles')
    badges.forEach(([name,desc,ok],i)=>addRow('crown',name,desc,choose('title',i,3,!ok)))
    title('Mastery capes')
    note('Reach level 99 in a skill to earn its cape. Each has its own woven crest.')
    if(h.cape)list.append(btn('Remove cape',()=>{change('cape',0);show(3)}))
    skills.map(({name,level},i)=>({name,level,i})).sort((a,b)=>b.level-a.level).forEach(({name,level,i})=>
      addRow('star',name+' cape','Level '+level+' / 99',choose('cape',i+1,3,level!==99)))
  }
  function show(page){
    if(commitName&&!commitName())return
    commitName=null
    list.replaceChildren()
    Array.from(tabs.children).forEach((b,i)=>{b.className=i===page?'current':'';b.setAttribute('aria-pressed',String(i===page))})
    ;[ledger,style,pathsPage,rewards][page]()
    list.scrollTop=0
  }
  ;['Stats','Style','Paths','Awards'].forEach((name,i)=>tabs.append(btn(name,()=>show(i))))
  show(begin?1:0)
}
