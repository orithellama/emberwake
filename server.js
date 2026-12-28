import {phoneShare} from './mobile.js'
import {gzipCache} from './asset-cache.js'
import http from 'node:http'
import https from 'node:https'
import { randomBytes } from 'node:crypto'
import { gzip } from 'node:zlib'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { readFile, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import os from 'node:os'
import { extname } from 'node:path'

const useDist = process.argv.includes('--dist') || !existsSync(new URL('./public/index.html',import.meta.url))
if(useDist && !existsSync(new URL('./dist/index.html',import.meta.url))) {
  throw new Error('Static build missing. Run npm run build first.')
}
const friends=process.argv.includes('--friends')
const port = Number(process.env.PORT || (friends ? 4283 : process.argv.includes('--dist') ? 4282 : 4281))
const host = process.argv.includes('--lan') ? '0.0.0.0' : '127.0.0.1'
const tls=process.env.EMBER_CERT&&process.env.EMBER_KEY ? {
  cert:await readFile(process.env.EMBER_CERT),key:await readFile(process.env.EMBER_KEY),minVersion:'TLSv1.2'
}:null
const origin=process.env.EMBER_ORIGIN||((tls?'https':'http')+'://127.0.0.1:'+port)
if (!useDist) await import('./scripts/vendor.js')
let party
if(friends){
  if(host==='0.0.0.0'&&(!tls||!process.env.EMBER_ORIGIN))throw Error('Network co-op requires EMBER_ORIGIN, EMBER_CERT and EMBER_KEY.')
  if(new URL(origin).origin!==origin||new URL(origin).protocol!==(tls?'https:':'http:'))throw Error('Set EMBER_ORIGIN to the exact server origin without a trailing slash.')
  const {createParty}=await import('./party.js')
  const {ml_dsa65}=await import(useDist?'./dist/vendor/post-quantum/ml-dsa.js':'./public/vendor/post-quantum/ml-dsa.js')
  const invite=process.env.EMBER_INVITE||randomBytes(18).toString('base64url')
  party=createParty({ml:ml_dsa65,invite,origin,dir:'.friends',seed:Number(process.env.EMBER_SEED||413)})
  if(!process.env.EMBER_INVITE)console.log('Private invitation (share only with your group)  '+invite)
}
const aliases = {
  '/three.module.js': 'node_modules/three/build/three.module.js',
  '/three.core.js': 'node_modules/three/build/three.core.js',
  '/jersey.woff2': 'node_modules/@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2',
}
const compress=promisify(gzip)
const cachedGzip=gzipCache()
const types = {'.webmanifest':'application/manifest+json', '.js':'text/javascript', '.html':'text/html', '.css':'text/css', '.wav':'audio/wav', '.woff2':'font/woff2', '.svg':'image/svg+xml', '.png':'image/png', '.webp':'image/webp'}
const handle=async (req,res) => {
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
  if(req.url==='/mobile'&&mobile)return mobile(req,res)
  if(req.url==='/party'&&party)return party(req,res)
  if(!['GET','HEAD'].includes(req.method))return res.writeHead(405).end()
  try {
    const url = new URL(req.url,'http://localhost')
    const path = url.pathname==='/'?'/index.html':url.pathname
    if (!/^\/[\w./-]*$/.test(path) || path.includes('..')) throw Error()
    const file = useDist ? 'dist'+path : aliases[path] || 'public'+path
    const type = types[extname(file)] || (useDist && file.endsWith('.txt') && 'text/plain; charset=utf-8')
    if (!type) throw Error()
    const asset=new URL(file,import.meta.url)
    const dynamic=!useDist&&path==='/sw.js'
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '')
    const text=/\.(?:js|css|html|webmanifest|svg)$/.test(path)
    if(text)res.setHeader('Vary','Accept-Encoding')
    res.setHeader('Content-Type',type)
    res.setHeader('Cache-Control','no-cache')
    let info
    if(!dynamic){
      info=await stat(asset)
      const {size,mtimeMs}=info
      const tag='W/"'+size+'-'+mtimeMs+'"'
      res.setHeader('ETag',tag)
      if(!range&&req.headers['if-none-match']===tag)return res.writeHead(304).end()
    }
    const acceptsZip=!range&&text&&/(?:^|,)\s*gzip\s*(?:,|$)/i.test(req.headers['accept-encoding']||'')
    let bytes
    if(dynamic){
      const {makeWorker}=await import('./scripts/offline.js')
      const paths=Object.fromEntries(Object.entries(aliases).map(([key,name])=>[key,new URL(name,import.meta.url)]))
      bytes=await makeWorker(fileURLToPath(new URL('./public',import.meta.url)),paths)
      if(acceptsZip&&bytes.length>700){
        bytes=await compress(bytes,{level:3})
        res.setHeader('Content-Encoding','gzip')
      }
    }else if(acceptsZip&&info.size>700){
      const build=async()=>compress(await readFile(asset),{level:3})
      bytes=path==='/sw.js'?await build():await cachedGzip(asset.href,info,build)
      res.setHeader('Content-Encoding','gzip')
    }else bytes=await readFile(asset)
    if(!res.hasHeader('Content-Encoding'))res.setHeader('Accept-Ranges','bytes')
    if (range) {
      const start = Number(range[1]), end = Math.min(Number(range[2]||bytes.length-1),bytes.length-1)
      if(start>end) return res.writeHead(416).end()
      res.statusCode = 206
      res.setHeader('Content-Range',`bytes ${start}-${end}/${bytes.length}`)
      bytes = bytes.subarray(start,end+1)
    }
    res.setHeader('Content-Length',bytes.length)
    res.end(bytes)
  } catch { res.writeHead(404).end() }
}
const mobile=!friends&&!tls?phoneShare({port,lan:host==='0.0.0.0',serve:handle}):null
const server=tls?https.createServer(tls,handle):http.createServer(handle)
server.requestTimeout=15000
server.headersTimeout=10000
server.maxConnections=128
server.listen(port,host,()=>{
  console.log('Emberwake  '+origin)
  if(host==='0.0.0.0'&&!tls) for(const addr of Object.values(os.networkInterfaces()).flat())
    if(addr.family==='IPv4'&&!addr.internal) console.log('LAN  http://'+addr.address+':'+port)
})
