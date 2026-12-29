// Read-only diagnostics. Never print a URI, credential, or raw provider error.
import {readFile} from 'node:fs/promises'
import {supabaseAuth} from './auth.js'
import {postgresStore} from './postgres.js'

const env=process.env
const fail=message=>{console.error(message);process.exitCode=1}
try{
  const auth=supabaseAuth({url:env.SUPABASE_URL,key:env.SUPABASE_PUBLISHABLE_KEY})
  const settings=await auth.checkSettings()
  console.log('Supabase Auth reachable. Email sign-in',settings.email?'enabled':'disabled')
  if(!settings.email||!settings.signup)fail('Check email sign-in and new user registration in Supabase Auth.')
}catch{
  fail('Could not read Supabase Auth settings. Check SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and connectivity.')
}

let store
try{
  const ca=env.EMBER_DB_CA?await readFile(env.EMBER_DB_CA):undefined
  store=postgresStore({connectionString:env.EMBER_DATABASE_URL,ssl:{rejectUnauthorized:true,ca}})
  const {game_role,grants}=await store.checkAccess()
  if(!game_role)fail('Set EMBER_DATABASE_URL to use the dedicated emberwake_server role.')
  if(!grants)fail('Game database grants are incomplete. Check the installation SQL.')
  if(game_role&&grants)console.log('Verified the emberwake_server login and game permissions.')
  const worlds=await store.worlds()
  for(const id of (env.EMBER_WORLDS??'1').split(',').map(Number)){
    const world=worlds.find(w=>w.id===id)
    if(!world){fail('Missing or disabled world '+id);continue}
    await store.highscores('xp',id,1)
    console.log('World',id,'· seed',world.seed,'· seats',world.capacity,'·',world.available?'online':'offline (start the game server to host it)')
  }
}catch(error){
  const hint={
    ENOENT:'Cannot find the certificate at EMBER_DB_CA.',
    ENOTFOUND:'Cannot resolve the database host. On IPv4 use the Supabase session pooler on port 5432.',
    ENETUNREACH:'No route to the database. On IPv4 use the Supabase session pooler on port 5432.',
    '28P01':'Check the game role password in EMBER_DATABASE_URL.',
    '42501':'Check the game role and migration grants.',
    '42P01':'Check the installation SQL in Supabase.',
    SELF_SIGNED_CERT_IN_CHAIN:'Check EMBER_DB_CA against the Supabase database CA.'
  }[error.code]
  fail(hint||'Could not verify the database. Check EMBER_DATABASE_URL, TLS and the installation SQL.')
}finally{
  await store?.close()
}
