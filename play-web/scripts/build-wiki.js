import {shareTags} from './share.js'
// Build the standalone reference site from the same entry point as the local
// guide. Only wiki-site/ is linked to Vercel. Never copy public/ or game dist/.
import {build,transform} from 'esbuild'
import {copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join, relative} from 'node:path'
import {titleMedia} from '../online/title-media.js'
import {wikiScenes} from '../public/wiki-scenes.js'
import {catalogue,categories} from '../public/catalogue.js'

const root=fileURLToPath(new URL('../',import.meta.url))
const site=join(root,'wiki-site')
const output=join(site,'dist')
const stage=await mkdtemp(join(site,'.stage-'))
try{
  const {metafile,outputFiles}=await build({
    absWorkingDir:root,entryPoints:['public/wiki.js'],bundle:true,format:'esm',
    target:'es2022',minify:true,metafile:true,write:false,
    outdir:stage,entryNames:'assets/[name]-[hash]'
  })
  const [bundle]=outputFiles
  const [info]=Object.values(metafile.outputs)
  if(outputFiles.length!==1||info.imports.length||
     Object.keys(info.inputs).some(file=>/^(public\/(main|view|friends|mobile|sound)|server|party)\.js$/.test(file))){
    throw new Error('Unexpected dependency in standalone wiki bundle')
  }
  await mkdir(join(stage,'assets'))
  await writeFile(bundle.path,bundle.contents)
  for(const asset of ['wiki-logo.png','wiki-horizon.png','mark.svg','app-180.png']){
    await copyFile(join(root,'public',asset),join(stage,asset))
  }
  await mkdir(join(stage,'wiki-scenes'))
  const images=new Set(Object.values(wikiScenes).flatMap(scene=>[scene.src,scene.map]).filter(Boolean))
  for(const file of images){
    if(!/^\/wiki-scenes\/[a-z0-9-]+\.webp$/.test(file))throw Error('Unexpected wiki scene path')
    await copyFile(join(root,'public',file),join(stage,file))
  }
  const font=join(root,'node_modules/@fontsource/jersey-10')
  await copyFile(join(font,'files/jersey-10-latin-400-normal.woff2'),join(stage,'jersey.woff2'))
  await mkdir(join(stage,'media'))
  for(const {file,bytes} of await titleMedia(join(root,'public'),join(stage,'jersey.woff2'))){
    await writeFile(join(stage,'media',file),bytes)
  }
  await copyFile(join(font,'LICENSE'),join(stage,'jersey-license.txt'))
  await copyFile(join(root,'LICENSE'),join(stage,'emberwake-license.txt'))

  // Inline the small shared styles instead of blocking the first paint on
  // two more round trips. Start the catalogue download from the document head.
  const sheets=await Promise.all(['wiki.css','dropdowns.css'].map(file=>readFile(join(root,'public',file),'utf8')))
  const {code}=await transform(sheets.join('\n'),{loader:'css',minify:true})
  const entry='./'+relative(stage,bundle.path).replaceAll('\\','/')
  const preload='<link rel="modulepreload" href="'+entry+'">'
  // Only include lightweight fields from the first two or three visible
  // rows. The main bundle still owns all article content and filter logic.
  const counts=new Map([['All',catalogue.length]])
  for(const p of catalogue)counts.set(p.category,(counts.get(p.category)||0)+1)
  const opening={
    count:catalogue.length.toLocaleString('en-US'),
    topics:['All',...categories.slice(0,categories.indexOf('Gear'))].map(key=>[key,counts.get(key).toLocaleString('en-US')]),
    entries:catalogue.slice(0,12).filter(p=>p.art[0]==='icon').map(p=>[p.id,p.name,p.category,p.art[1],p.caption||p.category])
  }
  const preview=await build({
    stdin:{contents:`import {opening} from './scripts/wiki-opening.js';opening(${JSON.stringify(opening)})`,resolveDir:root},
    bundle:true,format:'iife',target:'es2022',minify:true,write:false
  })
  const early=preview.outputFiles[0].text
  if(early.length>45000||/<\/script/i.test(early))throw Error('Check the inline wiki links')
  const html=(await readFile(join(root,'public/wiki.html'),'utf8'))
    .replace(/<link rel="manifest"[^>]+>/,'')
    .replace('<link rel="stylesheet" href="./wiki.css">',preload)
    .replace('<link rel="stylesheet" href="./dropdowns.css">',()=>'<style>'+code+'</style>')
    .replace('href="./wiki.html"','href="./"')
    .replace('<script type="module"',()=>'<script>'+early+'</script><script type="module"')
    .replaceAll('href="./index.html"','href="https://emberwake.world/"')
    .replace('./wiki.js',entry)
  if(/index\.html|manifest\.webmanifest|\.\/wiki\.js/.test(html)||!html.includes('assets/wiki-')){
    throw new Error('Check the wiki template for game links or an unbundled script')
  }
  // Links from the game and existing bookmarks also work at /wiki.html.
  for(const file of ['index.html','wiki.html'])await writeFile(join(stage,file),shareTags('wiki',html))
  await rm(output,{recursive:true,force:true})
  await rename(stage,output)
  console.log('Standalone wiki built in wiki-site/dist')
}finally{
  await rm(stage,{recursive:true,force:true})
}
