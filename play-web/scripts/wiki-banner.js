// Capture the wiki's own canvas illustrations once so they paint before
// any catalogue code runs. Run node scripts/wiki-banner.js after art changes.
import {writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {chromium} from 'playwright'

const {outputFiles}=await build({
  stdin:{contents:`
    export {logo} from './public/art/logo.js'
    export {sky} from './public/art/sky.js'
    export {mountains} from './public/art/mountains.js'
    export {wikiArt} from './public/wiki-art.js'
    export {actor} from './public/art/actors.js'
    export {drawPlanet} from './public/art/planet.js'
  `, resolveDir:process.cwd()},format:'iife',globalName:'art',bundle:true,write:false
})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined})
try{
  const page=await browser.newPage()
  await page.addScriptTag({content:outputFiles[0].text})
  const images=await page.evaluate(()=>{
    const {logo,sky,mountains,wikiArt,actor,drawPlanet}=art
    const make=(width,height)=>Object.assign(document.createElement('canvas'),{width,height})
    const brand=make(160,37),c=make(680,105),g=c.getContext('2d')
    logo(brand)
    const globe=make(94,74)
    drawPlanet(globe.getContext('2d'),47,37,30,0,0,413)
    g.imageSmoothingEnabled=false
    g.drawImage(sky(680,140,0),0,0)
    g.drawImage(globe,450,-6)
    g.drawImage(mountains(680,119,0),0,-5)
    function place(image,x,y,scale) {
      const w=Math.round(scale*image.width),h=Math.round(scale*image.height)
      g.drawImage(image,x-Math.floor(w/2),y-h,w,h)
    }
    place(wikiArt('palace'),622,98,.64)
    place(wikiArt('house',2),568,103,.6)
    place(wikiArt('tree',3),675,113,1.15)
    place(wikiArt('tree',1),381,105,.83)
    place(wikiArt('bush'),410,105,.68)
    place(wikiArt('tree',2),586,109,.72)
    place(wikiArt('tree',0),651,109,.61)
    for(let x=0;x<c.width;x++) {
      const y=Math.round(98+Math.sin(x*.063)*2+Math.cos(x*.17))
      g.fillStyle='#622e4a';g.fillRect(x,y,1,7)
      g.fillStyle=x%5?'#e46873':'#ffc470';g.fillRect(x,y,1,1)
      if (x%13===0 || x%9===1)g.fillRect(x,y-(x%4),1,3)
    }
    place(actor('hero',0,1,1),441,98,1.35)
    place(wikiArt('fire'),471,99,.85)
    place(wikiArt('shroom'),399,99,.73)
    place(wikiArt('bush'),632,106,1)
    place(wikiArt('flower'),518,101,1)
    return [brand,c].map(img=>img.toDataURL().split(',')[1])
  })
  for(const [i,name] of ['logo','horizon'].entries()){
    await writeFile('public/wiki-'+name+'.png',Buffer.from(images[i],'base64'))
  }
}finally{await browser.close()}
