import {validName} from './pilot-name.js'
import {portrait} from './art/portraits.js'

// One inbox per socket. The campaign and exported files never contain
// conversation history, social links, credentials or profile information.
export function socialPanel({rpc,session,toast,el,btn,onRename}){
  let party=[],people=[],blocked=[],offers=[],duel=null,revision,active,refreshing,inviteAt=0
  const inbox=[],unread=new Map()
  const helper=text=>el('div','desc',text)
  const visible=()=>active?.root.isConnected&&!active.root.closest('[hidden]')
  const find=id=>people.find(p=>p.id===id)
  function badge(){
    const count=offers.length+Number(!!duel)+[...unread.values()].reduce((sum,n)=>sum+n,0)+people.filter(p=>p.incoming||p.invited).length
    const button=document.getElementById('worldPilots')
    if(button)button.dataset.news=count?String(Math.min(99,count)):''
  }
  async function refresh(){
    if(refreshing)return refreshing
    const start=revision
    refreshing=rpc({op:'social'}).then(data=>{
      if(JSON.stringify(party)!==JSON.stringify(data.party||[])){
        for(let i=inbox.length-1;i>=0;i--)if(inbox[i].channel==='party')inbox.splice(i,1)
        unread.delete('party')
        party=data.party||[]
      }
      offers=data.offers||[]
      duel=data.duel
      people=data.players
      blocked=data.blocked
      // A friend removing or blocking us also closes their thread.
      const friends=new Set(people.filter(p=>p.friend).map(p=>p.id))
      const closed=key=>key!=='local'&&key!=='party'&&!friends.has(key)
      for(const key of unread.keys())if(closed(key))unread.delete(key)
      for(let i=inbox.length-1;i>=0;i--)if(closed(inbox[i].channel))inbox.splice(i,1)
      badge()
      if(visible())active.paint()
    }).catch(err=>toast(err.message)).finally(()=>{
      refreshing=null
      if(start!==revision&&visible())refresh()
    })
    return refreshing
  }
  function sync(events=[],next){
    if(next!==revision){
      revision=next
      if(visible())refresh()
    }
    for(const event of events){
      const {from,kind,text,name}=event
      if(kind==='trade'||kind==='duel'){
        toast(text)
        if(visible())void refresh()
        else{
          if(kind==='trade')offers.push({id:from,order:0})
          else duel={id:from,name}
        }
        continue
      }
      if(kind==='notice'){toast(text);continue}
      const mine=from===session.id
      const channel=kind==='party'?'party':kind==='dm'?(mine?event.target:from):'local'
      inbox.push({from,channel,name,text,mine})
      if(inbox.length>200)inbox.shift()
      if(!mine&&(!visible()||active.channel!==channel)){
        unread.set(channel,(unread.get(channel)||0)+1)
        if(kind==='dm')toast(name+' · '+text.slice(0,70))
        else if(!visible())toast(name+' · '+text.slice(0,70))
      }
    }
    if(events.length){
      badge()
      if(visible())active.messages()
    }
  }
  function mount(root,{trade,pilot,chat,aid,shop,visit,challenge}){
    root.classList.add('worldSocial')
    const nav=el('div','tabs'),pane=el('div','socialPane'),note=el('div','serverNotice')
    note.setAttribute('role','status')
    root.append(nav,pane,note)
    let tab=chat?'Local chat':'Players',target=pilot,mode=pilot?'actions':'',busy=false,chatPaint
    const tabs=new Map()
    const view=active={root,paint,messages(){
      if(chatPaint)chatPaint()
      else if(!mode&&tab==='Messages')threads()
      else if(!mode&&tab==='Friends')list()
      else if(!mode&&tab==='Players'){
        const chat=pane.querySelector('.partyChat')
        if(chat)chat.textContent=withCount('Party chat',unread.get('party'))
      }
      labels()
    }}
    for(const key of ['Players','Friends','Messages','Local chat','Blocked']){
      const button=btn(key,()=>{target=null;mode='';tab=key;paint()},'')
      nav.append(button)
      tabs.set(key,button)
    }
    const withCount=(title,n)=>n?title+' · '+n:title
    function labels(){
      for(const [key,button] of tabs){
        let count=0
        if(key==='Friends')count=people.filter(p=>p.incoming).length
        if(key==='Messages'){
          for(const [id,n] of unread)if(id!=='local'&&id!=='party')count+=n
        }
        if(key==='Players')count=offers.length+Number(!!duel)+people.filter(p=>p.invited).length+(unread.get('party')||0)
        if(key==='Local chat')count=unread.get('local')
        button.textContent=withCount(key,Math.min(count||0,99))
        button.classList.toggle('current',key===tab)
        button.setAttribute('aria-pressed',String(key===tab))
      }
    }
    function actions(p){
      target=p;mode='actions';paint()
    }
    function threads(){
      const recent=new Map()
      inbox.forEach((msg,i)=>recent.set(msg.channel,{msg,i}))
      const friends=people.filter(p=>p.friend).sort((a,b)=>
        (recent.get(b.id)?.i??-1)-(recent.get(a.id)?.i??-1)||Number(b.online)-Number(a.online)||a.name.localeCompare(b.name))
      const rows=el('div','socialRows')
      if(!friends.length)rows.append(helper('Add a friend from Players. You can message each other once they accept.'))
      for(const p of friends){
        const msg=recent.get(p.id)?.msg
        const button=btn('',()=>{target=p;mode='dm';paint()},'socialRow privateThread')
        button.setAttribute('aria-label','Message '+p.name)
        const copy=el('span','threadCopy',p.name)
        copy.append(helper(msg?(msg.mine?'You · ':'')+msg.text:p.online?'Start a conversation':'Friend offline'))
        button.append(portrait({name:p.name,role:'hero'},false),copy,el('span',unread.get(p.id)?'threadUnread':'desc',
          withCount(p.online?'Online':'Offline',unread.get(p.id))))
        rows.append(button)
      }
      pane.replaceChildren(helper('Private messages · Friends only · History clears when you disconnect.'),rows)
    }
    async function send(op,id,reason){
      if(busy)return
      busy=true
      try{
        await rpc({op,target:id,reason})
        if(op==='block'||op==='remove'){
          unread.delete(id)
          for(let i=inbox.length-1;i>=0;i--)if(inbox[i].from===id||inbox[i].channel===id)inbox.splice(i,1)
        }
        if(op==='block'||op==='decline'||op==='remove'||op.startsWith('party')||op==='report'){target=null;mode=''}
        await refresh()
        if(active!==view)return
        note.textContent=({partyInvite:'Invitation sent for 60 seconds.',partyJoin:'Party joined.',partyLeave:'Party left.',partyDecline:'Invitation declined.',report:'Report sent for review.',request:'Friend request sent.',accept:'Friend added.',decline:'Request declined.',remove:'Friend removed.',block:'Pilot blocked.',unblock:'Pilot unblocked.'})[op]
      }catch(err){note.textContent=err.message}
      finally{busy=false}
    }
    function list(){
      const items=tab==='Blocked'?blocked:people.filter(p=>tab==='Friends'?p.friend||p.incoming||p.sent:p.online)
      const rows=el('div','socialRows')
      if(!items.length)rows.append(helper(tab==='Blocked'?'No blocked pilots.':tab==='Friends'?'Select a pilot under Players and choose Add friend.':'No other pilots online.'))
      for(const p of items){
        const line=el('div','socialRow')
        const name=btn('',()=>actions(p),'socialName')
        name.setAttribute('aria-label',p.name)
        name.oncontextmenu=e=>{e.preventDefault();actions(p)}
        name.append(portrait({name:p.name,role:'hero'},false),el('span','',p.name))
        if(tab==='Blocked'){
          line.append(el('span','',p.name),btn('Unblock',()=>send('unblock',p.id)))
        }else{
          const place=!p.online?'Offline':p.frontier?'Lantern Quay':'Online'
          const state=p.party?'Party · '+place:p.incoming?'Friend request':p.sent?'Requested':p.friend?'Friend · '+place:place
          name.append(helper(state))
          line.append(name)
          if(shop&&tab==='Players'&&p.online&&!p.invited&&!p.incoming){
            const direct=btn('Trade',()=>trade(p))
            direct.setAttribute('aria-label','Trade with '+p.name)
            line.append(direct)
          }
          if(p.invited)line.append(btn('Join party',()=>send('partyJoin',p.id)),btn('Decline',()=>send('partyDecline',p.id)))
          else if(p.incoming)line.append(btn('Accept',()=>send('accept',p.id)),btn('Decline',()=>send('decline',p.id)))
          else if(p.friend)line.append(btn(withCount('Message',unread.get(p.id)),()=>{target=p;mode='dm';paint()}))
          else line.append(btn('Actions',()=>actions(p)))
        }
        rows.append(line)
      }
      pane.replaceChildren(rows)
      if(party.length&&tab!=='Blocked'){
        const actions=el('div','actions')
        actions.append(btn(withCount('Party chat',unread.get('party')),()=>{mode='party';target=null;paint()},'action partyChat'),
          btn('Leave party',()=>send('partyLeave')))
        pane.prepend(helper('Party · '+party.length+'/8 · '+party.join(', ')),actions)
      }
      if(tab==='Players'){
        const requests=el('div','pilotRequests')
        const offerByPilot=new Map(offers.filter(o=>o.order).map(o=>[o.id,o]))
        function invitation(text,label,fn){
          const line=el('div','socialRow')
          line.append(el('span','',text),btn(label,fn,'action primary'))
          requests.append(line)
        }
        if(challenge&&duel?.name)invitation(duel.name+' challenges you','Review duel',()=>challenge(null))
        if(shop)for(const p of offerByPilot.values())invitation(p.name+' sent a trade offer','Review trade',()=>trade(p))
        pane.prepend(requests,helper('Select a player for actions. Press Enter for local chat.'))
      }
    }
    async function inspect(p){
      mode='inspect'
      const body=el('div','pilotStats')
      pane.replaceChildren(btn('‹ '+p.name,()=>actions(p)),body)
      body.append(helper('Loading profile…'))
      try{
        const {name,levels,gear,totalLevel,highscores:h}=await rpc({op:'inspect',target:p.id})
        if(!body.isConnected)return
        body.replaceChildren(el('h3','',name+' · Total level '+totalLevel))
        function section(title,entries){
          body.append(el('h3','',title))
          const grid=el('div','profileGrid')
          for(const [label,value] of entries){
            const row=el('div')
            row.append(el('span','',label),el('b','',value))
            grid.append(row)
          }
          body.append(grid)
        }
        if(h)section('Online highscores',[['Rank',h.rank?'#'+h.rank:'Unranked'],['Level',h.level],['XP',h.xp],['Wins',h.wins],['Clears',h.clears],['Best depth',h.depth]])
        body.append(helper('Equipment and skill levels reflect the last save.'))
        section('Equipment',gear.map(g=>[g.slot,g.name]))
        if(!gear.length)body.append(helper('No saved equipment.'))
        section('Skill levels',levels.map(s=>[s.name,s.level]))
      }catch(err){body.textContent=err.message}
    }
    function conversation(p){
      const group=mode==='party',channel=group?'party':p?.id||'local'
      view.channel=channel
      const log=el('div','worldMessages')
      log.setAttribute('role','log')
      log.setAttribute('aria-label',group?'Party chat':p?'Messages with '+p.name:'Local chat')
      const form=el('form','socialForm'),input=el('input'),submit=el('button','action primary','Send')
      const roster=group?btn('',()=>{mode='';paint()}):null
      if(group)pane.append(roster)
      else if(p)pane.append(btn('‹ '+p.name,()=>{
        if(tab!=='Messages')return actions(p)
        mode='';target=null;paint()
      }))
      else pane.append(helper('Nearby players within 140 px. Friends can whisper from anywhere.'))
      input.placeholder=group?'Talk to your party…':p?'Whisper to '+p.name:'Talk to nearby players…'
      input.setAttribute('aria-label','Message')
      input.autocomplete='off';input.maxLength=240;input.enterKeyHint='send'
      form.append(input,submit)
      form.onsubmit=async e=>{
        e.preventDefault()
        const text=input.value.trim()
        if(!text||submit.disabled)return
        submit.disabled=true;note.textContent=''
        try{
          await rpc({op:'chat',text,target:p?.id,...(group?{party:true}:{})})
          if(input.value.trim()===text)input.value=''
        }catch(err){note.textContent=err.message}
        finally{submit.disabled=false;input.focus()}
      }
      pane.append(log,form)
      let latest
      chatPaint=()=>{
        if(roster)roster.textContent='‹ Party · '+party.join(', ')
        input.disabled=submit.disabled=!!p&&!find(p.id)?.online
        if(p)note.textContent=input.disabled?'Friend offline.':''
        unread.delete(channel);badge()
        const messages=inbox.filter(m=>m.channel===channel)
        if(latest===messages.at(-1))return
        const follow=!latest||log.scrollHeight-log.clientHeight-log.scrollTop<10
        for(const msg of messages.slice(messages.indexOf(latest)+1)){
          const line=el('div',msg.mine?'mine':'')
          const author=btn(msg.mine?'You':msg.name,()=>{const sender=find(msg.from);if(sender)actions(sender)},'')
          author.oncontextmenu=e=>{e.preventDefault();author.click()}
          author.disabled=msg.mine
          line.append(author,document.createTextNode('  '+msg.text))
          log.append(line)
        }
        while(log.childElementCount>messages.length)log.firstChild.remove()
        latest=messages.at(-1)
        if(follow)log.scrollTop=log.scrollHeight
      }
      chatPaint()
      input.focus({preventScroll:true})
    }
    function paint(){
      if(mode==='dm'&&!find(target.id)?.friend){mode='';target=null;tab='Messages'}
      if(mode==='party'&&!party.length)mode=''
      if(mode==='party'&&chatPaint){chatPaint();labels();return}
      if(mode==='inspect')return
      if(chatPaint&&(mode==='dm'||tab==='Local chat'&&!mode)&&view.channel===(target?.id||'local')){chatPaint();labels();return}
      chatPaint=null;view.channel=null
      pane.replaceChildren()
      note.textContent=''
      if(mode==='actions'){
        const p=find(target.id)||target
        const card=el('div','pilotActions')
        const who=el('h3','',p.name)
        who.prepend(portrait({name:p.name,role:'hero'},false))
        card.append(who)
        const choices=el('div','actions')
        const add=(label,handler,primary=false)=>{
          const b=btn(label,handler,primary?'action primary':'action')
          choices.append(b);return b
        }
        add('Trade',()=>{
          if(!shop&&Date.now()>=inviteAt){
            inviteAt=Date.now()+10000
            rpc({op:'tradeInvite',target:p.id}).catch(err=>toast(err.message))
          }
          trade(p)
        },true).disabled=p.online===false
        if(challenge&&p.online!==false){
          const incoming=duel?.id===p.id
          add(incoming?'Review duel':'Challenge',()=>challenge(incoming?null:p))
        }
        add('Inspect',()=>inspect(p))
        if(p.online!==false&&shop)add('View shop',()=>shop(p))
        if(p.party&&aid)add('Heal teammate',async()=>{
          if(busy)return
          busy=true
          try{note.textContent=await aid(p)}catch(error){note.textContent=error.message}
          finally{busy=false}
        },true)
        if(p.visiting&&visit)add('Visit house',()=>visit(p))
        if(p.friend){
          add('Message',()=>{mode='dm';paint()})
          add('Remove friend',()=>send('remove',p.id))
        }else if(p.incoming){
          add('Accept',()=>send('accept',p.id))
          add('Decline',()=>send('decline',p.id))
        }else add(p.sent?'Requested':'Add friend',()=>send('request',p.id)).disabled=!!p.sent
        if(p.invited)add('Join party',()=>send('partyJoin',p.id))
        else if(p.online!==false&&!p.party)add('Invite to party',()=>send('partyInvite',p.id))
        add('Block',()=>send('block',p.id))
        if(p.online!==false)add('Report',()=>{
          choices.replaceChildren(helper('Report '+p.name+' for'))
          for(const reason of ['Harassment','Cheating','Spam'])add(reason,()=>send('report',p.id,reason))
          add('Cancel',paint)
        })
        card.append(choices,helper(p.party&&aid?'Heal a nearby teammate with 12 mana in the field or one tonic in a raid.':'Invite up to seven other pilots to your party.'))
        pane.append(card)
      }else if(mode==='party'||mode==='dm'||tab==='Local chat')conversation(target)
      else if(tab==='Messages')threads()
      else list()
      labels()
    }
    paint()
    void refresh()
  }
  function settings(root){
    const section=el('div','pilotProfile'),copy=el('div','info')
    const note=el('div','desc')
    copy.append(el('h3','','Profile'),note)
    const form=el('form','socialForm'),field=el('input')
    field.setAttribute('aria-label','Pilot name')
    field.required=true;field.maxLength=20;field.autocomplete='off'
    const submit=el('button','action','Change name')
    form.append(field,submit)
    section.append(copy,form)
    root.prepend(section)
    function reset(){
      field.value=session.name
      field.readOnly=!session.canRename
      submit.hidden=!session.canRename
      note.textContent=session.canRename?'You can change your pilot name once.':'Your pilot name is permanent.'
    }
    reset()
    field.oninput=()=>{submit.textContent='Change name';note.textContent='You can change your pilot name once.'}
    form.onsubmit=async e=>{
      e.preventDefault()
      const name=field.value.trim()
      if(!session.canRename||submit.disabled)return
      if(!validName(name)||name===session.name){
        note.textContent='Choose a different name with 2–20 letters, numbers, spaces, dots, dashes or underscores.'
        return
      }
      if(submit.textContent!=='Confirm change'){
        note.textContent='Keep “'+name+'” permanently?'
        submit.textContent='Confirm change'
        return
      }
      submit.disabled=true
      try{
        const result=await rpc({op:'rename',name})
        onRename(result)
        reset()
        toast('Pilot name updated')
      }catch(err){note.textContent=err.message}
      finally{submit.disabled=false}
    }
  }
  return {mount,sync,settings}
}
