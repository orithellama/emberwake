import {createHash} from 'node:crypto'
import {readFile,readdir} from 'node:fs/promises'
import {extname,join,relative,sep} from 'node:path'

// Build a self-contained worker for static hosting as well as a local HTTPS
// server. Only public, immutable game assets belong in the offline snapshot.
export async function makeWorker(root,aliases={}){
  const files=new Map()
  for(const entry of await readdir(root,{recursive:true,withFileTypes:true})){
    if(!entry.isFile())continue
    const path=join(entry.parentPath,entry.name)
    const name=relative(root,path).split(sep).join('/')
    if(name.split('/').some(part=>part.startsWith('.'))||name==='sw.js')continue
    if(!['.js','.css','.html','.svg','.webmanifest','.png','.webp','.woff2','.wav'].includes(extname(name)))continue
    files.set(name,path)
  }
  for(const [url,path] of Object.entries(aliases))files.set(url.slice(1),path)
  const list=Array.from(files.keys()).sort()
  const hash=createHash('sha256').update(worker.toString())
  for(const name of list)hash.update(name).update(await readFile(files.get(name)))
  return Buffer.from('('+worker.toString()+')('+JSON.stringify(list)+',"'+hash.digest('hex')+'")\n')
}

function worker(files,revision){
  const scope=self.registration.scope
  const prefix='emberwake:'+scope+':'
  const version=prefix+revision
  const allowed=new Set(files.map(path=>new URL(path,scope).href))
  self.addEventListener('install',event=>{
    event.waitUntil((async()=>{
      const store=await caches.open(version)
      // Let an existing session finish on its current build. An incomplete
      // download never replaces the last good version.
      await store.addAll(Array.from(allowed,url=>new Request(url,{cache:'no-cache',credentials:'omit',redirect:'error'})))
    })())
  })
  self.addEventListener('activate',event=>{
    event.waitUntil((async()=>{
      for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==version)await caches.delete(name)
      await self.clients.claim()
    })())
  })
  self.addEventListener('fetch',event=>{
    const req=event.request
    if(req.method!=='GET'||req.headers.has('Range'))return
    const url=new URL(req.url)
    url.search=url.hash=''
    const key=url.href===scope?new URL('index.html',scope).href:url.href
    if(!allowed.has(key))return
    event.respondWith(caches.open(version).then(store=>store.match(key)).catch(()=>null).then(match=>match||fetch(req)))
  })
}
