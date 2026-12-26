// Repaint the Home Screen icon from the same sprite as the HUD portrait.
// Run with the development server running, after changing the courier art.
import {chromium} from 'playwright'
import {writeFile} from 'node:fs/promises'

const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined})
try{
  const page=await browser.newPage()
  await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
  const icons=await page.evaluate(async()=>{
    const {actor}=await import('./art/actors.js')
    const hero=actor('hero',1,0,0)
    const field=document.createElement('canvas')
    field.width=field.height=64
    const g=field.getContext('2d')
    const rect=(color,x,y,w=1,h=1)=>{g.fillStyle=color;g.fillRect(x,y,w,h)}
    const colors=['#17142e','#231d42','#302557','#443068','#623570','#8b416d','#b95569','#e47760','#ffae69']
    for(let i=0;i<64;i++)rect(colors[Math.floor((i/64)**1.4*9)],0,i,64)
    for(const [x,y,w,c] of [[0,33,13,4],[51,30,17,4],[2,35,23,4],[44,38,19,6],[56,36,13,6],[0,39,14,6],[4,41,21,6],[43,45,21,7],[0,49,33,8],[54,48,13,8]])rect(colors[c],x,y,w,2)
    for(const [x,y,tint] of [[9,23,'#ffd262'],[50,10,'#86feec'],[56,37,'#fff2b0'],[25,6,'#ff994a'],[5,43,'#ffb64f'],[17,8,'#fff4bf']]){
      rect(tint,x-2,y,5);rect(tint,x,y-3,1,7);rect('#fffce7',x,y)
    }
    for(let i=0;i<40;i++)rect('#e3abbb',i*19%64,2+i*11%38)
    g.imageSmoothingEnabled=false
    g.drawImage(hero,9,10,46,58)
    return [180,192,512].map(size=>{
      const c=document.createElement('canvas')
      c.width=c.height=size
      const ctx=c.getContext('2d')
      ctx.imageSmoothingEnabled=false
      ctx.drawImage(field,0,0,size,size)
      return [size,c.toDataURL('image/png').split(',')[1]]
    })
  })
  for(const [size,b64] of icons)await writeFile(new URL('../public/app-'+size+'.png',import.meta.url),Buffer.from(b64,'base64'))
}finally{await browser.close()}
