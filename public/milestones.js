import {campaign,acts,engineStep,endings} from './kingdoms.js'
import {icon} from './art/icons.js'
import {journalScene} from './art/journal.js'
import {worlds,relics} from './lore.js'
import {skillLevel,skillThreshold} from './progression.js'
import {fieldbookData} from './wilds.js'
import {surveys} from './starfields.js'

// A view of existing save records. Spending a resource or cooking a fish
// must never revoke an achievement. No rewards or extra save keys here.
export function milestoneEntries(s){
  const entries=[]
  let group
  const add=(id,name,art,picture,value,goal,hint,done,panel,link,realm=s.r)=>{
    const count=Math.min(goal,Math.max(0,value))
    entries.push({id,name,group,art,picture,count,goal,hint:count===goal?done:hint,
      achieved:count===goal,panel,link,realm})
  }
  const first=s.progress[0],sigils=s.progress.filter(p=>p.boss).length
  const frontier=Number.isInteger(s.frontier)
  const adventure=frontier&&!s.journey?'map':'journal',route=adventure==='map'?'World map':'Quest log'
  const next=worlds.find((w,i)=>!s.progress[i].boss)
  group='Story'
  if(s.journey){
    let offset=0
    for(const [i,[name,,lead]] of acts.entries()){
      const count=campaign.filter(e=>e.act===i).length
      const hint=s.journey.step<offset?'Complete '+acts[i-1]?.[0]+' to begin.':campaign[s.journey.step]?.task
      add('act-'+i,name,'book','letter',s.journey.step-offset,count,hint,lead,'journal','Story')
      offset+=count
    }
    const a=s.journey.orders
    add('orders','Five orders','crown','villager',a.steps.reduce((n,v)=>n+v,0),125,
      'Accept a local case in Story. Complete its field work and report outdoors at the named district.',
      'Every order has received your last report.','journal','Story')
    add('blueprints','Under the roads','chest','letter',a.research,50,
      'Finish two and five jobs in each case to reveal the caches. Track them in Story.',
      'Every blueprint has been recovered.','journal','Story')
  }else add('letter','First delivery','mail','letter',+!!first.letter,1,
    'Follow the gold arrow to Sporewick in Bloomreach. Read Nell’s envelope outside the house.',
    'You found Nell’s first letter in Sporewick. It’s safe in your postbag.',
    first.letter?'letters':adventure,first.letter?'Letters':route,0)
  const grounded=s.journey&&s.journey.step<engineStep
  add('drive','Moth flies again','warp','ship',grounded?0:[first.boss,s.gear.warp].filter(Boolean).length,2,
    grounded?'Finish Act I in Bloomreach and recover the Seed Sigil.':first.boss?'Open Craft and repair the warp drive with 3 timber, 2 ore and 1 aether.':
      'Free the Briar Stag in Bloomreach to recover the Seed Sigil. Then repair the warp drive.',
    'The Seed Sigil powers your warp drive. Take off and ascend to reach the star chart.',
    grounded?adventure:s.gear.warp?'hangar':first.boss?'craft':adventure,grounded?route:s.gear.warp?'Ships':first.boss?'Craft':route,0)
  add('court','The Black Post','crown','crown',s.crown?.stage||0,8,
    s.crown?.stage?'Follow the royal investigation in the quest log. Reach the verdict at court.':
      'Meet King Orren north of Petalport square to start the royal investigation.',
    'The verdict has been delivered. The fate of the Black Post is sealed.',adventure,route,0)
  add('sigils','Keeper of sigils','gem','guardian',sigils,worlds.length,
    next?'Recover the '+next.sigil+' on '+next.name+'. Follow the quest log to the guardian.':'',
    'You have freed every guardian on the four story worlds.',adventure,route,Math.min(sigils,worlds.length-1))
  add('lowbell','The last bell','sun','angel',+!!s.ended,1,
    s.journey?'Finish all six acts and ring the bell at the landing on The Hush.':sigils===worlds.length?'Return to Moth in the Hush. Ring the bell at the helm.':'Recover the four guardian sigils. Then ring the bell aboard Moth.',
    s.journey?endings[s.journey.ending]?.[1]:'Lowbell is home. Your voyage continues beyond the last gate.',adventure,route,3)

  group='Skills'
  const trained=['wood','ore','gather'].filter(k=>skillLevel(s.skill[k])>=2)
  add('gather','Living off the land','axe','hero',trained.length,3,
    !trained.includes('wood')?'Fell trees to reach Woodcutting Lv. 2. Train Mining and Herbalism to the same level.':
      !trained.includes('ore')?'Mine ore deposits to reach Mining Lv. 2. Train Herbalism to the same level.':
      'Gather mushrooms and wildflowers to reach Herbalism Lv. 2.',
    'Woodcutting, Mining and Herbalism have all reached level 2.', 'skills','Skills')
  add('fire','Ember keeper','fire','fire',s.skill.fire,skillThreshold(2),
    'Reach Firemaking Lv. 2. Light campfires on clear, dry ground with two timber apiece.',
    'You reached Firemaking Lv. 2. Use your skill to kindle the sanctuary fire.','craft','Craft')
  add('craft','Workshop hand','hammer','chest',skillLevel(s.skill.craft),5,
    'Reach Crafting Lv. 5 by brewing tonics and making equipment.',
    'You reached Crafting Lv. 5. Visit the forge to work with rarer materials.','craft','Craft')
  add('species','Eight silver scales','fish','hero',s.fishing?.caught.filter(Boolean).length||0,8,
    'Catch eight different fish. Visit new waters and check the fishing journal for missing species.',
    'You have recorded eight species. Cooking a catch keeps its journal entry.','fish','Fish')
  add('companion','Kindred spirits','feather','villager',s.companions?.roster.length||0,1,
    'Train Hunting by defeating enemies. Mix bait and offer it to a wild companion.',
    'You have a companion. Visit your roster to choose who travels with you.','companions','Companions')

  group='Combat'
  add('foes','First patrol','sword','slime',s.kills,10,
    'Defeat ten enemies. Start outside town and dodge when a foe winds up.',
    'Ten foes defeated. Try a new technique in the fighting book.','grimoire','Fighting book')
  add('fighter','Battle tested','shield','demon',skillLevel(s.skill.combat),10,
    'Reach Combat Lv. 10 by defeating enemies and finishing guild patrols.',
    'You reached Combat Lv. 10. Look for tougher hunting grounds on your map.','skills','Skills')
  const schools=['sword','gun','staff'].map(k=>skillLevel(s.mastery?.[k]||0))
  add('schools','Three disciplines','grimoire','wraith',schools.filter(n=>n>=5).length,3,
    'Train Swordsmanship, Archery and Magic to Lv. 5. Switch weapons and land hits with each style.',
    'Your three weapon skills have all reached Lv. 5.','grimoire','Fighting book')
  add('veteran','Hundred blades','skull','crawler',s.kills,100,
    'Defeat 100 enemies. Use the hunt markers on the world map to find new opponents.',
    'One hundred foes fell on your travels.','map','World map')
  add('master','Weapon master','staff','guardian',Math.max(...schools),20,
    'Reach Lv. 20 in Swordsmanship, Archery or Magic. Use that attack style in combat.',
    'Your strongest weapon skill reached level 20.','grimoire','Fighting book')

  group='Discovery'
  // When visiting a survey planet, the campaign records are parked in
  // s.campaign. Count the active surface once and every parked surface once.
  const regions=[s,s.campaign,...Object.values(s.surfaces||{})].reduce((n,a)=>n+Object.keys(a?.seen||{}).length,0)
  const stamps=fieldbookData({s:frontier?{...s,discoveries:s.campaign?.discoveries}:s})
  const planets=s.space?.planets||[],complete=planets.filter(p=>p.survey===7).length
  add('areas','Off the beaten path','map','hero',regions,25,
    'Visit 25 distinct areas. Roads, new settlements and interiors all count.',
    'You put twenty-five places on the map.','map','World map')
  add('stamps','Missing pages','book','letter',stamps.found,stamps.sites.length,
    'Solve a field encounter of each kind on the story worlds. Look for mint question marks.',
    'Your fieldbook holds every fragment of Nell’s letter.','fieldbook','Fieldbook')
  add('keepsakes','Cabinet of curiosities','relic','chest',new Set(s.relics).size,relics.length,
    'Open treasure chests across the four story worlds to collect every keepsake.',
    'Your keepsake collection is complete.','relics','Keepsakes')
  add('survey','Beyond the gate','compass','portal',complete,1,
    'Land on a survey planet. Record the soil, fossil and telescope readings at the three marked sites.',
    'You completed your first planetary survey.',frontier?'survey':'map',frontier?'Survey':'Star chart')
  add('atlas','Across the stars','chart','ship',complete,surveys.length,
    'Take all three readings on each of the '+surveys.length+' survey planets.',
    'All survey planets are charted. Every reading is safely recorded.',frontier?'survey':'map',frontier?'Survey':'Star chart')
  return entries
}

export function milestones(game,body,{el,btn,openPanel}){
  const rows=milestoneEntries(game.s)
  const earned=rows.filter(row=>row.achieved).length
  const root=el('div','msBook'),filters=el('div','msTabs'),stage=el('div','msStage')
  const list=el('div','msList'),detail=el('section','msDetail')
  const summary=el('div','msTotal')
  summary.append(icon('star'),el('span','',earned+' / '+rows.length))
  summary.setAttribute('aria-label',earned+' of '+rows.length+' milestones earned')
  detail.setAttribute('aria-live','polite')
  list.setAttribute('role','group')
  list.setAttribute('aria-label','Milestones')
  stage.append(list,detail)
  root.append(filters,stage)
  body.append(root)

  function meter(row){
    const bar=el('div','msMeter'),fill=el('i')
    fill.style.width=100*row.count/row.goal+'%'
    bar.append(fill)
    return bar
  }
  const pictures=new Map()
  function inspect(row){
    for(const tile of list.children)tile.setAttribute('aria-pressed',String(tile.dataset.id===row.id))
    const scene=el('div','msScene')
    const key=row.realm+row.picture
    if(!pictures.has(key))pictures.set(key,journalScene(row,row.realm))
    const status=row.achieved?'Earned':row.count?'In progress':'Not started'
    scene.append(pictures.get(key),el('span','msTag',status))
    const text=el('div','msCopy'),numbers=el('div','msCount')
    numbers.append(el('span','',row.achieved?'Complete':'Next objective'),
      el('span','',row.count+' / '+row.goal+(row.id==='fire'?' XP':'')))
    text.append(el('h3','',row.name),numbers,meter(row),el('p','',row.hint))
    const jump=btn(row.link+'  ›',()=>openPanel(row.panel),'action primary')
    jump.dataset.target=row.panel
    detail.dataset.earned=String(row.achieved)
    detail.replaceChildren(scene,text,jump)
    detail.scrollTop=0
  }
  function choose(group){
    for(const button of filters.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.group===group))
    const choices=rows.filter(r=>group==='All'||r.group===group)
    const selection=choices.find(r=>!r.achieved)||choices[0]
    list.replaceChildren()
    for(const row of choices){
      const tile=btn('',()=>inspect(row),'msTile')
      tile.dataset.id=row.id
      tile.dataset.earned=String(row.achieved)
      const badge=el('span','msBadge'),label=el('span','msTitle',row.name)
      badge.append(icon(row.art))
      const ratio=row.achieved?'Earned':row.count+'/'+row.goal
      tile.append(badge,label,el('span','msValue',ratio),meter(row))
      tile.setAttribute('aria-label',row.name+' · '+ratio)
      list.append(tile)
    }
    inspect(selection)
    const active=list.querySelector('[aria-pressed=true]')
    // Wait for the player menu to attach before measuring the final phone layout.
    requestAnimationFrame(()=>{
      if(!active.isConnected)return
      list.scrollTop=active===list.firstChild?0:Math.max(0,active.offsetTop-(list.clientHeight-active.offsetHeight)/2)
    })
  }
  for(const group of ['All',...new Set(rows.map(row=>row.group))]){
    const button=btn(group,()=>choose(group),'msTab')
    button.dataset.group=group
    filters.append(button)
  }
  filters.append(summary)
  choose('All')
}
