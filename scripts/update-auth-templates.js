// Operator-only. Never ship this token in a client bundle or a game image.
import {authTemplates} from './auth-templates.js'

const {SUPABASE_ACCESS_TOKEN, SUPABASE_URL}=process.env
const ref=/^https:\/\/([a-z0-9]+)\.supabase\.co$/.exec(SUPABASE_URL)?.[1]
if(!ref||!SUPABASE_ACCESS_TOKEN)throw Error('Set SUPABASE_URL and a temporary SUPABASE_ACCESS_TOKEN locally.')

const url='https://api.supabase.com/v1/projects/'+ref+'/config/auth'
async function config(data){
  const res=await fetch(url,{
    method:data?'PATCH':'GET',headers:{Authorization:'Bearer '+SUPABASE_ACCESS_TOKEN,'Content-Type':'application/json'},
    body:data?JSON.stringify(data):undefined,redirect:'error',signal:AbortSignal.timeout(15000)
  })
  if(!res.ok)throw Error('Supabase Auth configuration request failed ('+res.status+').')
  return res.json()
}
const settings=await config()
if(settings.site_url!=='https://emberwake.world'||settings.mailer_otp_exp!==600||settings.mailer_otp_length!==8)
  throw Error('Confirm the Emberwake site URL and email OTP length and expiry before updating.')
const desired=authTemplates()
const changes=Object.fromEntries(Object.entries(desired).filter(([key,value])=>settings[key]!==value))
if(Object.keys(changes).length){
  await config(changes)
  const saved=await config()
  if(Object.keys(desired).some(k=>saved[k]!==desired[k]))throw Error('Supabase did not retain every template.')
}
console.log('Verified all '+Object.keys(desired).length/2+' Emberwake email templates.')
