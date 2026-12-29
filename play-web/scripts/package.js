import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const { version, type, engines } = JSON.parse(await readFile(join(root,'package.json'), 'utf8'))
const name = 'Emberwake-v' + version + '.zip'
const release = join(root, 'release')
const stage = await mkdtemp(join(tmpdir(), 'emberwake-'))
const game = join(stage, 'Emberwake')
try {
  await mkdir(release, { recursive: true })
  await mkdir(game)
  for (const path of ['dist','server.js','party.js','frontier.js','mobile.js','world-store.js','asset-cache.js','LICENSE','PLAY.md','SECURITY.md','DEPLOYMENT.md',
    'docs/nature.md','docs/wiki','docs/images/native-trees.png','docs/images/nature.png','docs/images/weather.png']) {
    await cp(join(root,path), join(game,path), { recursive: true })
  }
  await writeFile(join(game,'package.json'), JSON.stringify({
    name: 'emberwake', version, type, engines, private: true, scripts: { start:'node server.js',friends:'node server.js --friends' }
  }, null, 2) + '\n')
  execFileSync('zip', ['-q','-X','-r',name,'Emberwake'], { cwd:stage })
  const archive = await readFile(join(stage,name))
  const checksum = createHash('sha256').update(archive).digest('hex')
  await writeFile(join(release,name), archive)
  await writeFile(join(release,name+'.sha256'), checksum+'  '+name+'\n')
  console.log('Packaged release/' + name)
} finally {
  await rm(stage, { recursive: true, force: true })
}
