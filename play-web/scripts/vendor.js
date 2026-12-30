// Copy only the ML-DSA module graph. Make bare package specifiers relative
// so browsers and the extracted ZIP can use the same pinned implementation.
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { build } from 'esbuild'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))
const output=join(root,'public/vendor')
for(const [pkg,files] of Object.entries({
  'post-quantum':['ml-dsa.js','_hashes.js','utils.js'],
  hashes:['_md.js','_u64.js','sha3.js','utils.js']
})){
  await mkdir(join(output,pkg),{recursive:true})
  for(const name of files){
    const src=await readFile(join(root,'node_modules/@noble',pkg,name),'utf8')
    await writeFile(join(output,pkg,name),src.replaceAll("from '@noble/hashes/", "from '../hashes/"))
  }
}
await writeFile(join(output,'qrcode.js'),await readFile(join(root,'node_modules/qrcode-generator/dist/qrcode.mjs')))
// Load this fallback only when a browser lacks native QR detection.
await build({entryPoints:[join(root,'node_modules/jsqr/dist/jsQR.js')],bundle:true,
  format:'esm',minify:true,outfile:join(output,'jsqr.js')})
