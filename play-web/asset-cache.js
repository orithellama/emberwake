// Key compressed text by physical file and the same stat fields as its ETag.
// Concurrent requests share the pending compression. A stale completion
// cannot overwrite or evict a newer revision.
export function gzipCache({maxEntries=256,maxBytes=8*1024*1024}={}){
  const entries=new Map()
  let total=0
  function drop(key){
    total-=entries.get(key).bytes
    entries.delete(key)
  }
  return function get(file,{size,mtimeMs},build){
    const old=entries.get(file)
    if(old&&old.size===size&&old.mtimeMs===mtimeMs){
      entries.delete(file)
      entries.set(file,old)
      return old.result
    }
    if(old)drop(file)
    const entry={size,mtimeMs,bytes:0}
    entries.set(file,entry)
    if(entries.size>maxEntries)drop(entries.keys().next().value)
    entry.result=Promise.resolve().then(build).then(buffer=>{
      if(entries.get(file)===entry){
        if(buffer.length>maxBytes)drop(file)
        else{
          entry.bytes=buffer.length
          total+=entry.bytes
          while(total>maxBytes)drop(entries.keys().next().value)
        }
      }
      return buffer
    },err=>{
      if(entries.get(file)===entry)drop(file)
      throw err
    })
    return entry.result
  }
}
