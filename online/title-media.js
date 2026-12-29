// The wiki and the Fly image build from the same three public files. Derive
// immutable names from bytes so an older deployment cannot serve stale art.
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'

export const mediaBase='https://wiki.emberwake.world/media/'
export async function titleMedia(directory,font=join(directory,'jersey.woff2')){
  return Promise.all(['title.webp','jersey.woff2','mark.svg'].map(async name=>{
    const bytes=await readFile(name==='jersey.woff2'?font:join(directory,name))
    const id=createHash('sha256').update(bytes).digest('hex').slice(0,16)
    return {name,bytes,file:id+'-'+name}
  }))
}

// Only the public menu uses the regional distribution. All scripts and stylesheets
// stay on the game origin. Browsers can use Fly if an edge file is unavailable.
export async function regionalMenu(directory){
  const media=await titleMedia(directory)
  const urls=Object.fromEntries(media.map(({name,file})=>[name,mediaBase+file]))
  const art=urls['title.webp'],font=urls['jersey.woff2']
  const html=await readFile(join(directory,'title.html'),'utf8')
  return html
    .replace('href="/title.webp"', 'crossorigin href="'+art+'"')
    .replace('href="/jersey.woff2"', 'href="'+font+'"')
    .replace('</head>',`<link rel="icon" href="${urls['mark.svg']}" type="image/svg+xml" crossorigin>
<style>
@font-face{font-family:MenuJersey;src:url("${font}") format("woff2"),url(/jersey.woff2) format("woff2");font-display:swap}
:root{--font:MenuJersey,'Courier New',monospace}
</style>
</head>`)
    .replace('<div id="embers"',`<img id="titleArt" alt="" crossorigin fetchpriority="high" src="${art}"><div id="embers"`)
}
