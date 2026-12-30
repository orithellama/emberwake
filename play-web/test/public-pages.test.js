import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {parseHTML} from 'linkedom'
import {build} from 'esbuild'
import {guideURL,hostedLinks} from '../public/guide-links.js'

test('online title puts public destinations into one menu and keeps server tools off the landing page',async()=>{
  const html=await readFile(new URL('../public/title.html',import.meta.url),'utf8')
  const {document}=parseHTML(hostedLinks(html))
  assert.equal(document.querySelectorAll('nav').length,1)
  assert.equal(document.querySelector('a[href*="my-servers"]'),null)
  assert.equal(document.querySelector('#choices #titleWiki').getAttribute('href'),'https://wiki.emberwake.world/')
  assert.equal(document.querySelector('#choices #titleScores').getAttribute('href'),'/highscores')
})

test('both sign-in emails keep the confirmation token in the fragment of the clean lobby URL',async()=>{
  const {authTemplates}=await import('../scripts/auth-templates.js')
  const templates=authTemplates()
  for(const name of ['confirmation','magic_link']){
    const html=templates['mailer_templates_'+name+'_content']
    assert.ok(html.includes('href="{{ .SiteURL }}/worlds#confirm={{ .TokenHash }}"'))
  }
})

test('hosted wiki links go directly to the guide and preserve filters and entry anchors',async t=>{
  const original=globalThis.document
  t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document})
  const base='https://wiki.emberwake.world/'
  const suffix='?category=Quests&series=Guild&q=deep%20water#guild-quest-hide'
  const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8')
  globalThis.document=parseHTML(html).document
  assert.equal(document.querySelector('#links a').getAttribute('href'),'./wiki.html')
  assert.equal(guideURL(suffix),'./wiki.html'+suffix)
  const online=hostedLinks(html.replace('<head>','<head><meta name="emberwake-online" content="true">'))
  globalThis.document=parseHTML(online).document
  assert.equal(document.querySelector('#links a').getAttribute('href'),base)
  assert.equal(guideURL(suffix),base+suffix)
  for(const entry of ['/wiki.html','./wiki.html']){
    for(const search of ['','#guide-weather',suffix]){
      assert.equal(hostedLinks('<a href="'+entry+search+'">'),'<a href="'+base+search+'">')
    }
  }
})

test('public menus load without depending on inventory, landscape or character art',async()=>{
  // A fresh checkout runs this test before the first game build. Stage
  // the same lazily imported QR modules used by the production bundler.
  await import('../scripts/vendor.js')
  const {metafile:{outputs}}=await build({
    absWorkingDir:fileURLToPath(new URL('../',import.meta.url)),
    entryPoints:['highscores','online-lobby','my-servers','title'].map(page=>'public/'+page+'.js'),
    bundle:true,format:'esm',target:'es2022',splitting:true,
    write:false,outdir:'dist',metafile:true
  })
  const seen=new Set()
  function visit(path){
    if(seen.has(path))return
    seen.add(path)
    const output=outputs[path]
    for(const {path,kind} of output.imports)if(kind==='import-statement')visit(path)
    for(const file of Object.keys(output.inputs)){
      assert.doesNotMatch(file,/\/(pack-art|wiki-art|actors|scenery|royal|planet|score-banner|main|jsqr|qrcode|pair-scanner)\.js$/)
    }
  }
  for(const page of ['highscores','online-lobby','my-servers','title'])visit('dist/'+page+'.js')
})
