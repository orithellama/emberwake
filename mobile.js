import {networkInterfaces} from 'node:os'
import {randomBytes} from 'node:crypto'
import {createServer} from 'node:http'

export function localAddresses(interfaces=networkInterfaces()){
  const ips=[]
  for(const [name,entries] of Object.entries(interfaces)){
    if(/^(utun|tun|tap|tailscale|docker|bridge|veth|vmnet|wg\d)/i.test(name))continue
    for(const a of entries){
      if(a.internal||a.family!=='IPv4')continue
      const [x,y]=a.address.split('.').map(Number)
      if(x===10||x===172&&y>=16&&y<=31||x===192&&y===168)ips.push(a.address)
    }
  }
  return ips
}

// A desktop on loopback must explicitly request LAN sharing. No files are
// written. Only one pending copy can be claimed, once, in the next 5 minutes.
export function phoneShare({port,lan,serve,addresses=localAddresses,now=Date.now}){
  let pending,listener,ip,expire,closing,busy=false
  const stop=()=>{
    pending=null
    clearTimeout(expire)
    if(listener){
      listener.close()
      listener.closeAllConnections()
      listener=null
    }
    clearTimeout(closing)
    ip=null
  }
  const link=()=>new URL('http://'+ip+':'+port).origin+'/'
  const refresh=()=>{
    clearTimeout(closing)
    closing=setTimeout(stop,30*60*1000)
    closing.unref()
  }
  async function enable(address){
    if(ip===address){refresh();return}
    stop()
    if(!lan){
      const host=createServer((req,res)=>{
        if(req.headers.host!==new URL(link()).host)return res.writeHead(403).end()
        refresh()
        return serve(req,res)
      })
      host.maxConnections=32
      host.requestTimeout=15000
      host.headersTimeout=10000
      await new Promise((resolve,reject)=>{
        host.once('error',reject)
        host.listen(port,address,resolve)
      })
      listener=host
    }
    ip=address
    refresh()
  }
  return async function mobile(req,res){
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Type','application/json')
    const reply=(status,data)=>{res.writeHead(status);res.end(JSON.stringify(data))}
    const bad=(code,error)=>reply(code,{error})
    const {origin,host}=req.headers
    if(req.method!=='POST'||req.headers['content-type']!=='application/json')return bad(405,'Use the menu in the game.')
    if(origin!=='http://'+host)return bad(403,'Open the game at its own address.')
    const desktop=['127.0.0.1','localhost'].some(h=>host===new URL('http://'+h+':'+port).host)
      &&req.socket.remoteAddress==='127.0.0.1'
    try{
      const data=[]
      let size=0
      for await(const part of req){
        size+=part.length
        if(size>(desktop?4000000:512))return bad(413,'Save too large. Export it from Settings instead.')
        data.push(part)
      }
      const {op,token,address,save}=JSON.parse(Buffer.concat(data).toString())
      if(op==='claim'){
        if(!ip||origin+'/'!==link()||!pending||pending.until<=now()||pending.token!==token)
          return bad(410,'This copy has expired or was already opened. Create a fresh link on your computer.')
        const result=pending.save
        pending=null
        clearTimeout(expire)
        return reply(200,{save:result})
      }
      if(!desktop)return bad(403,'Create the link on the computer running Emberwake.')
      const ips=addresses()
      if(op==='status')return reply(200,{ips,active:ip,lan})
      if(busy)return bad(409,'Finishing your previous request. Try again.')
      if(op==='stop'){stop();return reply(200,{})}
      if(op!=='share'||!ips.includes(address))return bad(400,'Pick a local network address.')
      busy=true
      try{
        await enable(address)
        let url=link()
        clearTimeout(expire);pending=null
        if(save?.version===1){
          pending={token:randomBytes(24).toString('base64url'),save,until:now()+300000}
          url+='#voyage='+pending.token
          expire=setTimeout(()=>{pending=null},300000)
          expire.unref()
        }
        return reply(200,{url})
      }finally{busy=false}
    }catch{bad(400,'Unable to share here. Check your Wi-Fi and try again.')}
  }
}
