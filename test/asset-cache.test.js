import test from 'node:test'
import assert from 'node:assert/strict'
import {gzipCache} from '../asset-cache.js'

const revision={size:840,mtimeMs:35}
test('gzip shares concurrent builds and invalidates when either file stat changes',async()=>{
  const cache=gzipCache()
  let builds=0
  const build=()=>Buffer.from(String(++builds))
  const a=cache('game.js',revision,build),b=cache('game.js',revision,build)
  assert.equal(a,b)
  assert.equal((await a).toString(),'1')
  assert.equal((await cache('game.js',{...revision,mtimeMs:36},build)).toString(),'2')
  assert.equal((await cache('game.js',{size:855,mtimeMs:36},build)).toString(),'3')
})

test('LRU limits both entry count and bytes, bypassing oversized responses',async()=>{
  for(const options of [{maxEntries:2},{maxBytes:4}]){
    const cache=gzipCache(options)
    let builds=0
    const load=file=>cache(file,revision,()=>{builds++;return Buffer.alloc(2)})
    await load('one');await load('two');await load('one');await load('three')
    assert.equal(builds,3)
    await load('one')
    assert.equal(builds,3)
    await load('two')
    assert.equal(builds,4)
  }
  const tiny=gzipCache({maxBytes:3})
  const load=()=>tiny('large',revision,()=>Buffer.alloc(4))
  assert.notEqual(await load(),await load())
})

test('stale async completions and read failures do not poison current cache entries',async()=>{
  const cache=gzipCache({maxBytes:3})
  let resolve
  const slow=cache('a',revision,()=>new Promise(done=>{resolve=done}))
  const changed={...revision,mtimeMs:41}
  const current=await cache('a',changed,()=>Buffer.from('new'))
  resolve(Buffer.from('old'))
  await slow
  assert.equal(await cache('a',changed,()=>assert.fail()),current)
  await assert.rejects(cache('b',revision,()=>{throw Error('read failed')}),/read failed/)
  assert.equal((await cache('b',revision,()=>Buffer.from('ok'))).toString(),'ok')
})

test('development and release routes revalidate edits, keep byte ranges raw and leave workers out of cache',async t=>{
  // Exercise the actual server handler without binding a network port.
  const {default:http}=await import('node:http')
  const {mkdtempSync,writeFileSync,copyFileSync,mkdirSync,rmSync,utimesSync}=await import('node:fs')
  const {tmpdir}=await import('node:os')
  const {join}=await import('node:path')
  const {pathToFileURL}=await import('node:url')
  const {gunzipSync}=await import('node:zlib')
  let route
  t.mock.method(http,'createServer',handler=>{
    route=handler
    return {listen(){}}
  })
  async function get(url,headers={}){
    const res={
      headers:{},statusCode:200,
      setHeader(key,value){this.headers[key]=value},
      hasHeader(key){return key in this.headers},
      writeHead(status){this.statusCode=status;return this},
      end(bytes){this.bytes=bytes}
    }
    await route({url,method:'GET',headers:{'accept-encoding':'gzip',...headers}},res)
    return res
  }
  for(const mode of ['public','dist']){
    const dir=mkdtempSync(join(tmpdir(),'emberwake-http-'))
    t.after(()=>rmSync(dir,{recursive:true,force:true}))
    const write=(file,data)=>writeFileSync(join(dir,file),data)
    for(const name of ['server.js','asset-cache.js','mobile.js'])copyFileSync(new URL('../'+name,import.meta.url),join(dir,name))
    mkdirSync(join(dir,mode))
    mkdirSync(join(dir,'scripts'))
    write('package.json','{"type":"module"}')
    write('scripts/vendor.js','')
    write('scripts/offline.js',"let sequence=0;export function makeWorker(){return Buffer.from(String(++sequence).repeat(840))}")
    write(mode+'/index.html','a'.repeat(840))
    write(mode+'/sw.js','w'.repeat(840))
    await import(pathToFileURL(join(dir,'server.js')))
    const first=await get('/')
    assert.equal(first.headers['Content-Encoding'],'gzip')
    assert.equal(gunzipSync(first.bytes).toString(),'a'.repeat(840))
    assert.equal((await get('/')).bytes,first.bytes)
    assert.equal((await get('/',{'if-none-match':first.headers.ETag})).statusCode,304)
    const partial=await get('/',{range:'bytes=10-16'})
    assert.equal(partial.statusCode,206)
    assert.equal(partial.headers['Content-Encoding'],undefined)
    assert.equal(partial.bytes.toString(),'aaaaaaa')
    write(mode+'/index.html','b'.repeat(840))
    utimesSync(join(dir,mode,'index.html'),1,1)
    const changed=await get('/',{'if-none-match':first.headers.ETag})
    assert.equal(changed.statusCode,200)
    assert.equal(gunzipSync(changed.bytes).toString(),'b'.repeat(840))
    assert.equal((await get('/',{'accept-encoding':'identity'})).bytes.toString(),'b'.repeat(840))
    const sw=await get('/sw.js'),again=await get('/sw.js')
    assert.equal(sw.statusCode,200)
    assert.notEqual(sw.bytes,again.bytes)
    if(mode==='public')assert.notDeepEqual(sw.bytes,again.bytes)
  }
})
