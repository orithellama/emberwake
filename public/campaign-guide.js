import {campaignTitle,campaign,placeName,orders,acts,endings,engineStep,rewardText} from './kingdoms.js'
import {branches,duty,cacheClue} from './orders.js'

const root='guide-kingdoms',orderPage='guide-five-orders',finalPage='guide-last-bell'
const act=i=>'kingdoms-act-'+(i+1),chapter=i=>'kingdoms-chapter-'+(i+1)
function page(id,name,icon,description,source,stats,related,category='Quests'){
  return {id,name,art:['icon',icon],category,description,source,stats,related}
}
export function campaignGuide(){
  const pages=[
    page(root,campaignTitle,'mail',
      'Moth has come home seven years late. The child in its hold insists only nine days have passed. Follow the gold arrow to the child beside the wreck, press E and decide who will protect her. Press J for the current chapter, faction jobs and your archive.',
      'Open J → Story to follow the gold arrow through the six acts. Clear a mint map pin if it points elsewhere. Solo and Friends follow the same chapters. Each pilot keeps their own decisions and unlocks.',
      {Acts:acts.length,Chapters:campaign.length,Worlds:new Set(campaign.map(e=>e.world)).size,'First flight':'Finish '+engineStep+' chapters, recover the Seed Sigil and craft the drive',Endings:Object.keys(endings).length},
      [...acts.map((_,i)=>act(i)),orderPage,finalPage,'guide-start'],'Guides'),
    page(orderPage,'The five orders','crown',
      'Choose a local case in J → Story. Accept one commission at a time. Work performed before acceptance or on another planet does not count. Return outdoors to the named district and choose Report. After the second and fifth jobs, track a cache, follow its pin and interact with the chest.',
      'Each order has five cases of five commissions each. Accepting or abandoning a job awards no experience. Commission progress follows the courier between planets.',
      {Cases:branches.length,Commissions:branches.length*5,Caches:branches.length*2,'Story decision':'+12 to an ally, −6 to its rival','Report':'+6 standing','At −15':'Extra attacker in defence waves','Two orders at +20':'One fewer attacker in Acts V and VI'},
      [root,finalPage,...branches.map((_,i)=>'order-case-'+i)],'Guides'),
    page(finalPage,'The last bell · endings','star',
      'After the Lantern Eater falls, return to the landing on The Hush. The decision at the bell ends the story. Your earlier choices change the epilogue and you can continue exploring from the hour before the bell.',
      'For the fourth choice, restore a submerged city, collect five buried blueprints, earn 20 standing with every order and secure an allied kingdom on Bloomreach. J lists the remaining requirements.',
      {Choices:Object.values(endings).map(([name])=>name).join(' · '),'Decision point':campaign.at(-1).name},[root,orderPage,act(5)],'Guides'),
    page('guide-landing-weather','Landings, weather and tracks','compass',
      'Look for the crest at the pad to identify a landing. Follow the ship marker on the map if you parked elsewhere. Snow and mountain mist can obscure attacks. Watch the ground for warning marks and move before they resolve. Footprints and splashes follow the surface underfoot.',
      'Follow the story through all four realms and sixteen survey planets. The journal uses the biome shown under each survey planet on the chart. Check Chart → Locked to see which chapter or equipment you need to land.',
      {Navigation:'M · World map',Routes:'Chart in orbit',Journal:'J · Story',
        Forecast:'Check Survival → Needs → Weather for the next two forecasts and storm times. Skies update at 03:00, 09:00, 15:00 and 21:00. Six game hours take three minutes of play. Resting advances the clock.',
        Climate:'A single pressure system crosses the planet. Bloomreach meadows see 30% rain, 24% wind, 8% mist and 38% clear skies. Rainforest gets 68% rain. High slopes get passing snow and blizzards. Wind strength and precipitation vary within each forecast.',
        Travel:'Catch rain in your flask or water a bed. Watch for dust in the dunes, cinders near volcanic vents, solar flares on Solar salt and ion storms on Neon Meridian. A distant flash is safe. Leave the marked circle to avoid a direct hit.'},['guide-weather','guide-travel',root,'guide-start'],'Guides')
  ]
  for(const [i,[title,levels,lead]] of acts.entries()){
    const rows=campaign.filter(e=>e.act===i)
    const travel=i?'Earn the route by completing the previous act. Follow the chapter order on the star chart.':
      'Moth stays grounded through the Briar Stag battle. Fit the cooling loop at the wreck, claim the Seed Sigil and craft the warp drive. Go to Moth and choose Take off, then Ascend.'
    pages.push(page(act(i),'Act '+(i+1)+' · '+title,'book',lead+' '+travel,'J → Story · '+rows[0].name,
      {'Suggested levels':levels,Chapters:rows.length,Route:[...new Set(rows.map(e=>placeName(e.world)))].join(' → ')},
      [root,...rows.map(e=>chapter(campaign.indexOf(e)))]))
  }
  for(const [i,e] of campaign.entries()){
    const boss=e.guardian?'guardian-'+e.world:e.boss?'chief-'+e.boss:null
    const next=campaign[i+1],stats={World:placeName(e.world),Act:acts[e.act][0],Location:e.place+(e.depth?' · B'+e.depth:'')}
    stats.Reward=rewardText(e)
    if(e.options)stats.Choices=e.options.map(([text,,ally,rival])=>text+' (+'+orders[ally]+', −'+orders[rival]+')').join(' · ')
    if(e.waves)stats.Defence=e.waves+' waves · Hold the gold circle 8 seconds each wave and defeat every attacker.'
    if(e.sequence)stats.Switches='Use '+e.sequence.join(' → ')+'. A wrong switch resets all three.'
    if(e.stealth)stats.Patrol='Evade the beams, use the marked fuse box and enter within 12 seconds. If spotted, leave the beam and wait for the alarm to clear.'
    if(e.treasure)stats.Treasury=e.treasure+' crowns · '+(e.act+2)+' aether'
    if(e.cost)stats.Parts='18 timber, 12 ore, 4 aether'
    if(e.depth)stats.Descent='Use the expedition entrance. Defeat every enemy on each floor before descending.'
    if(next&&next.world!==e.world)stats.Travel='Next stop · '+placeName(next.world)+(i+1===engineStep?' · Craft the warp drive first':'')
    pages.push(page(chapter(i),'Chapter '+(i+1)+' · '+e.name,boss?'sword':e.treasure?'chest':e.options?'crown':'mail',e.task,
      i?'Complete “'+campaign[i-1].name+'” first.':'Begin at Moth’s wreck.',stats,
      [act(e.act),boss,i&&chapter(i-1),next?chapter(i+1):finalPage].filter(Boolean)))
  }
  for(const [i,[world,title,clue]] of branches.entries()){
    const jobs=Array.from({length:5},(_,stage)=>duty({orders:{steps:{[i]:stage}}},i))
    const stats={Order:orders[jobs[0].faction],World:placeName(world)}
    for(const d of jobs)stats['Job '+(d.stage+1)]=d.action+' × '+d.count+' · Report at the '+d.place
    stats['First cache']=cacheClue(2*i)
    stats['Second cache']=cacheClue(2*i+1)
    pages.push(page('order-case-'+i,title,'compass',clue,'On '+placeName(world)+', open J → Story and select this case.',stats,[root,orderPage]))
  }
  return pages
}
