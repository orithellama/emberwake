import {encounterSites,encounterSite} from './encounter-land.js'
import {distance,hash,monsters,resources,solid} from './world.js'
import {terrainBlock,landscape} from './art/continents.js'
import {localIngredient} from './harvests.js'
import {fitsPack,packFull} from './pack.js'
export {encounterSites,encounterSite}

export const raidQuests={
  bandits:{type:'Bandit camp',title:'The stolen post',art:'mail',backdrop:'camp',coin:52,xp:65,loot:'wood',
    task:'Search both red tents for the stolen mail',leader:'Defeat the camp chief',finish:'Open the post strongbox',
    detail:'Toll collectors have ambushed the mail coach. Search the tents on opposite sides of the fire and take the key from their chief. Free the letters from the gold lockbox.'},
  pirates:{type:'Pirate village',title:'The captain’s chart',art:'sword',backdrop:'shipwreck',coin:74,xp:80,loot:'ore',
    task:'Search the sailmaker and the counting house',leader:'Defeat the pirate captain',finish:'Recover the chart from the captain’s chest',
    detail:'Two crews each kept half of the sailing orders. Rifle both huts and defeat the captain to unlock the chest. The chart inside reveals the combination for the island vault.'},
  graveyard:{type:'Graveyard',title:'Bells for the missing',art:'skull',backdrop:'graveyard',coin:85,xp:95,loot:'flower',
    task:'Light three memorials in the order on the crypt',leader:'Defeat the graveyard leader',finish:'Open the crypt and return the names of the dead',
    detail:'Grave robbers erased three names from the register. Read the central crypt, then light the west, north and east memorials in the order it gives. A wrong flame extinguishes the others.'},
  island:{type:'Island',title:'The last light',art:'compass',backdrop:'sanctuary',coin:110,xp:130,loot:'crystal',
    task:'Restore both signal beacons',leader:'Defeat the island leader',finish:'Open the lighthouse treasury',
    detail:'Take the chart from the pirate village, then head east across the channel. Your skiff launches as you step into the water. Relight the two beacons, defeat their guardian and recover the lighthouse fund.'}
}
const defeated=1,paid=16
const lights=['West','North','East']
const sequence=(s,p)=>[[0,2,1],[1,0,2],[2,1,0],[1,2,0],[0,1,2],[2,0,1]][hash(s.seed,p.i,p.j,88)%6]
const count=p=>p.kind==='graveyard'?3:2
export const raidComplete=(s,p)=>!!(s.changes[p.id]&paid)
const port=s=>encounterSites(s).find(p=>p.kind==='pirates')
const chartMissing=(s,p)=>p.kind==='island'&&!raidComplete(s,port(s))
const objectsFound=(s,p)=>Array.from({length:count(p)},(_,n)=>!!(s.changes[p.id]&(2<<n))).filter(Boolean).length
export function raidEntries(game){
  const {s}=game
  return encounterSites(s).map(p=>{
    const q=raidQuests[p.kind],complete=raidComplete(s,p),n=objectsFound(s,p),needed=count(p)
    const target=chartMissing(s,p)?port(s):p
    const steps=[]
    if(p.kind==='island')steps.push(['Recover the chart at '+port(s).name,target===p])
    steps.push([q.task+' · '+n+'/'+needed,n===needed],[q.leader,!!(s.changes[p.id]&defeated)],[q.finish,complete])
    return {id:p.id,title:q.title,art:q.art,backdrop:q.backdrop,type:q.type+' · '+p.name,
      objective:complete?p.name+' secured':steps.find(row=>!row[1])?.[0],detail:q.detail,steps,
      status:complete?'Complete':s.changes[p.id]?'In progress':'Available',done:complete,
      target:complete?null:[target.i,target.j],rewards:[['coin',q.coin+' crowns'],['star',q.xp+' XP']]}
  })
}

function sync(s,z){
  const p=z.encounterSite,q=raidQuests[p.kind],bits=s.changes[p.id]|0
  for(const o of z.objects){
    if(!o.siteObject)continue
    const n=o.slot
    o.lit=!!(bits&(n<0?paid:2<<n))
    o.prompt=n>=count(p)?'Read the orders':n<0?o.lit?'Treasury emptied':q.finish:
      p.kind==='graveyard'?lights[n]+' memorial'+(o.lit?' · Lit':''):
      p.kind==='island'?o.lit?'Beacon lit':'Light beacon':
      o.lit?'Already searched':p.kind==='bandits'?'Search the tent':n?'Search the counting house':'Search the sailmaker'
  }
}

export function populateEncounterSite(g,z){
  const p=encounterSite(z)
  if(!p||z.encounterSite)return
  z.encounterSite=p
  // Retain harvested IDs, camps, stashes, ships and dropped stacks. Only
  // natural scenery within the clearing is suppressed while it is in use.
  z.objects=z.objects.filter(o=>{
    if(o.camp||o.placed||o.story||o.bed)return true
    if(!resources.includes(o.kind)&&!['peak','rock','stump'].includes(o.kind))return true
    const channel=Math.abs(o.y)<37&&(p.kind==='pirates'&&o.x>120||p.kind==='island'&&o.x< -120)
    if(!channel&&(Math.abs(o.x)>=158||Math.abs(o.y)>=104)&&landscape(z,o.x,o.y)!=='water')return true
    // Harvest timers were restored before this clearing was placed. Keep
    // obsolete nodes out of both local and shared regrowth queues.
    z.regrowing?.delete(o)
    return false
  })
  const clear=(x,y,r)=>Math.abs(x)<161&&Math.abs(y)<=96&&!terrainBlock(z,x,y)&&
    landscape(z,x,y)!=='water'&&landscape(z,x,y+15)!=='water'&&
    !z.objects.some(o=>!o.gone&&!monsters.includes(o.kind)&&Math.hypot(x-o.x,(y-o.y)*1.35)<r+(solid[o.kind]||12)+17)
  const place=(kind,art,x,y,slot)=>{
    let point
    for(let d=0;d<=260&&!point;d+=12)for(let a=-d;a<=d&&!point;a+=12){
      for(const [dx,dy] of [[a,d],[a,-d],[d,a],[-d,a]]){
        if(clear(x+dx,y+dy,solid[kind])){point={x:x+dx,y:y+dy};break}
      }
    }
    if(!point)return
    z.objects.push({...point,kind,id:z.key+'@'+p.id+'-'+slot,siteObject:p.id,siteArt:art,slot,v:0})
  }
  const grave=p.kind==='graveyard',isle=p.kind==='island'
  place('chest',grave?'crypt':isle?'lighthouse':'strongbox',0,65,-1)
  for(const n of [0,1]){
    place(grave||isle?'shrine':'house',grave?'grave':isle?'beacon':p.kind==='bandits'?'tent':'wharf',n?98:-98,-27,grave?n*2:n)
  }
  if(grave)place('shrine','grave',0,-84,1)
  else if(!isle)place('sign',p.kind==='bandits'?'campfire':'mast',0,-73,2)
  sync(g.s,z)
}

export function siteKill(g,e){
  if(!e.raider?.leader)return
  const p=encounterSites(g.s).find(o=>o.id===e.raider.site)
  if(!p||g.s.changes[p.id]&defeated)return
  g.s.changes[p.id]=(g.s.changes[p.id]|0)|defeated
  g.emit('toast',p.name+' · Leader defeated')
}

export function useSiteObject(g,o){
  const {s,zone:z}=g,p=z.encounterSite
  if(!p||!o||p.id!==o.siteObject||!z.objects.includes(o)||o.gone||s.hp<=0||distance(s,o)>(solid[o.kind]||6)+29)return
  const q=raidQuests[p.kind],n=o.slot,grave=p.kind==='graveyard',bits=s.changes[p.id]|0
  const toast=msg=>g.emit('toast',msg)
  const update=(next,msg)=>{
    s.changes[p.id]=next
    sync(s,z)
    g.sound('loot');g.emit('save');toast(msg)
  }
  if(n>=count(p))return g.dialog(p.name,q.detail,[['Leave',()=>{}]])
  if(bits&paid)return toast(p.name+' · All spoils collected')
  const found=objectsFound(s,p)
  if(n<0){
    if(found<count(p))return toast(grave?'Light the stones · '+sequence(s,p).map(k=>lights[k]).join(' → '):q.task)
    if(!(bits&defeated))return toast(q.leader)
    if(chartMissing(s,p))return toast('Find the chart at '+port(s).name+' to the west')
    s.changes[p.id]=bits|paid
    s.raidClears=Math.min(80,(s.raidClears||0)+1)
    g.gain('coin',q.coin);g.xp(q.xp)
    if(p.kind==='pirates'){
      const island=encounterSites(s).find(site=>site.kind==='island')
      if(!s.pin||s.pin.quest===p.id)s.pin={r:s.r,i:island.i,j:island.j,quest:island.id,title:island.name}
    }
    return update(bits|paid,q.title+' · +'+q.coin+' crowns · +'+q.xp+' XP'+(p.kind==='pirates'?' · Sail east':''))
  }
  if(bits&(2<<n))return toast(o.prompt)
  if(grave){
    const order=sequence(s,p)
    if(n!==order[found])return update(bits&defeated,'The flames went out · Start at '+lights[order[0]])
    return update(bits|(2<<n),lights[n]+' memorial lit · '+(found+1)+'/3')
  }
  const id=localIngredient(s,q.loot)
  if(!fitsPack(s,{[id]:1}))return toast(packFull)
  g.gain(id,1)
  update(bits|(2<<n),(p.kind==='island'?'Beacon lit':'Plunder')+' · +1 '+g.itemName(id))
}
