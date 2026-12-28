// A single host owns this directory. Keep each snapshot as one private JSON
// file so a trade, guild edit or leaderboard change cannot be half-restored.
import {mkdirSync,readFileSync,writeFileSync,renameSync,unlinkSync,statSync} from 'node:fs'
import {join} from 'node:path'

function read(file){
  try{return readFileSync(file,'utf8')}
  catch(err){if(err.code!=='ENOENT')throw err}
}
// A stat check lets a busy host detect a replaced file without re-reading
// the complete roster or world twice on every mutation.
function stamp(file){
  const st=statSync(file,{bigint:true,throwIfNoEntry:false})
  if(st)return [st.ino,st.size,st.mtimeNs,st.ctimeNs].join('/')
}
let serial=0
function replace(file,bytes){
  const tmp=file+'.tmp-'+process.pid+'-'+(++serial)
  try{
    writeFileSync(tmp,bytes,{flag:'wx',mode:0o600,flush:true})
    renameSync(tmp,file)
    return stamp(file)
  }catch(err){
    if(err.code!=='EEXIST')try{unlinkSync(tmp)}catch{}
    throw err
  }
}

export function worldStore(dir,seed,name,valid,version){
  if(!dir)return {save(){}}
  mkdirSync(dir,{mode:0o700,recursive:true})
  const file=join(dir,name+'-'+seed+'.json'),backup=file+'.bak'
  function decode(raw,path=file){
    if(raw===undefined)return
    let value
    try{value=JSON.parse(raw)}catch{return}
    // Do not roll a future save back to a supported older snapshot.
    if(value&&Object.hasOwn(value,'version')&&value.version!==version){
      throw Error('Unsupported '+name+' save version in '+path+'. Use the matching host version.')
    }
    if(valid(value))return value
  }
  let last=read(file),prior=read(backup)
  let value=decode(last)
  const fallback=decode(prior,backup)
  if(value===undefined&&(last!==undefined||prior!==undefined)){
    if(fallback===undefined)throw Error('Invalid '+name+' save and no usable backup at '+backup+'. Files left unchanged.')
    if(last!==undefined)replace(file+'.corrupt',readFileSync(file))
    replace(file,prior)
    console.warn('Restored '+file+' from '+backup)
    value=fallback
    last=prior
  }
  let currentStamp=stamp(file),backupStamp=stamp(backup)
  function save(data){
    const raw=JSON.stringify(data)
    if(raw===last)return
    if(decode(raw)===undefined)throw Error('Refusing to write an invalid '+name+' save.')
    // Refuse to replace a newer file installed by another process.
    if(stamp(file)!==currentStamp||stamp(backup)!==backupStamp)throw Error('Save changed outside the running host: '+file)
    // Even the first save has a recovery copy. Subsequent saves preserve
    // the preceding distinct snapshot, including after a recovery.
    const copy=last??raw
    if(copy!==prior){
      backupStamp=replace(backup,copy)
      prior=copy
    }
    currentStamp=replace(file,raw)
    last=raw
  }
  return {value,save}
}
