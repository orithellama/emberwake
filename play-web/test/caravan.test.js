import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {W,H} from '../public/world.js'
import {tickWorld,caravan} from '../public/realms.js'
import {shipment,liveShipment} from '../public/caravan.js'
import {onRoute,terrainBlock,bridgeHeight,landscape} from '../public/art/continents.js'
import {occupiedBase} from '../public/obstacles.js'
import {pointTo,follow,hasPath} from '../public/path.js'

const coaches=g=>[...g.zones.values()].flatMap(z=>z.objects.filter(o=>o.caravan&&!o.gone))
function scene(minutes=450){
  const g=new Game({...newGame(413),minutes})
  const start=caravan(g.s)
  const i=Math.round(start.x/W),j=Math.round(start.y/H)
  g.jump(i,j,start.x-i*W-86,start.y-j*H-5)
  tickWorld(g)
  return g
}
function advance(g,n){
  for(let k=0;k<n;k++){
    g.time+=1/30
    g.s.minutes+=1/15
    tickWorld(g)
  }
}

test('merchant routes use the painted roads, gates and actual bridge decks',()=>{
  for(const seed of [413,44]){
    let decks=0
    const g=new Game(newGame(seed)),s=g.s,sites=s.realms[0].sites
    for(let k=0;k<sites.length;k++){
      const from=sites[k],to=sites[(k+1)%sites.length]
      const {route}=shipment(s,from,to,0)
      assert.ok(route.length>0,from.name+' → '+to.name)
      let last
      for(let at=0;at<route.length;at+=14){
        const p=shipment(s,from,to,at/route.length)
        const i=Math.round(p.x/W),j=Math.round(p.y/H)
        const x=p.x-i*W,y=p.y-j*H,z=g.at(i,j)
        if(last)assert.ok(Math.hypot(p.x-last.x,p.y-last.y)<=14.001)
        last=p
        assert.ok(onRoute(z,x,y),[seed,k,i,j,x,y].join(','))
        assert.equal(terrainBlock(z,x,y),'')
        assert.notEqual(landscape(z,x,y),'water')
        assert.equal(occupiedBase(z,x,y,6),false)
        if(bridgeHeight(z,x,y)>0)decks++
      }
    }
    assert.ok(decks>0,'No bridge decks crossed on seed '+seed)
  }
})

test('one rolling coach crosses a region edge at walking pace and leaves no frozen duplicate',()=>{
  // The route to Rimeholt crosses the northern region boundary after 08:00.
  const g=scene(480),run=liveShipment(g.s),o=run.car
  const first=run.cell
  let x=run.x,y=run.y
  const frames=new Set()
  for(let n=0;n<240;n++){
    advance(g,1)
    assert.ok(Math.hypot(run.x-x,run.y-y)<=34/30+.001)
    x=run.x;y=run.y
    assert.deepEqual(coaches(g),[o])
    assert.equal(caravan(g.s).x,x)
    assert.ok(o.rolling)
    frames.add(o.wheel)
  }
  assert.equal(frames.size,4)
  assert.notEqual(run.cell,first)
  assert.equal(first.objects.includes(o),false)
  g.jump(0,0)
  advance(g,1)
  assert.equal(o.gone,true)
  assert.equal(coaches(g).length,0)
})

test('the coach yields to a customer, stays solid, trades once on tap and rolls away after they leave',()=>{
  const g=scene()
  const run=liveShipment(g.s),{car:o}=run
  const panels=[]
  g.emit=(kind,name)=>{if(kind==='panel')panels.push(name)}
  const x=run.x
  assert.ok(pointTo(g,o,o,run.cell))
  for(let k=0;k<120&&hasPath(g);k++){
    const [dx,dy]=follow(g,1/30)
    g.move(g.s.x+dx*2.4,g.s.y)
    g.move(g.s.x,g.s.y+dy*2.4)
    advance(g,1)
  }
  assert.deepEqual(panels,['trade'])
  assert.match(g.action,/^Trade/)
  advance(g,90)
  assert.equal(run.x,x)
  assert.equal(o.rolling,false)
  g.s.y=o.y-5
  const before=g.s.x
  g.move(o.x,o.y-5,true)
  assert.equal(g.s.x,before)
  g.s.y-=90
  advance(g,60)
  assert.ok(run.x>x)
  assert.ok(o.rolling)
})

test('placed obstacles stop the wheels, clearing the route resumes travel without snapping ahead',()=>{
  // At 07:30 the road runs east, directly into the fence.
  const g=scene(450)
  const run=liveShipment(g.s),o=run.car
  const fence={kind:'fence',x:o.x+65,y:o.y}
  run.cell.objects.push(fence)
  advance(g,140)
  const x=run.x
  assert.equal(o.rolling,false)
  assert.ok(o.x<fence.x-25)
  assert.equal(occupiedBase(run.cell,o.x,o.y,6,o),false)
  fence.gone=true
  advance(g,15)
  assert.ok(run.x>x&&run.x-x<=17)
})
