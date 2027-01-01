import {icon} from './art/icons.js'
import {trackQuest} from './quest-log.js'
import {nearbyMaster,masterDestination,slayerSites,slayerMaster} from './slayer.js'
import {familyNames,hunts,masterPosts,slayerTarget,slayerRecord,slayerShop,slayerRanks,slayerTrophies} from './slayer-data.js'

export function slayerPanel(game,{book,tools,list,notice,btn,el,meter,items,offerRow,view}){
  const {s}=game,job=slayerTarget(s),record=slayerRecord(s),here=nearbyMaster(game)
  const node=(cls,text)=>el('div',cls,text)
  const tabs=node('levelTabs'),rows=new Map(items.map(offer=>[offer.key,offer]))
  const pages={jobs:job?'Contract':'Field',masters:'Masters',rewards:'Rewards'}
  view.tab??=here&&!job?'masters':'jobs'
  view.post??=here||job?.master||'harbor'
  book.classList.add('slayerBook')
  tools.firstElementChild.textContent='Slayer · '+record.rank.name
  book.append(tools,tabs,list)

  function card(title,detail,art){
    const row=node('levelEntry'),heading=node('levelReward')
    heading.append(icon(art),el('strong','',title))
    row.append(heading,node('levelInfo',detail))
    list.append(row)
    return row
  }
  function add(key){
    const offer=rows.get(key)
    if(!offer)return
    const row=offerRow(offer)
    const task=hunts[key]
    if(task?.families?.length>1)row.append(node('slayerDetail',task.families.map(f=>familyNames[f]).join(' · ')))
    if(task){
      const runs=s.lessons.slayer.completed[key]||0
      row.append(node('slayerDetail',(task.xp+2*game.rank('slayer')+record.rank.bonus)+' base XP per kill'+(runs?' · Completed '+runs+'×':'')))
      const trophy=slayerTrophies[key]
      if(trophy&&!runs)row.append(node('activityCost','First completion · '+trophy.name+'. '+trophy.effect))
    }
    list.append(row)
  }
  function track(row,place,master=false){
    const {i,j,name}=place,same=s.i===i&&s.j===j&&!s.inside
    const marker=btn(same?'Here · '+i+', '+(-j):'Track · '+i+', '+(-j),()=>{
      const result=trackQuest(game,{id:'slayer',target:[i,j],title:(master?'Slayer master · ':'Slayer · ')+name})
      notice.textContent=result||'Step outside to set a pin.'
      notice.scrollIntoView({block:'nearest'})
    },'action')
    marker.disabled=same
    marker.setAttribute('aria-label',(same?'Here · ':'Track ')+name)
    row.append(marker)
  }
  function masterCard(key){
    const m=masterDestination(s,key)
    const row=card(m.name+' · '+m.title,m.place+' · '+m.location+'. '+m.brief,m.art)
    row.append(node('slayerDetail','Slayer '+m.level+' · '+slayerRanks[m.rank].name+' rank'))
    if(here===key)row.append(node('activityStatus',job?'Speaking to this master':'Choose an assignment below.'))
    else{
      row.append(node('levelInfo','Look for the gold ! near the central road.'))
      track(row,m,true)
    }
  }
  function jobs(){
    if(!job){
      card('Field contracts','Take a short hunt anywhere. Visit Masters for longer assignments, including the 500-zombie hunt.','skull')
      for(const [key,h] of Object.entries(hunts))if(!h.master)add(key)
    }else{
      const summary=card(job.name,job.detail,'skull'),goal=job.count+' / '+job.need
      summary.append(node('slayerDetail',goal+(job.done?' · Complete':'')),meter(job.count/job.need,job.name,goal))
      if(job.families){
        summary.append(node('levelInfo','Issued by '+slayerMaster(s.lessons.contract.world,job.master).name+' · Return to any '+masterPosts[job.master].title+' post.'))
        for(const key of job.families)summary.append(node('levelInfo',familyNames[key]+' · '+(job.tally[key]||0)))
        summary.append(node('slayerDetail','All listed enemies count together on every planet.'))
      }
      add('lure')
      if(!job.done)for(const site of slayerSites(s,job)){
        const row=card(site.name,site.targets,'map')
        track(row,site)
      }
      if(job.done&&job.master)masterCard(job.master)
      add('claim')
      if(!job.done){
        const cancel=btn('Abandon contract…',()=>{
          const confirm=offerRow(rows.get('abandon'))
          const keep=btn('Keep hunting',()=>confirm.replaceWith(cancel),'action')
          confirm.append(keep)
          cancel.replaceWith(confirm)
        },'action')
        list.append(cancel)
      }
    }
    add('reward')
    add('tool')
  }
  function masters(){
    const posts=node('levelTabs')
    for(const [key,p] of Object.entries(masterPosts)){
      const button=btn(p.location,()=>{view.post=key;draw()},'')
      button.setAttribute('aria-pressed',view.post===key)
      posts.append(button)
    }
    list.append(posts)
    masterCard(view.post)
    if(job){
      const row=card(job.name,job.done?'Collect your pay first.':'Finish or abandon your current assignment first.','skull')
      row.append(btn('View contract',()=>{view.tab='jobs';draw()},'action'))
      return
    }
    for(const [key,h] of Object.entries(hunts))if(h.master===view.post)add(key)
  }
  function rewards(){
    list.append(node('slayerBalance',record.balance+' marks available · '+record.total+' contracts · Streak '+record.streak))
    const rank=card(record.rank.name+' · '+record.earned+' lifetime marks',
      'Get 50% more crowns on every fifth contract and double on every tenth. Abandoning a contract resets the streak.','crown')
    if(record.next)rank.append(node('activityStatus',record.next.name+' in '+(record.next.marks-record.earned)+' marks'),
      meter(record.earned/record.next.marks,'Slayer rank',record.earned+' / '+record.next.marks))
    for(const r of slayerRanks)rank.append(node('levelInfo',r.name+' · '+r.marks+' marks · +'+r.bonus+' XP per kill'))
    add('reward')
    add('tool')
    card('Spend marks','Spending marks never lowers your rank. Supplies go directly into your backpack.','coin')
    for(const r of slayerShop)add(r.id)
    for(const [key,t] of Object.entries(slayerTrophies)){
      const owned=s.lessons.slayer.completed[key]
      card(t.name,(owned?'Earned · ':'Complete “'+hunts[key].name+'” · ')+t.effect,t.art)
    }
  }
  function draw(){
    for(const b of tabs.children)b.setAttribute('aria-pressed',b.dataset.tab===view.tab)
    list.replaceChildren(notice)
    if(view.tab==='masters')masters()
    else if(view.tab==='rewards')rewards()
    else jobs()
    list.scrollTop=0
  }
  for(const [tab,label] of Object.entries(pages)){
    const b=btn(label,()=>{view.tab=tab;draw()},'')
    b.dataset.tab=tab
    tabs.append(b)
  }
  draw()
}
