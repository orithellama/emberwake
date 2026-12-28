import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'
import {Game,newGame} from '../public/game.js'
import {design} from '../public/gear.js'
import {quoteTrade} from '../public/realms.js'

const url=process.env.GAME_URL||'http://127.0.0.1:4281/'
const slot='emberwake:slot:1'
const errors=[]
async function visit(browser,width,height){
  const mobile=width<=1024
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'})
  const click=locator=>mobile?locator.tap():locator.click()
  const at=css=>page.locator(css)
  const tile=id=>at('.shopGrid .listing[data-item="'+id+'"]')
  const amount=async css=>{
    const text=await at(css).textContent()
    assert.match(text,/\d/,css+' · '+text)
    return Number(text.replaceAll(',','').match(/\d+/)[0])
  }
  const shot=scene=>page.screenshot({path:'test-results/'+scene+'-'+width+'.png'})
  const saved=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),slot)
  page.setDefaultTimeout(7500)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  async function load(kind,r=0){
    const game=new Game({...newGame(413),r}),{s}=game
    const city=kind==='market'||kind==='king'
    if(city)game.jump(...game.goals.city)
    else if(kind!=='talk')game.jump(0,0,0,-25,'room-'+kind)
    const target=game.zone.objects.find(o=>city?o.kind===kind:kind==='talk'?o.resident===2:o.service===kind)
    Object.assign(s,{x:target.x,y:target.y+16,minutes:510})
    s.bag.coin=r?330:33
    if(kind==='market'&&r===1){
      // A bulk stack to exhaust the merchant's purse, then pairs for testing
      // partial and final sales on a shelf long enough to scroll on desktop.
      s.pack.tier=6
      for(let i=0;i<60;i++){
        const id=design(6+Math.floor(i/16),0,Math.floor(i/8)%2,i%8)
        s.armory.owned.push({id,count:i?2:500})
      }
    }
    await page.goto('about:blank')
    await page.addInitScript(([k,save,id])=>{
      if(location.hash==='#'+id)localStorage.setItem(k,JSON.stringify(save))
    },[slot,s,kind+r])
    await page.goto(url+'#'+kind+r)
    await click(page.getByText('Continue',{exact:true}))
    await page.evaluate(()=>document.fonts.ready)
    if(mobile)await click(at('#use'))
    else await page.keyboard.press('e')
    await at('#panel').waitFor()
    return s
  }
  async function checkLayout(){
    const problems=await page.evaluate(()=>{
      const issues=[]
      for(const n of document.querySelectorAll('#panel,#panel header,#panel .body,#panel .responses,.shelf,.order,.checkout,.stockList,.listing,.reply,.bargain,.bidBody,.bidActions')){
        if(!n.getClientRects().length)continue
        const box=n.getBoundingClientRect()
        if(n.matches('.shopGrid .listing')){
          if(Math.abs(box.width-box.height)>1)issues.push('Rectangular tile · '+box.width+' × '+box.height)
          const next=n.nextElementSibling?.getBoundingClientRect()
          if(next&&next.left<=box.left&&next.top<box.bottom-1)issues.push('Overlapping stock rows')
          if(!n.querySelector('.ware canvas')||!n.querySelector('.shopPrice'))issues.push('Missing art or price · '+n.dataset.item)
        }
        if(box.x<-.5||box.y<-.5||box.right>innerWidth+.5||box.bottom>innerHeight+.5){
          if(!n.matches('.listing'))issues.push(n.className+' outside viewport')
        }
        if(n.clientWidth+1<n.scrollWidth)issues.push(n.className+' wider than container')
        if(n.clientHeight<1)issues.push(n.className+' collapsed')
      }
      return issues
    })
    assert.deepEqual(problems,[],width+'px '+await at('#heading').textContent()+' '+problems)
  }
  await load('talk')
  await at('[data-panel=speech] .portrait canvas').waitFor()
  await at('#heading:has-text("Luma")').waitFor()
  const bottom=await at('#panel').boundingBox()
  assert.ok(bottom.y+bottom.height>=height*.89)
  await checkLayout()
  await shot('conversation')
  if(mobile)await click(at('.reply').first())
  else await page.keyboard.press('1')
  await at('.reply:has-text("Ask more")').waitFor()
  await click(at('.reply').first())
  await click(at('.reply:has-text("Family")'))
  await checkLayout()
  await shot('favors')
  await click(at('.close'))
  if(mobile)await click(at('#magicBook'))
  else await page.keyboard.press('y')
  await click(at('.chapter:has-text("Magic")'))
  await click(at('[data-school="fire"]'))
  await click(at('.artChoice[aria-label="Firewave"]'))
  assert.ok(await at('.artPage .action').isDisabled())
  await checkLayout()
  await shot('spellbook')
  await click(at('[data-school="air"]'))
  await click(at('.artChoice[aria-label="Air dart"]'))
  await click(at('.artPage .action').first())
  assert.equal((await saved()).arts.staff,'air')
  assert.equal((await saved()).style,'staff')
  await click(at('#magicBook'))
  await click(at('.chapter:has-text("Ranging")'))
  await click(at('.artPage .action').first())
  await at('#heading:has-text("Crafting")').waitFor()
  await click(at('.close'))
  await load('bakery')
  await at('#heading:has-text("Honeyloaf")').waitFor()
  await checkLayout()
  await shot('bakery')
  await click(at('.listing:has-text("Pack glow")'))
  await click(at('.submitOrder'))
  await at('[data-panel=speech] .reply:has-text("Back")').waitFor()
  assert.equal((await saved()).bag.coin,21)
  assert.equal((await saved()).fishing.meals[4],1)
  await click(at('.reply').first())
  await click(at('.submitOrder'))
  assert.equal((await saved()).blessing.speed,1.15)
  await click(at('.reply').last())
  const state=await load('market')
  await at('.shopTab').first().waitFor()
  await click(tile('wood'))
  const {max}=quoteTrade(state,'wood',true)
  const {total}=quoteTrade(state,'wood',true,max)
  await click(at('[aria-label="Maximum quantity"]'))
  assert.equal(await at('.quantity').textContent(),String(max))
  await checkLayout()
  await shot('market')
  await click(at('.submitOrder'))
  assert.equal((await saved()).bag.coin,33-total)
  assert.equal((await saved()).bag.wood,max)
  await click(at('.shopTab').last())
  await click(tile('wood'))
  await click(at('.submitOrder'))
  assert.equal((await saved()).bag.wood,max-1)
  assert.equal(await tile('ore').count(),0)
  await click(at('.shopFreight'))
  await click(at('.shopTab').first())
  await click(at('[data-cargo="sunamber"]'))
  assert.match(await at('.cargoRoute').innerText(),/Cinderdeep · 8 crowns/)
  const funds=(await saved()).bag.coin
  await click(at('.submitOrder'))
  assert.equal((await saved()).bag.sunamber,1)
  assert.equal((await saved()).bag.coin,funds-4)
  await click(at('.shopTab').last())
  await click(at('[data-cargo="sunamber"]'))
  await click(at('.submitOrder'))
  assert.equal((await saved()).bag.coin,funds-2)
  await click(at('.shopLink').first())
  await at('#heading:has-text("Wallet")').waitFor()
  await click(at('.close'))
  const market=await load('market',1)
  for(const name of ['Coalpine','Furnace basalt','Torch lily','Cinder morel'])
    await at('.listing:has-text("'+name+'") .ware canvas').waitFor()
  assert.ok(await at('.shopLink:has-text("Imports")').isVisible())
  await checkLayout()
  await click(at('.submitOrder'))
  assert.equal((await saved()).bag.raw1tree,1)
  assert.equal((await saved()).bag.wood,0)
  await click(at('.shopTab').last())
  await click(tile('raw1tree'))
  await click(at('.submitOrder'))
  assert.equal((await saved()).bag.raw1tree,0)
  await click(at('.shopTab').first())
  await click(at('[data-store=weapons]'))
  const weapon=await at('.listing').first().getAttribute('data-item')
  assert.match(weapon,/^gear:/)
  await checkLayout()
  await shot('weapons')
  await click(at('.submitOrder'))
  assert.ok((await saved()).armory.owned.some(o=>'gear:'+o.id===weapon))
  await click(at('.shopTab').last())
  await click(at('.shopDept[data-store=general]'))
  await click(at('.shopFilter[data-filter=Food]'))
  assert.ok(await tile('shroom').isVisible())
  assert.equal(await tile(weapon).count(),0)
  await click(at('.shopFilter[data-filter=Goods]'))
  assert.ok(await tile('crystal').isVisible())
  await click(at('.shopFilter[data-filter=Gear]'))
  await click(tile(weapon))
  const ordinary=await amount('.orderTotal .tender')
  await click(at('.shopDept[data-store=weapons]'))
  await click(tile(weapon))
  const premium=await amount('.orderTotal .tender')
  assert.ok(premium>ordinary,'Weaponsmith pays more for the same sword')
  const before=await amount('.shopFunds'),coins=(await saved()).bag.coin
  await checkLayout()
  await shot('sell-gear')
  await click(at('.submitOrder'))
  assert.ok(!(await saved()).armory.owned.some(o=>'gear:'+o.id===weapon))
  assert.equal((await saved()).bag.coin,coins+premium)
  assert.equal(await amount('.purse'),coins+premium)
  assert.equal(await amount('.shopFunds'),before-premium)
  const id=market.armory.owned.at(-1).id,stack=tile('gear:'+id)
  await click(stack)
  const scroll=()=>at('.stockList.shopGrid').evaluate(n=>n.scrollTop)
  const top=await scroll()
  assert.ok(top>0,'Fixture must scroll')
  const base=await amount('.orderTotal .tender')
  await click(at('.haggle'))
  await click(at('.pitch[data-reason=quality]'))
  await at('.askPrice').fill(String(base+1))
  await checkLayout()
  await shot('bargain')
  await click(at('.makeOffer'))
  await at('.merchantReply').waitFor()
  assert.ok((await at('.merchantReply').innerText()).trim().length)
  assert.equal((await saved()).bag.coin,coins+premium,'Negotiation only transfers funds on acceptance')
  await checkLayout()
  await shot('merchant-reply')
  await click(at('.acceptDeal'))
  assert.equal((await saved()).bag.coin,coins+premium+base+1)
  assert.equal(await amount('.shopFunds'),before-premium-base-1)
  assert.equal((await saved()).armory.owned.find(o=>o.id===id).count,1)
  assert.ok(Math.abs(await scroll()-top)<2,'Keep scroll position after a partial sale')
  await click(at('.submitOrder'))
  assert.equal(await stack.count(),0)
  assert.ok(Math.abs(await scroll()-top)<2,'Keep scroll position when a stack disappears')
  const bulk=tile('gear:'+market.armory.owned[0].id)
  await click(bulk)
  const purse=await amount('.shopFunds'),unit=await amount('.orderTotal .tender')
  await click(at('[aria-label="Maximum quantity"]'))
  assert.equal(await amount('.quantity'),Math.floor(purse/unit))
  await click(at('.submitOrder'))
  assert.equal(await amount('.shopFunds'),purse%unit)
  await click(bulk)
  assert.ok(await at('.submitOrder').isDisabled())
  await click(at('.shopDept[data-store=general]'))
  await click(at('.shopFilter[data-filter=All]'))
  assert.ok(await at('.shopGrid .listing').count())
  await load('king')
  await at('[data-panel=speech] .portrait').waitFor()
  await checkLayout()
  await shot('audience')
  await click(at('.reply').first())
  await at('.reply:has-text("Continue")').waitFor()
  await click(at('.reply').first())
  await page.goto('about:blank')
  await page.addInitScript(k=>{
    if(location.hash!=='#master')return
    const s=JSON.parse(localStorage.getItem(k))
    s.gear.bow=true
    s.mastery={staff:4000,gun:1200,sword:1200}
    localStorage.setItem(k,JSON.stringify(s))
  },slot)
  await page.goto(url+'#master')
  await click(page.getByText('Continue',{exact:true}))
  for(const [chapter,technique,tool,value] of [
    ['Magic','Firewave','staff','firewave'],['Melee','Tide saber','sword','saber'],
    ['Shooting','Rail rifle','gun','rifle'],['Ranging','Iron crossbow','bow','crossbow']
  ]){
    await click(at('#magicBook'))
    await click(at('.chapter:has-text("'+chapter+'")'))
    if(chapter==='Magic')await click(at('[data-school="fire"]'))
    await click(at('.artChoice[aria-label="'+technique+'"]'))
    await checkLayout()
    if(chapter==='Magic'||chapter==='Melee')await shot('master-'+chapter)
    await click(at('.artPage .action').first())
    assert.equal((await saved()).arts[tool],value)
  }
  await page.close()
  console.log('Passed portrait dialogue and shop transactions at',width,height)
}
for(const [engine,sizes] of [[chromium,[[1440,900],[844,390],[568,320]]],[webkit,[[1024,768],[812,375]]]]){
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']}:{executablePath:process.env.WEBKIT||undefined})
  try{
    for(const size of sizes)await visit(browser,...size)
  }finally{await browser.close()}
}
assert.deepEqual(errors,[])
