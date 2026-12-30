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
const local=process.argv.includes('--online-local')
const online=local||process.argv.includes('--online')
const guide=online&&await import('./public/guide-links.js')
const fly=online&&!local&&process.env.EMBER_PROXY==='fly'
if(fly&&!process.env.FLY_APP_NAME)throw Error('Fly Proxy mode requires a Fly app.')
if(online&&(friends||process.argv.includes('--lan')||local&&process.argv.includes('--online')))throw Error('Run online behind a loopback proxy, separately from Friends or LAN.')
const port = Number(process.env.PORT || (online ? 4360 : friends ? 4283 : process.argv.includes('--dist') ? 4282 : 4281))
const host = fly||process.argv.includes('--lan') ? '0.0.0.0' : '127.0.0.1'
const tls=process.env.EMBER_CERT&&process.env.EMBER_KEY ? {
  cert:await readFile(process.env.EMBER_CERT),key:await readFile(process.env.EMBER_KEY),minVersion:'TLSv1.2'
}:null
const origin=process.env.EMBER_ORIGIN||((tls?'https':'http')+'://127.0.0.1:'+port)
if(online && (local ? origin!=='http://127.0.0.1:'+port||tls : new URL(origin).origin!==origin||!origin.startsWith('https://')))
  throw Error('Set EMBER_ORIGIN to the exact public HTTPS origin for --online. Unset it for --online-local.')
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
// Only named online pages have clean public routes. Assets, API endpoints,
// WebSockets and the downloadable offline build keep their existing paths.
const onlinePages=new Map(['/worlds','/highscores','/my-servers'].map(route=>[route,route+'.html']))
const legacyPages=new Map([['/index.html','/'],['/title.html','/']])
for(const [route,file] of onlinePages){
  legacyPages.set(file,route)
  legacyPages.set(route+'/',route)
}
const compress=promisify(gzip)
const cachedGzip=gzipCache()
const canonicalHost=fly&&new URL(origin).host
// Cache the public template only. Account state is applied per request below.
let edgeTitle,mediaOrigin=''
if(useDist&&fly&&origin==='https://emberwake.world'){
  const {regionalMenu,mediaBase}=await import('./online/title-media.js')
  edgeTitle=await regionalMenu(fileURLToPath(new URL('./dist/',import.meta.url)))
  mediaOrigin=' '+mediaBase
}
const sockets=online?' '+origin.replace(/^http/,'ws'):''
const policy=(media='')=>"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:"+media+"; font-src 'self'"+media+"; connect-src 'self'"+sockets+"; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
const standardPolicy=policy(),titlePolicy=policy(mediaOrigin)
const types = {'.webmanifest':'application/manifest+json', '.js':'text/javascript', '.html':'text/html', '.css':'text/css', '.wav':'audio/wav', '.woff2':'font/woff2', '.svg':'image/svg+xml', '.png':'image/png', '.webp':'image/webp'}
const handle=async (req,res) => {
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  if(online){
    res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()')
    res.setHeader('X-Frame-Options','DENY')
  }
  if(fly){
    res.setHeader('Strict-Transport-Security','max-age=31536000')
    // The listener opens only after this process has acquired its world lease.
    if(req.url==='/healthz'&&req.method==='GET')return res.writeHead(200,{'Cache-Control':'no-store'}).end('ok')
    if(req.headers.host!==canonicalHost){
      if(req.headers.host===process.env.FLY_APP_NAME+'.fly.dev'&&['GET','HEAD'].includes(req.method)&&req.url.startsWith('/'))
        return res.writeHead(308,{Location:origin+req.url}).end()
      return res.writeHead(421).end()
    }
  }
  res.setHeader('Content-Security-Policy',standardPolicy)
  if(online&&req.url.startsWith('/api/'))return network.http(req,res)
  if(req.url==='/mobile'&&mobile)return mobile(req,res)
  if(req.url==='/party'&&party)return party(req,res)
  if(!['GET','HEAD'].includes(req.method))return res.writeHead(405).end()
  try {
    const url = new URL(req.url,'http://localhost')
    if(online){
      const canonical=legacyPages.get(url.pathname)
      // Leave the fragment to the browser so email tokens stay off the wire.
      if(canonical)return res.writeHead(308,{Location:canonical+url.search}).end()
      if(['/wiki','/wiki/','/wiki.html'].includes(url.pathname))
        return res.writeHead(302,{Location:guide.hostedWiki+url.search}).end()
    }
    const entry=url.pathname==='/'||url.pathname==='/index.html'
    const title=online&&entry&&!/^([1-9]|10)$/.test(url.searchParams.get('world'))
    const page=online&&onlinePages.get(url.pathname)
    const path=title?'/title.html':entry?'/index.html':page||url.pathname
    if (!/^\/[\w./-]*$/.test(path) || path.includes('..')) throw Error()
    const privateDirectory=online&&!local&&path==='/my-servers.html'
    if(page==='/worlds.html'&&!local)
      res.setHeader('Permissions-Policy','camera=(self), microphone=(), geolocation=()')
    if(privateDirectory){
      // Check the local session before serving the directory shell. The API
      // still verifies the pilot and authorizes every server action.
      res.setHeader('Vary','Cookie')
      try{
        if(!await network.signedIn(req))
          return res.writeHead(302,{Location:'/worlds?next=servers','Cache-Control':'no-store'}).end()
      }catch{
        return res.writeHead(503,{'Cache-Control':'no-store','Retry-After':'5'}).end('Sign-in unavailable. Please try again.')
      }
    }
    const file = useDist ? 'dist'+path : aliases[path] || 'public'+path
    const type = types[extname(file)] || (useDist && file.endsWith('.txt') && 'text/plain; charset=utf-8')
    if (!type) throw Error()
    const asset=new URL(file,import.meta.url)
    if(online && path==='/sw.js')throw Error()
    if(online&&(entry||page&&!useDist)){
      const mode=local?'local':'supabase'
      const regional=path==='/title.html'&&edgeTitle
      if(regional)res.setHeader('Content-Security-Policy',titlePolicy)
      let html=(regional||await readFile(asset,'utf8')).replace('<head>','<head>\n<meta name="emberwake-online" content="true" data-auth="'+mode+'">')
      if(!useDist)html=guide.hostedLinks(html)
      if(path==='/title.html'){
        // Render the correct label on the very first paint, even after a refresh.
        // Auth errors must never prevent the public title from loading.
        try{if(await network.signedIn(req))html=html.replace('>Play online</span>','>Play now</span>')}
        catch{console.warn('Login status temporarily unavailable.')}
        res.setHeader('Vary','Cookie')
      }
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
      return res.end(html)
    }
    const dynamic=!useDist&&path==='/sw.js'
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '')
    const text=/\.(?:js|css|html|webmanifest|svg)$/.test(path)
    if(text)res.setHeader('Vary',privateDirectory?'Cookie, Accept-Encoding':'Accept-Encoding')
    res.setHeader('Content-Type',type)
    const immutable=online&&useDist&&/^\/ew-[\w-]+-[A-Z0-9]{8}\.(js|css)$/.test(path)
    const reusable=online&&useDist&&['/title.webp','/jersey.woff2','/mark.svg'].includes(path)
    res.setHeader('Cache-Control',privateDirectory?'no-store':immutable?'public, max-age=31536000, immutable':reusable?'public, max-age=3600':'no-cache')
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
const mobile=!online&&!friends&&!tls?phoneShare({port,lan:host==='0.0.0.0',serve:handle}):null
const server=tls?https.createServer(tls,handle):http.createServer(handle)
let network
if(online){
  const {startOnline}=await import('./online/server.js')
  network=await startOnline({server,local,origin,fly})
  const shutdown=async()=>{
    server.close()
    await network.close()
  }
  process.once('SIGTERM',shutdown)
  process.once('SIGINT',shutdown)
}
server.requestTimeout=15000
server.headersTimeout=10000
server.maxConnections=online?2048:128
server.listen(port,host,()=>{
  console.log('Emberwake  '+origin)
  if(!fly&&host==='0.0.0.0'&&!tls) for(const addr of Object.values(os.networkInterfaces()).flat())
    if(addr.family==='IPv4'&&!addr.internal) console.log('LAN  http://'+addr.address+':'+port)
})
