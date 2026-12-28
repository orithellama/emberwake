import {engineStep} from '../public/kingdoms.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {gravity} from '../public/orbit.js'
import {paving} from '../public/districts.js'
import {occupiedBase} from '../public/obstacles.js'
import {pointTo,follow,hasPath} from '../public/path.js'
import {royal} from '../public/art/royal.js'
function interact(g,obj){
  assert.ok(obj)
  g.move(obj.x,obj.y+(obj.exit?-12:14))
  assert.equal(g.nearby?.id,obj.id)
  g.use()
}
const station=(g,name)=>interact(g,g.zone.objects.find(o=>o.station===name))
test('palace and spire variants keep their entrance, size and four-frame animation loop',t=>{
  const old=globalThis.document
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document})
  globalThis.document={createElement(){
    const canvas={}
    canvas.getContext=()=>({
      createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),
      putImageData(image){canvas.pixels=new Uint32Array(image.data.buffer)}
    })
    return canvas
  }}
  for(const [kind,w,h] of [['palace',145,128],['spire',81,116]]){
    const variants=new Set()
    for(let n=0;n<4;n++){
      const draw=f=>royal(kind,kind==='palace'?n:0,n,f)
      const first=draw(0)
      assert.deepEqual(draw(4).pixels,first.pixels)
      variants.add(Buffer.from(first.pixels.buffer).toString('base64'))
      for(let f=1;f<4;f++){
        const image=draw(f)
        assert.deepEqual([image.width,image.height],[w,h])
        assert.ok(image.pixels[(h-5)*w+(w>>1)])
        const changed=first.pixels.reduce((n,p,i)=>n+(p!==image.pixels[i]),0)
        assert.ok(changed>0&&changed<w*h*.05)
      }
    }
    assert.equal(variants.size,4)
  }
})

test('the archive has its own paved entrance and remains reachable after loading older capitals',()=>{
  for(let r=0;r<4;r++){
    const g=new Game(newGame(413))
    g.s.r=r
    const [i,j]=g.goals.city
    g.jump(i,j,0,-74)
    const archive=g.zone.objects.find(o=>o.role==='archive')
    const palace=g.zone.objects.find(o=>o.kind==='palace')
    assert.ok(archive.x+30<palace.x-72)
    assert.ok(paving(g.zone,archive.x,archive.y+21))
    g.s.crown.stage=2
    g.s.outposts=[{type:'chest',r,i,j,x:archive.x,y:archive.y-4,stash:{ore:7}}]
    let page
    const h=new Game(structuredClone(g.s),(type,data)=>{if(type==='dialog')page=data})
    const chest=h.zone.objects.find(o=>o.camp?.type==='chest')
    assert.equal(chest.camp.stash.ore,7)
    assert.ok(Math.hypot(chest.x-archive.x,chest.y-archive.y)>35)
    assert.equal(occupiedBase(h.zone,archive.x,archive.y+21,3),false)
    const target=h.zone.objects.find(o=>o.id===archive.id)
    assert.ok(pointTo(h,target,target))
    for(let n=0;n<240&&hasPath(h);n++){
      const [x,y]=follow(h,1/30)
      h.move(h.s.x+2*x,h.s.y,true)
      h.move(h.s.x,h.s.y+2*y,true)
      h.time+=1/30
    }
    assert.equal(page?.title,'The royal archive')
    assert.equal(h.s.crown.stage,2)
  }
})
test('all four capitals lead to the moon, its still pays once a day and the shuttle returns',()=>{
  for(let r=0;r<4;r++){
    const g=new Game(newGame(413))
    g.jump(0,0,0,-42,'',r)
    assert.equal(g.gravity,gravity[r])
    const [i,j]=g.goals.city
    g.jump(i,j)
    interact(g,g.zone.objects.find(o=>o.kind==='king'))
    station(g,'moon')
    assert.equal(g.s.inside,'')
    g.s.journey.step=engineStep
    g.s.progress[0].boss=true
    g.s.gear.warp=1
    station(g,'moon')
    assert.ok(g.zone.moon)
    assert.equal(g.gravity,.22)
    assert.equal(g.ground,'moonstone')
    station(g,'extract')
    station(g,'extract')
    assert.equal(g.s.money.darkMatter,1)
    g.s.minutes+=1440
    station(g,'extract')
    assert.equal(g.s.money.darkMatter,2)
    station(g,'return')
    assert.equal(g.zone.type,'city')
    assert.equal(g.s.inside,'')
  }
})
test('lower gravity increases unassisted speed and dodge time',()=>{
  const speeds=[],times=[]
  for(const r of [1,0,3,2,4]){
    const g=new Game(newGame(33))
    g.jump(0,0,0,-42,r===4?'moon':'',r%4)
    g.tick(.01,1,0)
    speeds.push(g.s.x)
    g.dodge();times.push(g.dash)
  }
  for(const list of [speeds,times])assert.deepEqual(list,[...list].sort((a,b)=>a-b))
})
test('board, use stations, return to a remote berth, and respawn in crew quarters',()=>{
  const panels=[]
  const g=new Game(newGame(32),(event,n)=>{if(event==='panel')panels.push(n)})
  g.board()
  assert.equal(g.s.inside,'')
  g.s.upgrades.core=1
  g.board()
  assert.equal(g.s.inside,'')
  assert.equal(panels.pop(),'departure')
  panels.length=0
  g.s.gear.warp=1
  g.s.journey.step=engineStep
  g.s.progress[0].boss=true
  g.move(90,-45)
  const {x,y}=g.s
  g.board()
  for(const k of ['helm','inventory','money','upgrades','bunk'])station(g,k)
  assert.deepEqual(panels,['ship','inventory','money','upgrades'])
  assert.equal(g.s.respawn.inside,'cabin')
  assert.equal(g.gravity,1)
  station(g,'exit')
  assert.equal(g.s.x,x)
  assert.equal(g.s.y,y)
  g.s.hp=0;g.fallen=.1;g.tick(.15)
  assert.ok(g.zone.cabin)
  assert.equal(g.s.hp,g.max)
})
test('scanner bonuses match loot and equipment affects real movement and health',()=>{
  const g=new Game(newGame(22))
  Object.assign(g.s.upgrades,{scanner:3,medbay:3,engine:2})
  assert.equal(g.max,95)
  g.jump(0,0,0,0,'cabin')
  g.face=[1,0];g.blink()
  assert.equal(g.s.x,96)
  g.jump(0,0,0,0,'moon')
  interact(g,g.zone.objects.find(o=>o.kind==='chest'))
  assert.equal(g.s.bag.coin,24+7+9)
  assert.equal(g.s.bag.crystal,2+1+3)
  assert.equal(g.s.money.bloom,1)
})
