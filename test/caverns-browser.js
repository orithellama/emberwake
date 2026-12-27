import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'
import {Game,newGame} from '../public/game.js'

for(const [engine,width,height] of [[chromium,1160,670],[webkit,812,375]]){
  const mobile=engine===webkit
  const browser=await engine.launch(mobile?{executablePath:process.env.WEBKIT}:{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']})
  try{
    for(const [r,inside] of [[0,'cave'],[1,'dungeon'],[2,'deep3'],[3,'deep1']]){
      const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'})
      page.setDefaultTimeout(8000)
      const errors=[]
      page.on('pageerror',err=>errors.push(err.message))
      const game=new Game({...newGame(413),r})
      game.jump(...game.goals.cave,0,12,inside)
      if(r===2){
        const echo=game.zone.objects.find(o=>o.echo)
        Object.assign(game.s,{x:echo.x,y:echo.y+5})
      }
      await page.addInitScript(s=>localStorage.setItem('emberwake:slot:1',JSON.stringify(s)),game.s)
      await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
      await page.getByText('Continue',{exact:true}).click()
      await page.evaluate(()=>document.fonts.ready)
      await page.waitForTimeout(360)
      assert.deepEqual(errors,[])
      await page.screenshot({path:'test-results/cavern-'+r+'-'+width+'.png'})
      if(r===2){
        await page.keyboard.press('e')
        await page.getByText('Choir of ice · Buried record',{exact:true}).waitFor()
        assert.match(await page.locator('body').innerText(),/Recovered 2 × Sky silk/)
      }
      assert.deepEqual(errors,[])
      await page.close()
    }
    console.log('Cave and vault playthrough passed at '+width+' × '+height)
  }finally{await browser.close()}
}
