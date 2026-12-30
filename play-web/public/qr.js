export async function qr(url,c=document.createElement('canvas')){
  const {default:qrcode}=await import('./vendor/qrcode.js')
  const code=qrcode(0,'M')
  code.addData(url);code.make()
  const n=code.getModuleCount()
  c.className='qr'
  c.width=c.height=(n+8)*5
  if(!c.hasAttribute('aria-label'))c.setAttribute('aria-label','Scan on your phone to open Emberwake')
  const g=c.getContext('2d')
  g.fillStyle='white';g.fillRect(0,0,c.width,c.height)
  g.fillStyle='#160f26'
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(code.isDark(i,j))g.fillRect(20+j*5,20+i*5,5,5)
  return c
}
