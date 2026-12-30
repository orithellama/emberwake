import {makeWorker} from './offline.js'
import './vendor.js'
import { readFile, writeFile, copyFile, mkdir, readdir, rename, mkdtemp, rm, chmod } from 'node:fs/promises'
import { extname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = join(root, 'dist')
const stage = await mkdtemp(join(root, '.emberwake-build-'))
const extras = {
  'three.module.js': 'node_modules/three/build/three.module.js',
  'three.core.js': 'node_modules/three/build/three.core.js',
  'jersey.woff2': 'node_modules/@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2',
  'licenses/jsqr.txt': 'node_modules/jsqr/LICENSE',
  'licenses/three.txt': 'node_modules/three/LICENSE',
  'licenses/noble-post-quantum.txt': 'node_modules/@noble/post-quantum/LICENSE',
  'licenses/noble-hashes.txt': 'node_modules/@noble/hashes/LICENSE',
  'licenses/jersey-10.txt': 'node_modules/@fontsource/jersey-10/LICENSE',
  'licenses/emberwake.txt': 'LICENSE'
}

async function copy(src, dest) {
  const name = join(stage, dest)
  await mkdir(join(name, '..'), { recursive: true })
  await copyFile(src, name)
}

try {
  const source = join(root, 'public')
  for (const file of await readdir(source, { recursive: true, withFileTypes: true })) {
    const path = join(file.parentPath, file.name)
    const name = relative(source, path)
    if (!file.isFile() || name.split(/[/\\]/).some(part => part.startsWith('.'))) continue
    // Hosted links and old bookmarks go to the standalone wiki. Local games
    // keep the entire illustrated field guide available offline.
    if(process.argv.includes('--online')&&name.startsWith('wiki-scenes/'))continue
    if (!['.html','.css','.js','.svg','.png','.wav','.webp','.webmanifest'].includes(extname(file.name))) {
      throw new Error('Review unexpected public asset before packaging ' + name)
    }
    await copy(path, name)
  }
  for (const [dest, src] of Object.entries(extras)) await copy(join(root, src), dest)
  const mit=await readFile(join(root,'LICENSE'),'utf8')
  await writeFile(join(stage,'licenses/qrcode-generator.txt'),mit.replace(/^Copyright.*$/m,'Copyright (c) 2009 Kazuhiko Arase'))
  if(process.argv.includes('--online')){
    const {bundleOnline}=await import('./bundle-online.js')
    const {buildAuthority}=await import('./build-authority.js')
    await Promise.all([bundleOnline(stage),buildAuthority()])
    // The systemd service runs as a different user from the deployer.
    // mkdtemp makes the directory private even when every asset is readable.
    await chmod(stage,0o755)
  }else await writeFile(join(stage,'sw.js'),await makeWorker(stage))
  await rm(output, { recursive: true, force: true })
  await rename(stage, output)
  console.log('Built local static files in dist/')
} finally {
  await rm(stage, { recursive: true, force: true })
}
