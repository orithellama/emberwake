import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,Game} from '../public/game.js'
import {atlasCommand,applyAtlasCommand} from '../public/atlas-input.js'
import {planetView,sampleRows,previewColor} from '../public/map-terrain.js'
import {planetBounds} from '../public/planet-bounds.js'
import {W,H,region} from '../public/world.js'

test('whole-planet zoom fits its square in either layout and bounds panning at both ends',()=>{
  for(const [width,height] of [[760,500],[552,180],[380,470]]){
    for(const b of [planetBounds(413,0),planetBounds(413,2),planetBounds(413,0,13)]){
      const view=planetView(b,width,height,0,1e6,-1e6)
      assert.deepEqual([view.i,view.j,view.whole],[0,0,true])
      assert.ok(Math.abs(view.zoom*b.size/W-(Math.min(width,height)-12))<1e-8)
      for(const dir of [-1,1]){
        const v=planetView(b,width,height,1e6,dir*1e6,dir*1e6)
        assert.equal(v.zoom,420)
        assert.ok(Math.abs(v.i)<b.maxI&&Math.abs(v.j)<b.maxJ)
        assert.ok(Math.abs((b.maxI-dir*v.i)*v.zoom-width/2+8)<1e-8)
        assert.ok(Math.abs((b.maxJ-dir*v.j)*v.zoom*H/W-height/2+8)<1e-8)
      }
    }
  }
})

test('the atlas cannot pin or revisit Gullwake or submit a position beyond the rim',()=>{
  const game=new Game(newGame(413)),{s}=game
  const {gullwake:g,maxI,maxJ,islands}=planetBounds(s.seed,s.r)
  const point=(i,j)=>({r:s.r,i,j})
  const port=islands.find(p=>p.people)
  assert.ok(applyAtlasCommand(game,atlasCommand('pin',point(port.i,port.j))))
  assert.equal(s.pin.title,port.name)
  const saved=structuredClone(s)
  const forbidden=[point(maxI+1,0),point(0,-maxJ-1),point(maxI,0)]
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)forbidden.push(point(g.i+i,g.j+j))
  for(const p of forbidden){
    for(const action of ['pin','respawn','travel','save'])
      assert.equal(applyAtlasCommand(game,atlasCommand(action,p)),false)
  }
  // A legal region index alone does not validate a point in its outer half.
  assert.equal(applyAtlasCommand(game,atlasCommand('save',{...point(-maxI,0),x:-1,y:0},'Rim')),false)
  assert.deepEqual(s,saved)
})

test('islands, surf and ocean use the same coordinates on the survey and local maps',async t=>{
  const seed=413,r=0,{gullwake:g}=planetBounds(seed,r)
  const z=region(seed,r,g.i,g.j)
  const color=x=>previewColor(z,x/W,0)
  // The tutorial coast crosses the horizontal midline 288 px east of the beacon.
  const sand=color(263),sea=color(308),deep=color(460)
  assert.ok(sand[0]>sand[2]&&sea[2]>sea[0]&&deep[2]<sea[2])
  const prior=globalThis.self
  t.after(()=>{if(prior===undefined)delete globalThis.self;else globalThis.self=prior})
  let pixels
  globalThis.self={postMessage(data){pixels=data}}
  await import('../public/map-worker.js')
  for(const frontier of [undefined,0,13]){
    const n=24,m=19,span=8
    const {islands}=planetBounds(seed,r,frontier)
    const points=islands.map(p=>[p.i-4,p.j-4])
    self.onmessage({data:{worldSeed:seed,r,frontier,n,m,span,points}})
    const size=n*m*4
    assert.equal(pixels.length,points.length*size)
    for(const [k,[i,j]] of points.entries()){
      const tile=new Uint8ClampedArray(size),zone=region(seed,r,i,j,frontier)
      for(let y=0;y<m;y++)sampleRows(zone,n,m,tile,y,y+1,span)
      assert.deepEqual(pixels.subarray(k*size,(k+1)*size),tile)
    }
  }
})
