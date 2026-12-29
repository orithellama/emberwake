import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {footprint,onStreet} from '../public/art/footprints.js'
import {landscape} from '../public/art/continents.js'
import {region,generate} from '../public/world.js'

test('logs, rocks, chests and forage are kept off trails and the full width of paved streets',()=>{
  let checked=0
  for(const seed of [413,106,668,7,1214,19]){
    const game=new Game(newGame(seed))
    const {city,village,cave,dungeon}=game.goals
    for(const [i,j] of [[0,0],[0,-1],city,village,cave,dungeon,[-2,1],[4,0],
                         [village[0]-1,village[1]],[village[0]+1,village[1]],[8,7],[-13,-11]]){
      const z=game.at(i,j)
      for(const o of z.objects){
        if(o.gone)continue
        const box=footprint(o)
        if(!box)continue
        const message=seed+' '+o.id+' '+o.kind
        assert.equal(onStreet(z,o.x,o.y,box),false,message)
        for(let dx=-box[0];dx<=box[0];dx+=5){
          for(let dy=-box[1];dy<=0;dy+=5){
            const surface=landscape(z,o.x+dx,o.y+dy)
            assert.ok(surface!=='dirt'&&surface!=='wood',message)
          }
        }
        checked++
      }
    }
  }
  assert.ok(checked>700)
})

test('relocation keeps resource identities, and collected items remain collected',()=>{
  const game=new Game(newGame(413)),z=region(413,0,1,2)
  const before=generate(413,0,z.i,z.j,'',true,landscape.placement)
  const after=game.at(z.i,z.j)
  const log=after.objects.find(o=>!o.gone&&o.kind==='log'&&
    before.objects.some(p=>p.id===o.id&&p.kind===o.kind&&landscape(after,p.x,p.y)==='dirt'&&(p.x!==o.x||p.y!==o.y)))
  assert.ok(log)
  assert.ok(!['dirt','wood','water'].includes(landscape(after,log.x,log.y)))
  game.mark(log)
  const loaded=new Game(structuredClone(game.s)).at(z.i,z.j)
  assert.ok(loaded.objects.find(o=>o.id===log.id).gone)
})

test('a fast dodge cannot skip a narrow post or the first obstacle in the next region',()=>{
  const g=new Game(newGame(413))
  g.zone.objects=[{kind:'lantern',x:10,y:1}]
  Object.assign(g.s,{x:0,y:0})
  g.face=[1,0]
  g.dodge()
  g.tick(.08)
  assert.ok(g.s.x<10)
  Object.assign(g.s,{x:10,y:0})
  g.move(16,0,true)
  assert.equal(g.s.x,16,'Allow escape from an occupied point')
  g.s.x=277
  const next=g.at(1,0)
  next.objects=[{kind:'lantern',x:-274,y:1}]
  g.move(295,0,true)
  assert.equal(g.s.i,0)
  assert.equal(g.s.x,277)
  next.objects=[]
  g.move(295,0,true)
  assert.equal(g.s.i,1)
})
