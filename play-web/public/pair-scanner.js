// Match the exact text we issue. Never navigate to, normalize or log QR contents.
export function pairTicket(value){
  const prefix=location.origin+'/worlds#pair='
  if(typeof value!=='string'||!value.startsWith(prefix))return null
  const token=value.slice(prefix.length)
  return /^[A-Za-z0-9_-]{43}$/.test(token)?token:null
}

async function reader(){
  let detector
  try{
    if(globalThis.BarcodeDetector&&(await BarcodeDetector.getSupportedFormats()).includes('qr_code'))
      detector=new BarcodeDetector({formats:['qr_code']})
  }catch{} // Some browsers expose the API without a working QR backend.
  let jsQR,canvas,context
  return async video=>{
    if(detector){
      try{
        for(const code of await detector.detect(video)){
          const token=pairTicket(code.rawValue)
          if(token)return token
        }
        return null
      }catch{detector=null}
    }
    if(!jsQR){
      jsQR=(await import('./vendor/jsqr.js')).default
      canvas=globalThis.OffscreenCanvas?new OffscreenCanvas(1,1):document.createElement('canvas')
      context=canvas.getContext('2d',{willReadFrequently:true})
    }
    // Bound the CPU and memory cost even when a phone provides a 4K feed.
    const w=video.videoWidth,h=video.videoHeight,scale=Math.min(1,800/Math.max(w,h))
    const width=Math.round(w*scale),height=Math.round(h*scale)
    if(canvas.width!==width)canvas.width=width
    if(canvas.height!==height)canvas.height=height
    context.drawImage(video,0,0,width,height)
    const frame=context.getImageData(0,0,width,height)
    return pairTicket(jsQR(frame.data,width,height)?.data)
  }
}

function stop(stream){
  for(const track of stream.getTracks())track.stop()
}

export async function scanPair(video,signal){
  return new Promise((resolve,reject)=>{
    const events=new AbortController(),options={signal:events.signal}
    let stream,timer
    function finish(error,token){
      if(events.signal.aborted)return
      events.abort()
      clearTimeout(timer)
      if(stream){
        stop(stream)
        if(video.srcObject===stream){
          video.pause()
          video.srcObject=null
        }
      }
      if(error)reject(error)
      else resolve(token)
    }
    const cancel=()=>finish(new DOMException('Scan cancelled.','AbortError'))
    const failed=()=>finish(new Error('Camera unavailable. Check camera access and try again.'))
    const dismissed=()=>document.hidden||video.hidden||!video.isConnected
    if(signal?.aborted||dismissed())return cancel()
    if(!globalThis.navigator?.mediaDevices?.getUserMedia)return failed()
    signal?.addEventListener('abort',cancel,options)
    window.addEventListener('pagehide',cancel,options)
    document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()},options)
    video.addEventListener('error',failed,options)
    async function start(){
      const input=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
      // The permission prompt may resolve after the user closed the scanner.
      if(events.signal.aborted)return stop(input)
      stream=input
      if(dismissed())return cancel()
      for(const track of stream.getTracks())track.addEventListener('ended',failed,options)
      video.muted=true
      video.playsInline=true
      video.srcObject=stream
      await video.play()
      if(events.signal.aborted)return
      const read=await reader()
      async function scan(){
        if(events.signal.aborted)return
        if(dismissed())return cancel()
        try{
          if(video.readyState>=2&&video.videoWidth&&video.videoHeight){
            const token=await read(video)
            if(events.signal.aborted)return
            if(dismissed())return cancel()
            if(token)return finish(null,token)
          }
          timer=setTimeout(scan,150)
        }catch{finish(new Error('Could not read the camera image. Please try again.'))}
      }
      scan()
    }
    start().catch(failed)
  })
}
