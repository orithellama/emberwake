import {dyes,lenses,masks} from './art/heraldry.js'
import {paintHeader,request,warning} from './lobby-ui.js'
import {validName} from './pilot-name.js'
import {installPairLogin} from './pair-login.js'
import {updateNotice} from './update-notice.js'

const $ = id => document.getElementById(id)
const fmt = n => n.toLocaleString('en-US')
const key = 'emberwake:online:'

if(matchMedia('(pointer:coarse)').matches&&window.visualViewport){
  const viewport=window.visualViewport
  // On iOS the keyboard resizes the visual viewport, not the layout.
  // Follow it without overriding the user's pinch zoom.
  function fit(){
    if(viewport.scale!==1)return
    document.body.style.setProperty('--view-h',viewport.height+'px')
    document.body.style.setProperty('--view-y',viewport.offsetTop+'px')
    if(document.activeElement.matches('input'))
      document.activeElement.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  viewport.addEventListener('resize',fit)
  viewport.addEventListener('scroll',fit)
  fit()
}

const post=(path,body={})=>request('auth/'+path,{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
})

function lobby(){
  const updates=updateNotice({container:$('gate'),onReady:()=>refresh(true)})
  // A redirect from /my-servers#create keeps its fragment in the
  // browser. Remember this one supported destination across a refresh.
  if(location.hash==='#create'&&new URLSearchParams(location.search).get('next')==='servers')
    history.replaceState(null,'',location.pathname+'?next=create')
  // A link preview must never consume the one-time token.
  let pairToken
  function readLink(){
    const params=new URLSearchParams(location.hash.slice(1))
    if(location.hash)history.replaceState(null,'',location.pathname+location.search)
    if(params.has('error')||params.has('error_description')||params.has('access_token'))warning('Please request a new sign-in email.')
    pairToken=params.get('pair')
    return params.get('confirm')
  }
  let hash=readLink()
  // An email confirmation may open in a fresh tab. Remember only the requested
  // page for the lifetime of the code, never the address or sign-in token.
  const destinationKey=key+'pendingPage'
  let next=new URLSearchParams(location.search).get('next')
  if(hash&&!next)try{
    const pending=JSON.parse(localStorage.getItem(destinationKey))
    if(pending?.expires>Date.now())next=pending.page
  }catch{}
  const afterLogin=next==='servers'?'/my-servers':next==='create'?'/my-servers#create':null
  try{
    const message=sessionStorage.getItem(key+'error')
    sessionStorage.removeItem(key+'error')
    if(message)warning(message)
  }catch{warning('Enable browser storage to join a world.')}

  const pairing=installPairLogin({post,complete:async()=>{
    await account()
    if(pilot)void onlineFriends()
    else message('Enable cookies and try signing in again.',true)
  },message})
  const status=$('accountStatus'),email=$('email'),code=$('code'),name=$('name')
  const labels={signin:'Play online',verify:'Check your email',confirmLink:'Sign in',create:'Create your pilot',directory:'Choose a world'}
  let stage,mode,pilot,localToken,busy=false,resendTimer,refreshing=false,revision=0
  let worlds=[],friends=[],direction=0
  const look={mask:0,eyes:0,dye:0}
  const demoHeaders=token=>token?{Authorization:'Bearer '+token}:{}
  function message(text,error=false){
    status.textContent=text
    status.classList.toggle('error',error)
  }
  function show(next){
    if(next===stage)return
    stage=next
    for(const id of Object.keys(labels))$(id).hidden=id!==next
    $('gate').dataset.stage=next
    $('pageTitle').textContent=labels[next]
    const scan=$('scanDevice')
    const oldApp=window.webkit?.messageHandlers?.emberwake&&!scan.hasAttribute('data-camera')
    scan.hidden=mode!=='supabase'||next!=='signin'||oldApp||scan.hasAttribute('data-no-camera')||!navigator.mediaDevices?.getUserMedia
    if(next!=='directory')$('pairDevice').hidden=true
    $('signout').hidden=next!=='directory'&&(next!=='create'||mode==='local')
    $('signout').textContent=mode==='local'?'Switch test pilot':'Sign out on this device'
    $('retry').hidden=true
    if(next!=='verify'){
      clearTimeout(resendTimer)
      resendTimer=null
    }
    message('')
  }

  // Guests should reach the email form without loading any character art.
  async function portrait(canvas,{dye=0,mask=0,eyes=0}={},dir=0){
    const sprites=await import('./art/actors.js').catch(()=>null)
    if(!sprites)return
    const {actor}=sprites
    const frame=actor('hero',0,0,dir,'idle:sword|look,'+[dye,mask,eyes,0].join(','))
    const ctx=canvas.getContext('2d')
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(frame,(canvas.width-frame.width)>>1,canvas.height-frame.height-2)
  }
  function designer(){
    $('styles').replaceChildren()
    direction=0
    for(const [field,label,colors] of [['mask','Mask',masks],['eyes','Eyes',lenses],['dye','Scarf',dyes.map(row=>row[0])]]){
      const group=document.createElement('div')
      group.className='palette'
      group.setAttribute('role','group')
      group.setAttribute('aria-label',label)
      const description=document.createElement('span')
      group.append(description)
      look[field]=0
      colors.forEach((value,i)=>{
        const swatch=document.createElement('button')
        swatch.type='button'
        swatch.title=value+' '+label.toLowerCase()
        swatch.setAttribute('aria-label',swatch.title)
        const color=field==='eyes'?'#63e9ff':field==='mask'?'#fff3ce':dyes[0][2]
        swatch.style.setProperty('--swatch',i?dyes[i][2]:color)
        swatch.onclick=()=>{
          look[field]=i
          for(const b of group.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===swatch))
          description.textContent=label+' · '+value
          portrait($('preview'),look,direction)
        }
        swatch.setAttribute('aria-pressed',String(!i))
        group.append(swatch)
      })
      description.textContent=label+' · '+colors[0]
      $('styles').append(group)
    }
    portrait($('preview'),look)
  }
  $('turn').onclick=()=>{
    direction=(direction+1)%4
    portrait($('preview'),look,direction)
  }

  const availability=w=>!w?.available?'Offline':w.online>=w.capacity?'Full':'Open'
  function enter(id){
    if(updates.held||busy||!pilot||availability(worlds.find(w=>w.id===id))!=='Open')return
    if(mode==='local')try{
      sessionStorage.setItem(key+'name',pilot.name)
      sessionStorage.setItem(key+'token',localToken)
    }catch{return warning('Enable browser storage for the local demo.')}
    location.assign('/?world='+id)
  }
  // Patch only changed text and remove vanished rows. Polling keeps keyboard
  // focus, scroll and pending pointer clicks on the same buttons.
  function update(el,text){
    if(el.textContent!==text)el.textContent=text
  }
  function rows(container,items,keyFor,create,paint){
    const previous=new Map([...container.children].map(node=>[node.dataset.key,node]))
    for(const item of items){
      const id=String(keyFor(item))
      let row=previous.get(id)
      if(!row){
        row=create(item)
        row.type='button'
        row.dataset.key=id
        container.append(row)
      }
      previous.delete(id)
      paint(row,item)
    }
    for(const row of previous.values())row.remove()
  }
  function drawDirectory(){
    update($('population'),fmt(worlds.reduce((sum,w)=>sum+w.online,0))+' online')
    $('worldNotice').hidden=worlds.length>0
    $('worldNotice').textContent='No worlds available. Try refreshing in a moment.'
    rows($('choices'),worlds,w=>w.id,w=>{
      const row=document.createElement('button')
      row.className='world'
      row.id='w'+w.id
      row.innerHTML='<strong></strong><span class="count"></span><span class="meter" aria-hidden="true"><i></i></span><span class="joinAction"></span>'
      row.querySelector('strong').textContent='World '+w.id
      row.onclick=()=>enter(w.id)
      return row
    },(row,w)=>{
      const state=availability(w)
      row.disabled=state!=='Open'
      update(row.querySelector('.joinAction'),row.disabled?state:'Enter ›')
      update(row.querySelector('.count'),w.online+' / '+w.capacity)
      row.querySelector('i').style.width=Math.min(100,100*w.online/w.capacity)+'%'
      row.setAttribute('aria-label',(row.disabled?state+' · ':'Enter ')+'World '+w.id)
    })
    rows($('friends'),friends,f=>f.name,f=>{
      const row=document.createElement('button')
      row.className='friend'
      row.innerHTML='<strong></strong><span class="count"></span><span class="joinAction"></span>'
      row.querySelector('strong').textContent=f.name
      row.onclick=()=>enter(Number(row.dataset.world))
      return row
    },(row,f)=>{
      const state=availability(worlds.find(w=>w.id===f.world))
      row.dataset.world=f.world
      row.disabled=state!=='Open'
      update(row.querySelector('.count'),'World '+f.world)
      update(row.querySelector('.joinAction'),row.disabled?state:'Join ›')
      row.setAttribute('aria-label',(row.disabled?state+' · ':'Join ')+f.name+' in World '+f.world)
    })
  }
  function signedOut(){
    revision++
    localToken=pilot=null
    friends=[]
    $('friends').replaceChildren()
    update($('pilotName'),'')
    name.value=code.value=''
    try{
      sessionStorage.removeItem(key+'token')
      sessionStorage.removeItem(key+'name')
    }catch{}
    show(mode==='local'?'create':'signin')
    if(mode==='local')designer()
  }
  async function onlineFriends(){
    if(afterLogin)return
    const current=pilot
    try{
      const data=await request('friends/online',{headers:demoHeaders(localToken)})
      if(!current||current!==pilot)return
      friends=data.friends
      $('friendNotice').hidden=friends.length>0
      update($('friendNotice'),'No friends online. Add a friend in the game to see their world here.')
      drawDirectory()
    }catch(error){
      if(current!==pilot)return
      updates.receive(error.update)
      if(updates.held)return
      if(error.status===401){
        signedOut()
        message('Your session expired. Sign in again.',true)
        return
      }
      $('friendNotice').hidden=false
      update($('friendNotice'),'Couldn’t update friends. Try Refresh.')
    }
  }
  function openDirectory(user){
    if(mode==='local')try{
      sessionStorage.setItem(key+'token',localToken)
      sessionStorage.setItem(key+'name',user.name)
    }catch{}
    if(afterLogin){
      pilot=user
      location.replace(afterLogin)
      return
    }
    pilot=user
    $('pairDevice').hidden=mode!=='supabase'||!!user.paired
    code.value=email.value=''
    update($('pilotName'),user.name)
    portrait($('portrait'),user.hero??{})
    show('directory')
    drawDirectory()
  }
  async function account(session){
    const check=++revision
    if(mode==='supabase'&&hash)return show('confirmLink')
    if(mode==='local'){
      $('creationHint').textContent='Local test only. Enter an existing name to resume or choose a new pilot.'
      $('createPilot').textContent='Continue'
      try{localToken=sessionStorage.getItem(key+'token')}catch{}
    }else{
      try{sessionStorage.removeItem(key+'token')}catch{}
    }
    const user=mode==='local'?
      (localToken?await request('pilot',{headers:demoHeaders(localToken)}):{}):
      session??await request('auth/session')
    if(check!==revision)return
    if(mode==='supabase'&&!user.authenticated){
      if(stage!=='verify')signedOut()
      if(pairToken)pairing.accept(pairToken)
      pairToken=null
      return
    }
    if(pairToken){
      pairToken=null
      warning('Already signed in. To pair a different account, sign out and scan a new code.')
    }
    if(user.name){
      if(stage!=='directory'||pilot?.name!==user.name){
        friends=[]
        openDirectory(user)
      }else{
        $('pairDevice').hidden=mode!=='supabase'||!!user.paired
        portrait($('portrait'),user.hero??{})
      }
      return
    }
    if(stage!=='create'){
      pilot=null
      name.value=code.value=email.value=''
      designer()
      show('create')
    }
  }
  async function action(run){
    if(updates.held||busy)return
    busy=true
    revision++
    warning()
    $('gate').setAttribute('aria-busy','true')
    const buttons=[...$('gate').querySelectorAll('form button:not(:disabled),#signout')]
    for(const b of buttons)b.disabled=true
    try{await run()}catch(error){
      updates.receive(error.update)
      message(updates.held?'':error.message,true)
    }
    finally{
      busy=false
      $('gate').removeAttribute('aria-busy')
      for(const b of buttons)if(b.id!=='resend'||!resendTimer)b.disabled=false
    }
  }
  async function sendCode(){
    message('Sending your code…')
    const address=email.value.trim()
    await post('otp',{email:address})
    try{
      if(afterLogin)localStorage.setItem(destinationKey,JSON.stringify({page:next,expires:Date.now()+600000}))
      else localStorage.removeItem(destinationKey)
    }catch{}
    $('sentTo').textContent='Sent to '+address
    show('verify')
    message('')
    code.value=''
    code.focus()
    const until=Date.now()+60000
    clearTimeout(resendTimer)
    function countdown(){
      const seconds=Math.ceil((until-Date.now())/1000)
      $('resend').disabled=seconds>0
      $('resend').textContent=seconds>0?'Resend in '+seconds+'s':'Resend code'
      resendTimer=seconds>0?setTimeout(countdown,1000):null
    }
    countdown()
  }
  $('signin').onsubmit=event=>{event.preventDefault();action(sendCode)}
  $('resend').onclick=()=>action(sendCode)
  $('changeEmail').onclick=$('discardLink').onclick=()=>{
    hash=null
    code.value=''
    show('signin')
    email.focus()
  }
  code.oninput=()=>{code.value=code.value.replace(/[^0-9]/g,'').slice(0,8)}
  $('verify').onsubmit=$('confirmLink').onsubmit=event=>{
    event.preventDefault()
    action(async()=>{
      message('Checking your sign-in…')
      await post('verify',hash?{hash}:{email:email.value.trim(),code:code.value})
      hash=null
      code.value=''
      await account()
      try{localStorage.removeItem(destinationKey)}catch{}
      if(!pilot&&stage!=='create')message('Enable cookies for this site and request a new code.',true)
      if(pilot)void onlineFriends()
    })
  }
  $('signout').onclick=()=>action(async()=>{
    if(mode==='supabase')await post('logout')
    signedOut()
    message(mode==='local'?'':'Signed out.')
  })
  name.oninput=()=>name.setCustomValidity('')
  $('create').onsubmit=event=>{
    event.preventDefault()
    const value=name.value.trim()
    if(!validName(value)){
      name.setCustomValidity('Use 2–20 letters (A–Z), numbers, spaces, dots, dashes or underscores.')
      return name.reportValidity()
    }
    action(async()=>{
      message('Checking pilot name…')
      if(mode==='local'){
        localToken=value
        const current=await request('pilot',{headers:demoHeaders(value)})
        if(current.name){
          openDirectory(current)
          return void onlineFriends()
        }
      }
      try{
        const user=await request('pilot',{method:'POST',
          headers:{'Content-Type':'application/json',...demoHeaders(localToken)},
          body:JSON.stringify({name:value,hero:look})})
        openDirectory(user)
        void onlineFriends()
      }catch(error){
        if(error.status===401)signedOut()
        if(error.status===409)name.focus()
        throw error
      }
    })
  }
  async function refresh(checkAccount=false){
    if(updates.held||refreshing||busy||pairing.active)return
    refreshing=true
    $('refresh').setAttribute('aria-busy','true')
    try{
      // A local demo is always HTTP loopback. On HTTPS the session and
      // world directory are independent. Never spend a sign-in link on load.
      const current=revision
      const checkSession=(!stage||checkAccount)&&!hash&&location.protocol==='https:'
      const [data,session]=await Promise.all([
        request('worlds'),checkSession?request('auth/session'):null
      ])
      updates.receive(data.update)
      if(updates.held)return
      if(current!==revision)return
      worlds=data.worlds
      mode=data.auth.mode
      if(busy)return
      if(!stage||checkAccount)await account(session)
      if(stage==='directory'){
        drawDirectory()
        await onlineFriends()
      }
      if(!$('retry').hidden){
        $('retry').hidden=true
        message('')
      }
    }catch(error){
      updates.receive(error.update)
      if(updates.held)return
      message(error.message,true)
      $('retry').hidden=false
    }finally{
      refreshing=false
      $('refresh').removeAttribute('aria-busy')
    }
  }
  $('refresh').onclick=$('retry').onclick=()=>refresh(true)
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)refresh(true)
  })
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh(true)})
  window.addEventListener('hashchange',()=>{
    hash=readLink()
    if(hash&&mode==='supabase')show('confirmLink')
    else if(pairToken)refresh(true)
  })
  setInterval(()=>{if(!document.hidden&&(stage==='directory'||!stage))refresh()},15000)
  refresh()
}

lobby()
paintHeader()
