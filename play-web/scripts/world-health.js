// Only the three public, aggregate reads. Do not load .env, cookies, message
// bodies, raw server errors, database access or the release operator key.
import {setTimeout as pause} from 'node:timers/promises'
import {pathToFileURL} from 'node:url'

const usage='npm run ops:health -- [http://127.0.0.1:4360] [--watch]'
const metrics=['heartbeat','loopDelay','queue','join','play','simulation','inputWait','inputRejected',
  'sync','syncWork','actionWork','save','activity','predictionCheck','predictionMismatch',
  'bossActivity','bossReset','bossCorrection']
const natural=n=>Number.isSafeInteger(n)&&n>=0
const validWorld=w=>natural(w?.id)&&natural(w.online)&&natural(w.capacity)&&typeof w.available==='boolean'
const validGroup=g=>g&&typeof g==='object'&&!Array.isArray(g)
const time=n=>new Date(n).toISOString()
const endpoints=[
  ['/api/worlds',d=>Array.isArray(d?.worlds)&&d.worlds.every(validWorld)],
  ['/api/performance',d=>natural(d?.windowSeconds)&&natural(d.limit)&&validGroup(d.milliseconds)],
  ['/api/performance/history',d=>Array.isArray(d?.minutes)&&d.minutes.every(m=>
    natural(m?.startMs)&&m.startMs<=8.64e15&&validGroup(m.milliseconds))]
]

export function options(args){
  const watch=args.includes('--watch'),others=args.filter(a=>a!=='--watch')
  const url=URL.parse(others[0]??'http://127.0.0.1:4360')
  if(others.length>1||!url||!['http:','https:'].includes(url.protocol)||url.username||url.password||
    url.pathname!=='/'||url.search||url.hash)return null
  return {origin:url.origin,watch}
}

function cell(group,key){
  const v=group?.[key]
  if(!v)return '–'
  const {count,p95,p99}=v
  if(!natural(count)||![p95,p99].every(n=>Number.isFinite(n)&&n>=0)||p95>p99)return '?'
  return count+'/'+p95.toFixed(1)+'/'+p99.toFixed(1)
}

export async function dashboard(origin,request=fetch,now=Date.now()){
  const failed=[]
  let invalid=false
  const [directory,live,history]=await Promise.all(endpoints.map(async([path,valid])=>{
    try{
      const response=await request(new URL(path,origin),{
        method:'GET',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(5000)
      })
      if(response.ok){
        const result=await response.json()
        if(valid(result))return result
      }
    }catch{}
    failed.push(path)
  }))
  const lines=['Emberwake   '+time(now).slice(0,19).replace('T',' ')+' UTC']
  const worlds=directory?.worlds||[]
  if(directory){
    const total=key=>worlds.reduce((n,w)=>n+w[key],0)
    lines.push(total('online')+'/'+total('capacity')+' seats in use   '+worlds.filter(w=>w.available).length+'/'+worlds.length+' worlds online')
    for(const w of worlds)lines.push('World '+w.id+'   '+(w.available?'online':'offline')+'   '+w.online+'/'+w.capacity)
  }
  if(failed.length)lines.push('Unavailable   '+failed.sort().join('   '))
  if(live||history){
    const recent=(history?.minutes||[]).filter(m=>!m.partial).sort((a,b)=>b.startMs-a.startMs).slice(0,5)
    lines.push('', 'Samples / p95 ms / p99 ms   – no samples   ? invalid sample')
    if(live)lines.push('Live window '+live.windowSeconds+'s, up to '+live.limit+' samples per metric')
    if(history)lines.push(recent.length?'Last completed active minutes, newest first (UTC)':'No completed active minutes yet')
    const groups=recent.map(m=>m.milliseconds),header=['Metric',...recent.map(m=>time(m.startMs).slice(11,16))]
    if(live){groups.unshift(live.milliseconds);header.splice(1,0,'Live')}
    if(groups.length){
      const rows=[header,...metrics.map(key=>[key,...groups.map(g=>cell(g,key))])]
      invalid=rows.some(row=>row.includes('?'))
      const widths=header.map((_,i)=>Math.max(...rows.map(row=>row[i].length)))
      for(const row of rows)lines.push(row.map((v,i)=>i?v.padStart(widths[i]):v.padEnd(widths[i])).join('  '))
    }
  }
  return {text:lines.join('\n'),ok:!invalid&&!failed.length&&worlds.length>0&&worlds.every(w=>w.available)}
}

async function main(){
  const args=process.argv.slice(2)
  if(args.includes('--help'))return console.log(usage)
  const opts=options(args)
  if(!opts){console.error(usage);process.exitCode=2;return}
  do{
    const result=await dashboard(opts.origin)
    if(opts.watch&&process.stdout.isTTY)console.clear()
    console.log(result.text)
    if(!opts.watch){process.exitCode=result.ok?0:1;return}
    await pause(15000)
  }while(true)
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await main()
