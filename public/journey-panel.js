import {address,acts,campaign,currentChapter,rewardText,replies,orders,placeName,endings} from './kingdoms.js'
import {chapter,initJourney,objective,outcome,sceneOf,unitedNeeds} from './campaign.js'
import {acceptOrder,branches,cacheClue,duty,trackCache,turnIn} from './orders.js'
import {icon} from './art/icons.js'
import {vista} from './art/vista.js'

export function offerJourney(game,body,actions,ui){
  const {s}=game
  if(s.r||Number.isInteger(s.frontier)||s.inside||!s.continent)return
  actions.append(ui.btn('New campaign',()=>{
    game.dialog('The Kingdoms That Time Forgot',
      'Start at Moth’s crash site with your current courier, gear, buildings and discoveries. The new story replaces your current plot. Existing sigils carry over. Flight and settlement upgrades will lock until earned in the campaign.',
      [['Begin campaign',()=>{
        if(game.s!==s||s.journey)return
        delete s.saga
        s.journey={step:0};s.ended=false;s.pin=null
        initJourney(s)
        game.restage()
        game.emit('save');game.emit('panel','journal')
      }],['Cancel',()=>{}]])
  },'action primary'))
}

export function journeyPanel(game,body,{el,btn}){
  const {s}=game,a=s.journey,b=a.orders,e=currentChapter(s),m=chapter(game)
  const left=el('div','logList'),right=el('article','logPage')
  const scroll=el('div','logScroll'),actions=el('div','logActions')
  const playing=document.querySelector('#landing').hidden
  const para=(text,cls='')=>scroll.append(el('p',cls,text))
  const sub=text=>scroll.append(el('h4','',text))
  const meter=(n,total)=>{
    const bar=el('div','logMeter'),fill=el('i')
    fill.style.width=(100*n/total)+'%'
    bar.append(fill);scroll.append(bar)
  }
  function header(scene,label,name){
    const illustration=el('div','throneArt'),caption=el('div','logCaption'),hero=el('div','logHero')
    illustration.append(vista(scene,s.r,scene==='dungeon'))
    caption.append(el('small','',label),el('h3','',name))
    hero.append(illustration,caption)
    scroll.append(hero)
  }
  function action(name,fn,primary=false){
    if(playing)actions.append(btn(name,fn,primary?'action primary':'action'))
  }
  function card(image,category,label,info,display){
    const button=btn('',()=>{
      for(const child of left.children)child.setAttribute('aria-pressed',String(button===child))
      scroll.replaceChildren();actions.replaceChildren();scroll.scrollTop=0
      display()
    },'logChoice')
    const copy=el('span')
    copy.append(el('small','',category),el('strong','',label))
    if(info)copy.append(el('small','logState',info))
    button.append(icon(image),copy);left.append(button)
    return button
  }
  right.append(scroll,actions)
  body.replaceChildren(left,right)

  const main=card('mail',e?'Act '+(e.act+1)+' of 6':'Epilogue',e?.name||endings[a.ending]?.[0]||'The Last Bell',
    a.step+' / '+campaign.length+' chapters',()=>{
      if(!e){
        header('harbor','Epilogue',endings[a.ending]?.[0]||'The Last Bell')
        para(outcome(s),'logStory');return
      }
      const [title,levels,lead]=acts[e.act]
      header(sceneOf(e),title+' · Lv. '+levels,e.name)
      sub(placeName(e.world)+' · Chapter '+(a.step+1)+' of '+campaign.length)
      meter(a.step,campaign.length)
      para(objective(game),'logStory')
      if(!a.step)para(lead)
      if(m){
        const [x,y]=m.pos
        para('Destination · '+x+', '+(-y)+(e.depth?' · B'+e.depth:''),'logSignature')
        if(e.count||e.waves||e.sequence){
          const total=e.count||e.waves||3
          sub((e.waves?'Waves secured':e.sequence?'Switches':'Field progress')+' · '+a.count+'/'+total)
          meter(a.count,total)
        }
        if(e.cost)para('Cooling loop · 18 timber, 12 ore and 4 aether')
        if(!e.final)para('Reward · '+rewardText(e),'logSignature')
        if(e.final)para(unitedNeeds(s).join('\n')||'The United Kingdoms ending is available.','logStory')
        action('Show on map',()=>game.emit('mapFocus',m.pos),true)
      }else{
        para('Next route · '+placeName(e.world),'logSignature')
        action(s.gear.warp?'Take off':'Repair Moth',()=>game.emit('panel','departure'),true)
        action('Star chart',()=>game.emit('panel','map'))
      }
      if(s.pin)action('Clear pin',()=>{s.pin=null;game.emit('save');main.click()})
    })
  card('crown','Reputation','Five orders',b.steps.reduce((n,v)=>n+v,0)+' / 125 commissions',()=>{
    header('city','Factions','The five orders')
    para('A story decision gives 12 standing to one order and costs 6 with its rival. Complete local commissions to repair relations. At −15, an enemy sends another attacker. Two allies at +20 send relief in the final war.')
    for(const [key,name] of Object.entries(orders)){
      sub(name+' · '+a.rep[key]+(a.rep[key]>=20?' · Allied':a.rep[key]<=-15?' · Hostile':''))
      meter(a.rep[key]+100,200)
    }
    para('Complete two and five jobs in each chain for buried blueprints. Recoveries · '+b.research+'/50')
  })

  function commissions(i){
    const [world,name,clue,epilogue]=branches[i]
    const d=duty(a,i),faction=Object.keys(orders)[i%5],active=b.active===i
    const render=()=>{
      const done=b.steps[i],d=duty(a,i),active=b.active===i,here=world===address(s)
      header('village',orders[faction]+' · '+placeName(world),name)
      para(done===5?epilogue:clue)
      sub('Commissions · '+done+'/5');meter(done,5)
      if(d){
        para(d.action+' · '+(active?b.done:0)+'/'+d.count+' on '+placeName(world)+'. Report outdoors in the '+d.place+'.')
        para('+6 standing · '+(85+25*done+20*Math.floor(i/5))+' crowns','logSignature')
        if(active){
          if(here&&game.zone.type===d.place&&!s.inside&&b.done>=d.count)
            action('Report',()=>{turnIn(game,i);redraw(i)},true)
          else if(here)action('Show destination',()=>game.emit('mapFocus',game.goals[d.place]||[0,0]))
          action('Abandon job',()=>{delete b.active;delete b.done;game.emit('save');redraw(i)})
        }else if(b.active==null&&here)action('Accept job',()=>{acceptOrder(game,i);redraw(i)},true)
        else if(b.active!=null)para('Active · '+branches[b.active][1])
      }
      for(const k of [0,1]){
        const cache=2*i+k
        if(done<(k?5:2))continue
        sub('Cache '+(k+1)+(b.opened.includes(cache)?' · Recovered':''))
        if(b.opened.includes(cache))continue
        para(cacheClue(cache))
        if(here)action('Track '+(k+1),()=>{trackCache(game,cache);game.emit('mapFocus',[s.pin.i,s.pin.j])})
      }
    }
    const c=card('compass',orders[faction],name,active?'Active · '+b.done+'/'+d.count:b.steps[i]+' / 5 jobs',render)
    c.dataset.branch=i
  }
  function redraw(i){
    journeyPanel(game,body,{el,btn})
    body.querySelector('[data-branch="'+i+'"]')?.click()
  }
  for(const [i,[world]] of branches.entries())if(world===address(s)||i===b.active)commissions(i)
  for(let i=a.step-1;i>=0;i--){
    const entry=campaign[i]
    card(entry.boss||entry.guardian?'sword':'book','Archive · '+placeName(entry.world),entry.name,'',()=>{
      header(sceneOf(entry),acts[entry.act][0],entry.name)
      para(entry.text,'logStory')
      const picked=entry.options?.find(o=>o[1]===a.choices[entry.key])
      if(picked){
        para('Your choice · '+picked[0],'logSignature')
        para(replies[picked[1]])
      }
    })
  }
  main.click()
}
