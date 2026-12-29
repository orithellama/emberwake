import {enterFrontier} from './shared.js'
import {portrait} from './art/portraits.js'
export {sharedPages} from './shared.js'

// Private keys live in this browser profile, separately from exportable saves.
// The host receives a public key and a signature for a single login only.
async function identity(){
  const {ml_dsa65:ml}=await import('./vendor/post-quantum/ml-dsa.js')
  const db=await new Promise((ok,fail)=>{
    const req=indexedDB.open('Emberwake identity',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('players')
    req.onerror=()=>fail(new Error('Could not open private player storage.'))
    req.onsuccess=()=>ok(req.result)
  })
  const seed=await new Promise((ok,fail)=>{
    const tx=db.transaction('players','readwrite')
    const keys=tx.objectStore('players'),req=keys.get('seed')
    let value
    req.onsuccess=()=>{
      value=req.result||crypto.getRandomValues(new Uint8Array(32))
      if(!req.result)keys.add(value,'seed')
    }
    tx.oncomplete=()=>ok(value)
    tx.onabort=()=>fail(new Error('Could not save your player ID.'))
  })
  db.close()
  const keys=ml.keygen(seed)
  seed.fill(0)
  return {ml,keys}
}
const encode=bytes=>btoa(String.fromCharCode(...bytes))
const n=(tag,text='',cls='')=>{
  const e=document.createElement(tag);e.textContent=text;e.className=cls;return e
}
const element=(label,fn,primary=false)=>{
  const b=n('button',label,'action'+(primary?' primary':''))
  b.type='button';b.onclick=fn;return b
}
function input(label,limit,secret=false){
  const field=n('input')
  field.placeholder=label;field.maxLength=limit;field.setAttribute('aria-label',label)
  field.autocomplete='off'
  if(secret)field.type='password'
  field.onkeydown=e=>{if(e.key!=='Escape')e.stopPropagation()}
  return field
}
function address(raw){
  const u=new URL(raw)
  if(u.username||u.password||u.search||u.hash||u.pathname!=='/'||
    !(u.protocol==='https:'||u.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(u.hostname)))
    throw Error('Use an HTTPS server address or a local test server.')
  return u.origin
}
async function rpc(data,token){
  const headers={'Content-Type':'application/json'}
  if(token)headers.Authorization='Bearer '+token
  const res=await fetch(new URL('/party',location.origin),{
    method:'POST',redirect:'error',credentials:'omit',cache:'no-store',
    headers,body:JSON.stringify(data),signal:AbortSignal.timeout(7000)
  })
  if([404,405,501].includes(res.status))throw Error('Solo server. Open the address printed by npm run friends.')
  const result=await res.json()
  if(!res.ok)throw Object.assign(Error(result.error||'Server unavailable'),{status:res.status})
  return result
}
export function locationOf(g){
  const {x,y,i,j,r,frontier,inside,dir,slot,style}=g.s
  const tool=slot===1?'axe':slot===2?'pick':slot===6?'bow':style
  return {x,y,i,j,r,frontier,inside,dir,style:tool,walking:g.walking,swing:!!g.swing&&g.time-g.swing.start<g.swing.ttl}
}
// The two server modes use the same interpolation data. Remote pilots live
// on the view model and must never enter a campaign checkpoint.
export function updatePeers(g,players){
  const updated=new Map()
  for(const p of players){
    const prev=g.peers?.get(p.id)
    if(!p.pos||p.pos.frontier!==g.s.frontier)continue
    const {i,j,r,inside,x,y}=p.pos
    const same=prev&&prev.i===i&&prev.j===j&&prev.r===r&&prev.inside===inside
    updated.set(p.id,{...p.pos,name:p.name,friend:p.friend,at:performance.now(),
      fromX:same?prev.x:x,fromY:same?prev.y:y})
  }
  g.peers=updated
}
function conversation(body,session,id,history,note,back,send){
  const modal=body.closest('#modal')
  modal.dataset.panel='chat'
  const heading=modal.querySelector('#heading')
  const status=n('span','','chatStatus')
  heading.after(status)
  heading.before(element('‹ Friends',back))

  const log=n('div','','chat')
  log.setAttribute('role','log')
  log.setAttribute('aria-label','Conversation')
  log.tabIndex=0
  const form=n('form','','actions'),entry=input('Message',240),submit=n('button','Send','action primary')
  entry.enterKeyHint='send'
  entry.onkeydown=e=>{
    e.stopPropagation()
    if(e.key==='Escape'&&!e.isComposing)modal.querySelector('.close').click()
  }
  form.append(entry,submit)
  form.onsubmit=e=>{
    e.preventDefault()
    const text=entry.value.trim()
    if(text&&!entry.disabled)send(text,entry)
  }
  body.append(log,note,form,n('div','The host can read messages. Chat clears on disconnect.','desc'))

  // Sync runs four times a second. Only append new lines, keeping the reader's
  // scroll position, live announcements and portrait animations intact.
  let latest,displayName
  return function paint(){
    const p=session.players.find(o=>o.id===id)
    if(displayName!==(p?.name||'Chat')){
      displayName=p?.name||'Chat'
      heading.replaceChildren(portrait({name:displayName,role:'hero'}),displayName)
    }
    const online=p?.friend&&p.online
    entry.disabled=submit.disabled=!online
    const label=online?'Online':'Offline'
    if(status.textContent!==label)status.textContent=label
    const messages=history.get(id)
    if(!messages||latest===messages.at(-1))return
    const follow=!latest||messages.at(-1).mine||log.scrollHeight-log.scrollTop-log.clientHeight<8
    for(const {name,text,mine} of messages.slice(messages.indexOf(latest)+1)){
      const line=n('div','',mine?'mine':'')
      line.append(portrait({name,role:'hero'}),n('span',(mine?'You':name)+' · '+text))
      log.append(line)
    }
    latest=messages.at(-1)
    while(log.childElementCount>messages.length)log.firstElementChild.remove()
    if(follow)log.scrollTop=log.scrollHeight
  }
}
export function friends({current,onJoin,onLeave,show,toast,onlineHost=false}){
  let session=null,renderRoster=null,peer=null,busy=false
  const history=new Map()
  function record(id,line){
    const messages=history.get(id)||[]
    messages.push(line);history.set(id,messages.slice(-30))
  }
  async function connect(name,invite){
    if(!isSecureContext)throw Error('Open the server over HTTPS or loopback.')
    const {ml,keys}=await identity()
    let signature,id
    try{
      const data=await rpc({op:'challenge',invite,name,publicKey:encode(keys.publicKey)})
      id=data.id
      const msg=new TextEncoder().encode(JSON.stringify(['Emberwake/v1/login',location.origin,id,name,data.nonce]))
      signature=encode(ml.sign(msg,keys.secretKey))
      const login=await rpc({op:'login',nonce:data.nonce,signature})
      session={...login,players:[],blocked:[],ack:[],failures:0}
    }finally{keys.secretKey.fill(0)}
    localStorage.setItem('ember:pilot',name)
    onJoin(session.seed,session.id)
    void sync(session)
  }
  function leave(){
    const prev=session
    if(!prev)return
    prev.frontier?.()
    session=null;renderRoster=null;peer=null;history.clear()
    clearTimeout(prev.timer)
    rpc({op:'leave'},prev.token).catch(()=>{})
    onLeave()
  }
  async function sync(s){
    if(s!==session)return
    try{
      const update=await rpc({op:'sync',pos:locationOf(current()),ack:s.ack},s.token)
      if(s!==session)return
      const g=current()
      s.players=update.players;s.blocked=update.blocked;s.failures=0
      s.ack=update.events.map(e=>e.id)
      for(const e of update.events){
        if(e.kind==='message'){
          record(e.from,{name:e.name,text:e.text})
          if(peer!==e.from||!renderRoster?.root.isConnected)toast('Message from '+e.name+' · P')
        }else if(e.kind==='pulse'){
          if(!g.fallen&&g.s.hp>0){
            g.heal(Math.min(12,g.max-g.s.hp))
            g.fx.push({x:g.s.x,y:g.s.y-12,nova:56,color:'#72ffe2',life:.65,ttl:.65})
            g.emit('save')
          }
          toast(e.name+' sent a healing pulse')
        }else toast(e.name+(e.kind==='request'?' sent a friend request':' accepted your request'))
      }
      updatePeers(g,s.players)
      if(renderRoster?.root.isConnected)renderRoster.update()
      else renderRoster=null
    }catch(error){
      if(s!==session)return
      if(error.status===401||++s.failures>=4){
        leave();toast('Server disconnected. Co-op progress saved on this device.')
        return
      }
    }
    if(s===session)s.timer=setTimeout(()=>sync(s),document.hidden?3000:240)
  }
  function panel(body){
    body.classList.add('friends')
    const note=n('p','','serverNotice')
    note.setAttribute('role','status')
    async function run(fn){
      if(busy)return
      busy=true;note.textContent=''
      try{await fn()}catch(err){note.textContent=err.message}finally{busy=false}
    }
    if(!session){
      const name=input('Pilot name',20),invite=input('Server invite',128,true)
      name.value=localStorage.getItem('ember:pilot')||''
      const form=n('form','','actions')
      const join=n('button','Join server','action primary')
      form.append(name,invite,join)
      form.onsubmit=e=>{
        e.preventDefault()
        run(async()=>{
          if(!name.value.trim()||!invite.value.trim())throw Error('Enter your pilot name and the host’s invite.')
          join.disabled=true
          try{await connect(name.value.trim(),invite.value.trim())}finally{invite.value='';join.disabled=false}
        })
      }
      if(onlineHost)body.append(n('h3','Official worlds'),element('Play online',()=>location.assign('./worlds.html'),true),
        n('div','Sign in to play together. For a private invitation, open the host’s server below.','desc'),note)
      else body.append(n('h3','Join this server'),n('div',location.origin,'desc'),form,note)
      body.append(n('div','Join only a host you trust. Your solo slot stays separate. Other players see your name, player ID and position.','desc'),
        n('h3','Saved servers'))
      let saved=[]
      try{saved=JSON.parse(localStorage.getItem('ember:servers')||'[]').map(address).slice(0,12)}catch{}
      const update=()=>{localStorage.setItem('ember:servers',JSON.stringify(saved));show()}
      for(const url of saved){
        const line=n('div','','row')
        line.append(n('div',url,'info'),element('Open',()=>window.open(url,'_blank','noopener,noreferrer')),
          element('Forget',()=>{saved=saved.filter(u=>u!==url);update()}))
        body.append(line)
      }
      const field=input('Server URL',180)
      const add=n('div','','actions')
      add.append(field,element('Add server',()=>run(()=>{
        let url
        try{url=address(field.value)}catch{throw Error('Enter a full HTTPS or loopback server address.')}
        if(saved.includes(url))throw Error('Server already saved.')
        if(saved.length>=12)throw Error('Remove a server first.')
        saved.push(url);update()
      })))
      body.append(add,n('p','Host from a terminal with npm run friends. Share the server address and private invite with your group. Bookmarks open that server in a separate tab.'))
      return
    }
    const s=session
    if(peer){
      const id=peer
      const send=(text,entry)=>run(async()=>{
        await rpc({op:'message',to:id,text},s.token)
        if(s!==session)return
        record(id,{name:s.name,text,mine:true})
        if(entry.value.trim()===text)entry.value=''
        if(renderRoster?.root.isConnected)renderRoster.update()
      })
      const update=conversation(body,s,id,history,note,()=>{peer=null;show()},send)
      renderRoster={root:body,update}
      update()
      return
    }
    const action=(op,to)=>run(async()=>{
      await rpc({op,to},s.token)
      if(s!==session)return
      if(op==='block'||op==='remove'){history.delete(to);peer=null;show()}
      if(op==='pulse')note.textContent='Pulse sent.'
      if(['request','accept','decline','unblock'].includes(op))note.textContent='Updated.'
    })
    const line=n('div','','row')
    line.append(n('div',s.name+' · '+s.id.slice(0,8)+' · Seed '+s.seed,'info'),element('Disconnect',leave))
    body.append(line,note)
    const roster=n('div')
    let stamp=''
    function paint(){
      const next=JSON.stringify([s.players.map(({pos,...p})=>[p,pos?.r,pos?.i,pos?.j,pos?.inside]),s.blocked])
      if(next===stamp)return
      stamp=next
      roster.replaceChildren(n('h3','Pilots · '+(1+s.players.filter(p=>p.online).length)+' online'))
      if(!s.players.length)roster.append(n('p','Waiting for another pilot. Share the invitation from the host terminal privately.'))
      for(const p of s.players){
        const row=n('div','','row'),actions=n('div','','actions')
        const where=p.shared?' · Lantern Quay':p.pos?' · '+(p.pos.inside||'Surface')+' '+p.pos.i+', '+(-p.pos.j):' · Offline'
        const who=n('div',p.name+(p.friend?' ★':''),'info')
        who.append(n('div',p.id.slice(0,8)+where,'desc'))
        const add=(name,op)=>actions.append(element(name,()=>action(op,p.id)))
        if(p.friend){
          actions.append(element('Chat',()=>{peer=p.id;show()},true))
          if(p.online&&!p.shared)add('Heal pair','pulse')
          add('Remove','remove')
        }else if(p.incoming){add('Accept','accept');add('Decline','decline')}
        else if(p.sent)actions.append(n('span','Sent','desc'))
        else add('Add friend','request')
        add('Block','block')
        row.append(who,actions);roster.append(row)
      }
      for(const p of s.blocked)roster.append(element('Unblock '+p.name,()=>action('unblock',p.id)))
      roster.append(n('p','Heal pair restores up to 12 HP to both friends in the same area. Stay within 90 steps. Cooldown is 30 seconds.'))
    }
    body.append(element('Enter Lantern Quay',()=>{
      if(s!==session)return
      renderRoster=null
      s.frontier?.()
      s.frontier=enterFrontier(body,data=>rpc(data,s.token),()=>{
        s.frontier=null
        if(s===session)show()
      })
    },true),n('div','A shared village, raid, shops and optional PvP. The host saves this pilot separately.','desc'),roster)
    paint()
    renderRoster={root:body,update:paint}
  }
  function trials(command){
    if(!session)throw Error('Join a Friends server to play with a party.')
    return rpc({...command,op:'trials'},session.token)
  }
  return {panel,leave,trials,get connected(){return !!session}}
}
