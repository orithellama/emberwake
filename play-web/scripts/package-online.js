// Linux VM release. Archive an explicit allowlist, never the working tree,
// browser saves or .env. The backend also imports shared source in public/.
import {execFileSync} from 'node:child_process'
import {mkdir,readdir} from 'node:fs/promises'
import {join,relative} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))
const archive='release/Emberwake-World1.tar.gz'
const files=[
  'LICENSE','release/engine.mjs','package.json','package-lock.json','server.js','party.js','mobile.js',
  'asset-cache.js','frontier.js','world-store.js','online/README.md','online/protocol.md',
  'online/deploy/example.env','online/deploy/emberwake.service','online/deploy/nginx.conf',
  'online/deploy/supabase-ca.crt','supabase/migrations/002_emberwake_online.sql',
  'supabase/migrations/003_private_servers.sql','supabase/migrations/004_sessions_and_safety.sql',
  'test/online-server.js'
]
for(const dir of ['dist','online','public']){
  for(const entry of await readdir(join(root,dir),{recursive:true,withFileTypes:true})){
    if(!entry.isFile())continue
    const file=relative(root,join(entry.parentPath,entry.name))
    if(file.split('/').some(part=>part.startsWith('.')))continue
    if(dir==='dist'||(file.endsWith('.js')&&!file.startsWith('public/vendor/')))files.push(file)
  }
}
await mkdir(join(root,'release'),{recursive:true})
execFileSync('tar',['-czf',archive,...files],{cwd:root,env:{...process.env,COPYFILE_DISABLE:'1'}})
console.log('VM release built in '+archive)
