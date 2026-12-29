// Render a static link card with the game's own landing artwork and lettering.
// Run node scripts/share-banner.js after a change to the title screen.
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import {build} from 'esbuild'

const background=await readFile('public/title.png','base64')
const font=await readFile('node_modules/@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2','base64')
const {outputFiles}=await build({entryPoints:['public/art/logo.js'],bundle:true,
  write:false,format:'iife',globalName:'lettering'})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM || undefined})
try{
  const page=await browser.newPage({viewport:{width:1200,height:630}})
  await page.setContent(`<!doctype html><style>
    @font-face{font-family:Jersey;src:url(data:font/woff2;base64,${font})}
    body{margin:0;background:#211331}
    img{position:absolute;width:100%;height:100%;object-fit:cover;object-position:61% 50%}
    main{position:absolute;inset:0;background:linear-gradient(90deg,#1b0a3190,#1b0a3145 32%,transparent 61%)}
    header{position:absolute;top:31%;left:5%;width:600px}
    canvas{display:block;width:100%;image-rendering:pixelated}
    div{display:flex;align-items:center;justify-content:center;gap:20px;
        font:42px Jersey;color:#fff4bf;letter-spacing:5px;text-shadow:0 4px #280f34,0 0 15px #280f34}
    i{display:block;width:14px;height:14px;background:#ffcd72;transform:rotate(45deg);box-shadow:3px 3px #822b52}
    </style><img src="data:image/png;base64,${background}"><main><header>
    <canvas></canvas><div><i></i>THE LOST LETTERS<i></i></div></header></main>`)
  await page.addScriptTag({content:outputFiles[0].text})
  await page.evaluate(async()=>{
    lettering.logo(document.querySelector('canvas'))
    await document.fonts.ready
    await document.images[0].decode()
  })
  await page.screenshot({path:'public/emberwake-share.png'})
}finally{await browser.close()}
