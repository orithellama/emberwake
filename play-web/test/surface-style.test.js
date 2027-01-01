import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {skillThreshold} from '../public/progression.js'
import {woodLevel} from '../public/harvest-levels.js'
import {harvestStack} from '../public/harvests.js'
import {surveys} from '../public/starfields.js'
import {spriteSize} from '../public/art/footprints.js'
import {biomeSprite} from '../public/art/biome-sprites.js'
import {pathStyle} from '../public/art/planet-paths.js'
import {surfaceStyle,treeColors} from '../public/art/surface-style.js'
import {harvestFX} from '../public/art/harvest-motion.js'
import {movingTree,fallingTree} from '../public/art/lighting.js'
import {companionTrees,timberVariant} from '../public/timber.js'

const worlds=[0,1,2,3].map(r=>({r})).concat(surveys.map(({palette:r},frontier)=>({r,frontier})))

function canvases(t){
  const before=globalThis.document
  t.after(()=>{if(before)globalThis.document=before;else delete globalThis.document})
  globalThis.document={createElement(){
    const canvas={pixels:[],layers:[]}
    canvas.getContext=()=>({
      fillRect(x,y,w,h){canvas.pixels.push([x,y,w,h,this.fillStyle])},
      drawImage(...args){canvas.layers.push(args)}
    })
    return canvas
  }}
}

test('each realm and permanent survey slot has its own cached architecture, trees and paving',t=>{
  canvases(t)
  const inn={width:89,height:94},tree={width:60,height:68}
  const roofs=new Set(),leaves=new Set(),roads=new Set()
  for(const [id,z] of worlds.entries()){
    assert.equal(surfaceStyle(z).id,id)
    const frame=biomeSprite(inn,{kind:'inn'},z,0)
    assert.equal(frame,biomeSprite(inn,{kind:'inn'},z,0))
    assert.deepEqual([frame.width,frame.height],[89,94])
    const canopy=biomeSprite(tree,{kind:'tree',v:0},z)
    assert.deepEqual([canopy.width,canopy.height],[60,68])
    leaves.add(JSON.stringify(canopy.pixels))
    const skyline=frame.layers?.at(-1)[0].pixels
    roofs.add(JSON.stringify(skyline))
    if(id>=2){
      const next=biomeSprite(inn,{kind:'inn'},z,1)
      assert.notDeepEqual(next.layers.at(-1)[0].pixels,skyline)
    }
    const paths=pathStyle(z)
    assert.equal(paths,pathStyle(z))
    if(paths){
      assert.ok(paths.trail.every(pixel=>pixel>>>24===255))
      assert.ok(new Set(paths.tile).size>=3)
    }
    roads.add(paths?.tile.join())
    assert.equal(inn,biomeSprite(inn,{kind:'inn'},{...z,inside:'room-inn'}))
  }
  assert.equal(roofs.size,worlds.length)
  assert.equal(leaves.size,worlds.length)
  assert.equal(roads.size,worlds.length)
})

test('companion trees have distinct crowns, aligned roots and matching cut wood on every world',t=>{
  canvases(t)
  const sources={tree:{width:60,height:68},stump:{width:22,height:16},log:{width:26,height:16}}
  for(const [id,z] of worlds.entries()){
    if(!companionTrees[id])continue
    const contours=new Set()
    for(const v of [0,2,3]){
      const tree={kind:'tree',v}
      const frame=biomeSprite(sources.tree,tree,z)
      contours.add(frame.pixels.map(([x,y])=>x+60*y).join())
      const variant=timberVariant(id,'',v)
      if(!variant)continue
      const [name,accent]=companionTrees[id][variant-1]
      const [width,height]=spriteSize('tree',v)
      const src={width,height},standing=biomeSprite(src,tree,z)
      const snapshot={...tree,...z}
      assert.equal(standing,biomeSprite(src,snapshot,snapshot),name)
      assert.ok(standing.pixels.some(([x,y])=>x===(width>>1)&&y===height-10),name)
      assert.ok(standing.pixels.every(([x,y])=>x>0&&x<width-1&&y>0),name)
      assert.equal(treeColors(tree,z).trim,accent,name)
      for(const kind of ['tree','stump','log']){
        const sprite=biomeSprite(sources[kind],{kind,v},z)
        assert.ok(sprite.pixels.some(p=>p[4]===accent),name+' '+kind)
      }
      const chips=document.createElement('canvas')
      const ctx={...chips.getContext('2d'),save(){},restore(){}}
      harvestFX(ctx,0,0,{tree:snapshot,breaking:true},.24,3)
      assert.ok(chips.pixels.some(p=>p[4]===accent),name)
    }
    assert.equal(contours.size,3,'tree silhouettes on world '+id)
  }
})

test('Highmere fir and cloud fir cut wood stay distinct in the same sprite cache',t=>{
  canvases(t)
  const src={width:22,height:16},z={r:2,biome:'highlands'}
  const stump={kind:'stump',v:2},alpine={...stump,habitat:'tundra'}
  const low=biomeSprite(src,stump,z),high=biomeSprite(src,alpine,z)
  assert.notDeepEqual(low.pixels,high.pixels)
  assert.equal(high,biomeSprite(src,stump,{...z,biome:'tundra'}))
  assert.equal(low,biomeSprite(src,stump,z))
})

test('Neon Meridian storefronts have animated signs, visible doorways and opaque circuit paving',t=>{
  canvases(t)
  const z={r:3,frontier:15}
  const {ink,trim,glow}=surfaceStyle(z)
  const signs=new Set()
  for(const [kind,width,height] of [
    ['inn',89,94],['market',61,53],['bank',65,64],['house',65,72],
    ['tower',64,98],['palace',145,128]
  ]){
    const src={width,height}
    const sprite=phase=>biomeSprite(src,{kind},z,phase)
    const first=sprite(0),pixels=first.layers[0][0].pixels
    assert.equal(first,sprite(4))
    assert.notDeepEqual(pixels,sprite(1).layers[0][0].pixels)
    assert.ok(pixels.every(([, , , ,color])=>/^#[\da-f]{6}$/i.test(color)),kind)
    const colors=new Set(pixels.map(p=>p[4]))
    for(const color of [ink,trim,glow])assert.ok(colors.has(color),kind)
    const center=width>>1
    assert.ok(pixels.some(([x,y,,,c])=>x===center&&y===height-3&&c!==ink))
    const sign=pixels.filter(([x,y])=>Math.abs(x-center)<4&&Math.abs(y-height+27)<4)
    if(kind!=='palace')signs.add(sign.map(p=>p[4]).join())
  }
  assert.equal(signs.size,5)
  assert.ok(pathStyle(z).tile.every(p=>p>>>24===255))
})

test('a felled tree retains its exact canopy and pivots at the cut with the roots left behind',t=>{
  canvases(t)
  for(const z of worlds){
    const game=new Game(Object.assign(newGame(413),z))
    const tree=game.zone.objects.find(o=>o.kind==='tree')
    game.s.skill.wood=skillThreshold(woodLevel(harvestStack(game.s,tree)))
    const [width,height]=spriteSize('tree',tree.v),src={width,height}
    const standing=biomeSprite(src,tree,game.zone)
    game.s.x=tree.x-20
    game.gather(tree)
    const cut=movingTree(standing,tree,game.time+.05,'clear',3,game.zone)
    assert.equal(cut.layers[0][0],standing)
    assert.ok(cut.pixels.length>=4)
    for(let i=1;i<tree.hardness;i++){
      game.cd=0
      game.gather(tree)
    }
    assert.equal(tree.kind,'stump')
    const fall=game.fx.find(f=>f.fall)
    assert.equal(fall.tree.habitat,tree.habitat||game.zone.biome)
    assert.equal(fall.tree.frontier,z.frontier)
    const falling=biomeSprite(src,fall.tree,fall.tree)
    assert.equal(falling,standing)
    let angle
    const canvas=document.createElement('canvas')
    const g={...canvas.getContext('2d'),save(){},restore(){},translate(){},rotate(n){angle=n}}
    fallingTree(g,60,72,falling,fall,.4,3)
    assert.ok(angle>0&&angle<Math.PI/2)
    assert.equal(canvas.layers[0][0],standing)
    assert.equal(canvas.layers[0][4],height-10)
    assert.ok(canvas.pixels.length>0)
  }
})
