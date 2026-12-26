const element=(tag,text='',cls='')=>{
  const n=document.createElement(tag);n.textContent=text;n.className=cls;return n
}
const action=(text,callback)=>{
  const b=element('button',text,'action');b.onclick=callback;return b
}
async function request(data){
  const res=await fetch('./mobile',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(data),credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)})
  if(!res.headers.get('Content-Type')?.includes('application/json'))throw Error('Use the solo server on your computer. Run npm start and open the printed address.')
  const result=await res.json()
  if(!res.ok)throw Error(result.error||'Unable to create this link.')
  return result
}
async function qr(url){
  const {default:qrcode}=await import('./vendor/qrcode.js')
  const code=qrcode(0,'M')
  code.addData(url);code.make()
  const n=code.getModuleCount(),c=element('canvas','','qr')
  c.width=c.height=(n+8)*5
  c.setAttribute('aria-label','Scan on your phone to open Emberwake')
  const g=c.getContext('2d')
  g.fillStyle='white';g.fillRect(0,0,c.width,c.height)
  g.fillStyle='#160f26'
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(code.isDark(i,j))g.fillRect(20+j*5,20+i*5,5,5)
  return c
}

export async function phonePanel(body,save,show){
  const status=element('p','Checking your connection…','desc')
  status.setAttribute('role','status')
  const steps=element('ol','','shareSteps')
  for(const s of ['Connect both devices to the same trusted Wi-Fi.','Create a link, then scan the code with your phone camera.','On iPhone, open in Safari and use Share → Add to Home Screen. Turn on Open as Web App if shown.','Keep the computer and Wi-Fi sharing on.'])steps.append(element('li',s))
  const options=element('div','','actions'),result=element('div','','shareLink')
  body.append(steps,options,result,status)
  const stop=action('Stop sharing',async()=>{
    try{await request({op:'stop'});show()}catch(e){status.textContent=e.message}
  })
  const display=async(url,copied,canStop,lan)=>{
    const link=element('a',url)
    link.href=url;link.target='_blank';link.rel='noreferrer noopener'
    const copy=action('Copy link',async()=>{
      try{await navigator.clipboard.writeText(url);copy.textContent='Copied'}
      catch{const range=document.createRange();range.selectNode(link);getSelection().removeAllRanges();getSelection().addRange(range);copy.textContent='Select & copy'}
    })
    const info=element('div')
    info.append(element('h3',copied?'One-time save copy':'Open on phone'),link,copy)
    if(canStop)info.append(stop)
    result.replaceChildren(await qr(url),info)
    status.textContent=(copied?'Claim within 5 minutes. Anyone with this link can take the copy. Progress stays separate. ':'')+
      (canStop?(lan?'Stop the terminal server to close LAN access.':'Wi-Fi access closes after 30 minutes without a request.'):'')
  }
  try{
    if(!['127.0.0.1','localhost','[::1]'].includes(location.hostname)){
      steps.children[1].textContent='Scan the code with your phone camera.'
      return await display(new URL('./',location.href).href,false,false,false)
    }
    const {ips,active,lan}=await request({op:'status'})
    if(!ips.length)throw Error('No local Wi-Fi address found. Connect this computer to Wi-Fi and reopen the menu.')
    const list=element('select')
    list.setAttribute('aria-label','Local network address')
    for(const ip of ips)list.add(new Option(ip,ip))
    if(active)list.value=active
    if(ips.length>1)options.append(list)
    const include=element('input')
    include.type='checkbox'
    if(save){
      const label=element('label',' Include a copy of world '+save.seed)
      label.prepend(include)
      options.append(label)
    }
    const create=action('Create link',async()=>{
      create.disabled=true
      try{
        const copied=!!save&&include.checked
        const {url}=await request({op:'share',address:list.value,save:copied?save:null})
        await display(url,copied,true,lan)
      }catch(e){status.textContent=e.message}
      finally{create.disabled=false}
    })
    create.classList.add('primary')
    options.append(create)
    if(active)options.append(stop)
    status.textContent='Creating a link makes the solo game available on this network over HTTP. Share only on trusted Wi-Fi. Your desktop save stays here.'
    if(lan)status.textContent+=' The server is already open on the LAN.'
  }catch(e){status.textContent=e.message}
}
export function takeLink(){
  if(!/^#voyage=[\w-]{32}$/.test(location.hash))return ''
  const link=location.href
  history.replaceState(null,'',location.pathname)
  return link
}
export async function receiveCopy(link,validate,offer,error){
  let token
  try{
    const url=new URL(link)
    if(url.origin===location.origin&&url.pathname===new URL('./',location.href).pathname)token=/^#voyage=([\w-]{32})$/.exec(url.hash)?.[1]
  }catch{}
  if(!token)return error('Paste the complete one-time link from this computer and port.')
  try{
    const {save}=await request({op:'claim',token})
    validate(save)
    offer(save)
  }catch(e){error(e.message||'This copy cannot be loaded. Create a fresh link on your computer.')}
}
