import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {mediaBase,regionalMenu,titleMedia} from '../online/title-media.js'

test('only public menu art, font and icon use the regional cache',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'emberwake-menu-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const fixtures=['title.webp','jersey.woff2','mark.svg']
  await Promise.all([...fixtures,'unrelated.js'].map(name=>writeFile(join(dir,name),name)))
  const original=await readFile(new URL('../public/title.html',import.meta.url),'utf8')
  await writeFile(join(dir,'title.html'),original)
  const media=await titleMedia(dir)
  assert.deepEqual(media.map(asset=>asset.name),fixtures)
  const page=await regionalMenu(dir)
  for(const {file} of media){
    assert.match(file,/^[0-9a-f]{16}-/)
    assert.ok(page.includes(mediaBase+file))
  }
  assert.match(page,/<img id="titleArt"[^>]+crossorigin/)
  assert.match(page,/url\(\/jersey.woff2\)/)
  assert.match(page,/href="\/mark.svg"/)
  assert.doesNotMatch(page,/<script[^>]+https:|<link rel="stylesheet"[^>]+https:/)
  assert.ok(!original.includes(mediaBase))
  await writeFile(join(dir,'title.webp'),'changed')
  const next=await titleMedia(dir)
  assert.notEqual(next[0].file,media[0].file)
  assert.deepEqual(next.slice(1),media.slice(1))
})

test('shared URLs include a public, correctly sized preview without room or account information',async()=>{
  const {shareTags}=await import('../scripts/share.js')
  const png=await readFile(new URL('../public/emberwake-share.png',import.meta.url))
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1200,630])
  for(const name of ['title','index','worlds','my-servers','highscores','wiki']){
    const html=shareTags(name,await readFile(new URL('../public/'+name+'.html',import.meta.url),'utf8'))
    assert.match(html,/property="og:image" content="https:\/\/emberwake\.world\/emberwake-share\.png"/)
    assert.match(html,/name="twitter:card" content="summary_large_image"/)
    const expected=name==='wiki'?'https://wiki.emberwake.world/':
      'https://emberwake.world/'+(['title','index'].includes(name)?'':name)
    assert.ok(html.includes('property="og:url" content="'+expected+'"'))
    assert.ok(html.includes('rel="canonical" href="'+expected+'"'))
  }
})
