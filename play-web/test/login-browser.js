// Exercise the real lobby on loopback. Only disposable email responses and
// clipboard contents are supplied here. No system clipboard or account access.
import assert from 'node:assert/strict'
import {fork} from 'node:child_process'
import {once} from 'node:events'
import {chromium,webkit} from 'playwright'

const port='4492',origin='http://127.0.0.1:'+port
const host=fork(new URL('../server.js',import.meta.url),['--online-local'],{silent:true,env:{PORT:port}})
host.stderr.pipe(process.stderr)

async function login(browser,portrait,tapEmail){
  const viewport=portrait?{width:402,height:874}:{width:874,height:402}
  const page=await browser.newPage({viewport,isMobile:true,hasTouch:true,serviceWorkers:'block'})
  page.setDefaultTimeout(7000)
  const errors=[],requests=[],email='finch@example.org'
  let signedIn=false,release
  page.on('pageerror',error=>errors.push(error.message))
  await page.addInitScript(()=>{
    window.clipboardReads=0
    Object.defineProperty(navigator,'clipboard',{value:{
      async readText(){window.clipboardReads++;return '0000 0000'}
    }})
  })
  await page.route('**/api/worlds',route=>route.fulfill({json:{
    auth:{mode:'supabase'},worlds:[{id:1,online:0,capacity:100,available:true}],seed:413
  }}))
  await page.route('**/api/friends/online',route=>route.fulfill({json:{friends:[]}}))
  await page.route('**/api/auth/session',route=>route.fulfill({json:signedIn?
    {authenticated:true,name:'Finch'}:{authenticated:false}}))
  await page.route(/\/api\/auth\/(otp|verify)$/,async route=>{
    const request=route.request(),body=request.postDataJSON()
    requests.push(body)
    await new Promise(resolve=>{release=resolve})
    if(request.url().endsWith('/verify')){
      if(body.code!=='01234567')return route.fulfill({status:401,json:{error:'Invalid code'}})
      signedIn=true
    }
    await route.fulfill({json:{ok:true}})
  })

  const loader=page.locator('#travelLoader')
  async function delayedNavigation(trigger,url,label){
    let resume
    const hold=new Promise(resolve=>{resume=resolve})
    await page.route(url,async route=>{await hold;await route.continue()},{times:1})
    try{
      const request=page.waitForRequest(url)
      // Playwright waits for navigation before querying the next locator.
      // Capture the outgoing document in the same turn as the click.
      const state=await page.evaluate(id=>{
        document.getElementById(id).click()
        const layer=document.getElementById('travelLoader')
        return [layer.textContent,layer.offsetHeight>0,document.querySelector('#landing,.pageScroll').inert]
      },trigger)
      await request
      assert.deepEqual(state,[label,true,true])
    }finally{resume()}
  }
  const frame=rotated=>page.waitForFunction(expected=>{
    const style=getComputedStyle(document.body).transform
    const turned=style!=='none'&&Math.abs(new DOMMatrixReadOnly(style).b)>.9
    return turned===expected
  },rotated)
  // An emulated phone has no OS keyboard. Resize only the visual viewport,
  // leaving media queries and the physical orientation unchanged.
  const keyboard=open=>page.evaluate(height=>{
    const vv=window.visualViewport
    if(height)Object.defineProperty(vv,'height',{configurable:true,value:height})
    else delete vv.height
    vv.dispatchEvent(new Event('resize'))
  },open?(portrait?450:206):0)
  async function edit(id){
    assert.equal(await page.getAttribute('#'+id,'enterkeyhint'),'go')
    await page.tap('#'+id)
    await frame(false)
    await keyboard(true)
    await page.waitForFunction(id=>{
      const field=document.getElementById(id),v=window.visualViewport,r=field.getBoundingClientRect()
      const submit=field.form.querySelector('.primary').getBoundingClientRect()
      return document.activeElement===field&&r.width>r.height&&r.top>=v.offsetTop-1&&
        submit.top>=v.offsetTop-1&&submit.bottom<=v.offsetTop+v.height+1&&
        r.bottom<=v.offsetTop+v.height+1&&r.left>=-1&&r.right<=v.width+1
    },id)
  }
  async function submit(path,tap,body){
    const button=page.getByRole('button',{name:path==='otp'?'Email me a code':'Verify code',exact:true})
    await Promise.all([
      page.waitForRequest(origin+'/api/auth/'+path),
      tap?button.tap():page.keyboard.press('Enter')
    ])
    await loader.waitFor()
    assert.equal(await loader.textContent(),path==='otp'?'Sending your code…':'Checking your sign-in…')
    await page.waitForFunction(()=>!document.activeElement.matches('input'))
    await keyboard(false)
    await frame(portrait)
    assert.deepEqual(requests.at(-1),body)
    release()
    await loader.waitFor({state:'hidden'})
  }
  try{
    await page.goto(origin+'/')
    await delayedNavigation('titlePlay',origin+'/worlds','Opening online play…')
    await page.waitForURL(origin+'/worlds')
    await page.locator('#email').waitFor()
    await frame(portrait)
    await edit('email')
    await page.keyboard.type(email)
    await submit('otp',tapEmail,{email})
    await page.locator('#verify').waitFor()
    await frame(portrait)
    assert.equal(await page.evaluate(()=>document.activeElement.id==='code'),false)
    assert.equal(await page.evaluate(()=>window.clipboardReads),0)
    await page.tap('#pasteCode')
    await page.waitForFunction(()=>document.getElementById('code').value==='00000000')
    assert.equal(await page.evaluate(()=>window.clipboardReads),1)
    assert.equal(requests.length,1,'Paste alone must not submit an attempt')
    await edit('code')
    await submit('verify',true,{email,code:'00000000'})
    await page.getByText('Invalid code',{exact:true}).waitFor()
    assert.ok(await loader.isHidden())
    await page.evaluate(()=>{navigator.clipboard.readText=async()=>{throw new Error('Permission denied')}})
    await page.tap('#pasteCode')
    await page.getByText(/use Paste, or type/).waitFor()
    assert.equal(requests.length,2)
    await edit('code')
    await page.fill('#code','999')
    // A plain paste event, including extra whitespace that would run past a
    // short maxlength, must replace the old input and retain the leading zero.
    await page.locator('#code').evaluate(input=>{
      const event=new Event('paste',{bubbles:true,cancelable:true})
      const data=new DataTransfer()
      data.setData('text/plain','  0 1 2 3 4 5 6 7  ')
      Object.defineProperty(event,'clipboardData',{value:data})
      input.dispatchEvent(event)
    })
    assert.equal(await page.inputValue('#code'),'01234567')
    assert.equal(requests.length,2)
    await submit('verify',false,{email,code:'01234567'})
    await page.locator('#w1').waitFor()
    await frame(portrait)
    assert.equal(requests.length,3)
    assert.deepEqual(errors,[])
    await delayedNavigation('w1',origin+'/?world=1','Joining World 1…')
  }finally{
    release?.()
    await page.close()
  }
}

try{
  await once(host.stdout,'data',{signal:AbortSignal.timeout(15000)})
  for(const engine of [chromium,webkit]){
    const browser=await engine.launch({executablePath:(engine===chromium?process.env.CHROMIUM:process.env.WEBKIT)||undefined})
    try{
      for(const portrait of [true,false]){
        await login(browser,portrait,portrait===(engine===webkit))
        console.log(engine.name(),portrait?'portrait':'landscape','email, paste, Go, loader, retry and world selection passed')
      }
    }finally{await browser.close()}
  }
}finally{
  if(host.exitCode===null&&host.signalCode===null){
    const ended=once(host,'exit')
    host.kill()
    await ended
  }
}
