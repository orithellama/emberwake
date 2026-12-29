import {createHash,createCipheriv,createDecipheriv,randomBytes} from 'node:crypto'

// A random 256-bit HttpOnly cookie unlocks just its own row. PostgreSQL never
// receives that key. Bind the encrypted credentials to the user and expiry.
const digest=key=>createHash('sha256').update(key).digest('hex')
const aad=(id,end)=>Buffer.from('emberwake:login:1:'+id+':'+end)
function seal({credentials,key,end}){
  const iv=randomBytes(12)
  const cipher=createCipheriv('aes-256-gcm',Buffer.from(key,'base64url'),iv)
  cipher.setAAD(aad(credentials.id,end))
  const bytes=cipher.update(JSON.stringify(credentials),'utf8')
  return Buffer.concat([iv,bytes,cipher.final(),cipher.getAuthTag()])
}
export function loginStore(pool){
  return {
    async read(key){
      const {rows:[row]}=await pool.query('select user_id, sealed, expires_at from emberwake.browser_sessions where fingerprint=$1 and expires_at>now()',[digest(key)])
      if(!row)return
      const {sealed,user_id:id}=row,end=row.expires_at.getTime()
      try{
        const cipher=createDecipheriv('aes-256-gcm',Buffer.from(key,'base64url'),sealed.subarray(0,12))
        cipher.setAAD(aad(id,end))
        cipher.setAuthTag(sealed.subarray(-16))
        const credentials=JSON.parse(Buffer.concat([cipher.update(sealed.subarray(12,-16)),cipher.final()]))
        if(credentials.id===id)return {credentials,end}
      }catch{return}
    },
    async create(entry){
      await pool.query('insert into emberwake.browser_sessions(fingerprint,user_id,sealed,expires_at) values ($1,$2,$3,$4)',
        [digest(entry.key),entry.credentials.id,seal(entry),new Date(entry.end)])
    },
    async rotate(entry){
      const result=await pool.query('update emberwake.browser_sessions set sealed=$2 where fingerprint=$1 and expires_at>now()',[digest(entry.key),seal(entry)])
      return result.rowCount===1
    },
    async delete(key){
      await pool.query('delete from emberwake.browser_sessions where fingerprint=$1',[digest(key)])
    },
    cleanup(){return pool.query('delete from emberwake.browser_sessions where expires_at<=now()')}
  }
}
