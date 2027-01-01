import {hostedLinks} from '../public/guide-links.js'
import {shareTags} from './share.js'
// Build the hosted app from exactly the staged client files. Keep the bundles
// at the root so the sound and map worker URLs relative to import.meta.url work.
import {build,transform} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'

export async function bundleOnline(stage){
  const options={absWorkingDir:stage,bundle:true,format:'esm',target:'es2022',minify:true}
  const {metafile:{outputs}}=await build({...options,
    entryPoints:['main.js','online-lobby.js','highscores.js','title.js','my-servers.js'],
    outdir:stage,entryNames:'ew-[name]-[hash]',chunkNames:'ew-chunk-[hash]',
    metafile:true,splitting:true
  })
  // A separate worker global has no access to the entry point's module cache.
  await build({...options,entryPoints:['map-worker.js'],outfile:'map-worker.js',allowOverwrite:true})
  for(const page of ['index','worlds','highscores','title','my-servers']){
    const file=join(stage,page+'.html')
    const styles=[],preload=new Set()
    // The hosted world and the downloadable solo client have separate releases.
    let html=(await readFile(file,'utf8'))
      .replace(/(<span id="version">)v[\d.]+/,'$1World v1.0')
      .replace(/<link rel="modulepreload" href="\.\/three\.\w+\.js">\s*/g,'')
      .replace(/<link rel="stylesheet" href="\.?\/([\w-]+\.css)">\s*/g,(_,name)=>{
        styles.push(readFile(join(stage,name),'utf8'))
        return ''
      })
      .replace(/<script type="module" src="\.?\/([\w-]+\.js)">/g,(_,entry)=>{
        const [src,info]=Object.entries(outputs).find(([,out])=>out.entryPoint===entry)
        for(const dep of info.imports)if(dep.kind==='import-statement')preload.add(dep.path)
        return '<script type="module" src="/'+src+'">'
      })
    if(!styles.length||!html.includes('src="/ew-'))throw Error('Unexpected online template '+page)
    const {code}=await transform((await Promise.all(styles)).join('\n'),{loader:'css',minify:true,target:'es2022'})
    const hash=createHash('sha256').update(code).digest('hex').slice(0,8).toUpperCase()
    const sheet='ew-'+page+'-'+hash+'.css'
    await writeFile(join(stage,sheet),code)
    const links=['<link rel="stylesheet" href="/'+sheet+'">',...[...preload].map(src=>'<link rel="modulepreload" href="/'+src+'">')]
    html=html.replace('</head>',links.join('\n')+'\n</head>')
    await writeFile(file,shareTags(page,hostedLinks(html)))
  }
}
