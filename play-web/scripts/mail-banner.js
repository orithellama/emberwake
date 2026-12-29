// Render the in-game art once for mail clients that cannot draw on canvas.
// Run node scripts/mail-banner.js from the project root after changing the art.
import {writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {chromium} from 'playwright'

const {outputFiles}=await build({
  stdin:{contents:`
    export {logo} from './public/art/logo.js'
    export {sky} from './public/art/sky.js'
    export {mountains} from './public/art/mountains.js'
    export {scenery} from './public/art/scenery.js'
    export {actor} from './public/art/actors.js'
    export {royal} from './public/art/royal.js'
  `,resolveDir:process.cwd()},
  format:'iife',globalName:'art',bundle:true,write:false
})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM || undefined})
try {
  const page=await browser.newPage()
  await page.addScriptTag({content:outputFiles[0].text})
  const image=await page.evaluate(()=>{
    const canvas=document.createElement('canvas')
    canvas.width=272
    canvas.height=84
    const g=canvas.getContext('2d')
    g.imageSmoothingEnabled=false
    g.drawImage(art.sky(500,120),-317,-1)
    g.drawImage(art.mountains(272,87),0,11)
    function place(sprite,x,y,scale=1){
      const w=Math.round(sprite.width*scale),h=Math.round(sprite.height*scale)
      g.drawImage(sprite,x-Math.floor(w/2),y-h,w,h)
    }
    place(art.royal('palace'),233,82,.52)
    place(art.scenery('house',2),198,83,.68)
    place(art.scenery('tree',3),264,86,1.08)
    place(art.scenery('tree',2),41,83,.77)
    place(art.scenery('tree',3),10,85,1.09)
    for(let x=0;x<272;x++){
      const y=Math.round(76+Math.sin(x*.063)*2+Math.cos(x*.17))
      g.fillStyle='#281b34'
      g.fillRect(x,y,1,11)
      g.fillStyle=x%6?'#db6c74':'#ffc470'
      g.fillRect(x,y,1,1)
      if(x%9===0)g.fillRect(x,y-(x%4),1,3)
    }
    place(art.scenery('bush'),55,81)
    place(art.scenery('flower'),81,81)
    place(art.scenery('bush'),246,82)
    place(art.actor('hero',0,1,1),121,80,1.18)
    place(art.actor('fire',0,1,0),146,81)
    const title=document.createElement('canvas')
    art.logo(title)
    g.drawImage(title,60,8)
    const output=document.createElement('canvas')
    output.width=544
    output.height=168
    const ctx=output.getContext('2d')
    ctx.imageSmoothingEnabled=false
    ctx.drawImage(canvas,0,0,544,168)
    return output.toDataURL('image/png').split(',')[1]
  })
  await writeFile('public/emberwake-mail.png',Buffer.from(image,'base64'))
} finally {
  await browser.close()
}
