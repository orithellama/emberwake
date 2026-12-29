import test from 'node:test'
import assert from 'node:assert/strict'
import {generate,W,H} from '../public/world.js'
import {continent,landscape,prepareContinent,surfacePalette,waterKind,waterStart} from '../public/art/continents.js'
import {paintEnvironment,puddleAt} from '../public/art/environment.js'
import {surfaceAt} from '../public/art/terrain.js'
import {streets} from '../public/art/streets.js'
import {weather,forecastMinutes} from '../public/climate.js'

function fixture(t,r=0,i=0,j=0){
  const before=globalThis.document
  globalThis.document={createElement(){return {getContext(){return {
    canvas:this,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},fillRect(){}
  }}}}}
  t.after(()=>{if(before)globalThis.document=before
    else delete globalThis.document})
  const s={seed:413,r,i,j,x:0,y:0,inside:'',continent:true,minutes:480}
  const zone=generate(s.seed,r,i,j,'',true,landscape)
  return {zone,s,time:3,at(){assert.fail('should not load a region outside the viewport')}}
}

function trace(game,list=[],q=2,ox=W/2){
  const marks=[]
  const g={
    save(){marks.push('save')},restore(){marks.push('restore')},
    fillRect(...args){marks.push([this.fillStyle,this.globalAlpha,...args])},
    drawImage(...args){
      const type=args.at(-1)===1?'reflection':args.at(-1)===8?'deposit':'foliage'
      marks.push([type,this.globalAlpha,...args])
    },
  }
  paintEnvironment(g,game,W,H,ox,H/2,list,q)
  return marks
}

test('painted surfaces follow visible terrain, including streets, without exposing unfinished tiles',t=>{
  const {zone}=fixture(t,1,6,2)
  const paint=prepareContinent(zone)
  assert.equal(paint(0),null)
  assert.equal(surfacePalette(zone),undefined)
  paint()
  const ink=surfacePalette(zone)
  assert.equal(ink.length,W*H)
  assert.ok(ink.includes(255))
  for(let i=0;i<ink.length;i+=127){
    if(ink[i]===255)continue
    const ground=landscape(zone,i%W-W/2,Math.floor(i/W)-H/2)
    assert.equal((ink[i]&248)===waterStart,ground==='water')
  }
})

test('rippling reflected sprite scanlines stay in the water for every quality',t=>{
  const game=fixture(t)
  continent(game.zone)
  const ink=surfacePalette(game.zone)
  const sprite={o:{kind:'tree'},x:W/2+62,y:H/2+34,image:{width:75,height:68}}
  for(const q of [1,2,3]){
    const commands=trace(game,[sprite],q)
    const reflections=commands.filter(c=>c[0]==='reflection')
    assert.ok(reflections.length>4)
    for(const [,opacity,image,sx,sy,width,height,x,y,dw,dh] of reflections){
      assert.ok(opacity>0&&opacity<1)
      assert.ok(sx>=0&&sx+width<=image.width&&sy>=0&&sy<image.height)
      assert.equal(dw,width)
      assert.equal(dh,height)
      for(let i=0;i<width;i++)assert.equal(ink[x+i+y*W]&248,waterStart)
    }
  }
})

test('world-clock surface motion freezes with the game and respects interiors',t=>{
  const game=fixture(t)
  continent(game.zone)
  const first=trace(game)
  assert.deepEqual(trace(game),first)
  game.time+=.5
  assert.notDeepEqual(trace(game),first)
  game.s.inside='shop'
  assert.deepEqual(trace(game),[])
})

test('puddles and snow build during a watch and survive save restoration',t=>{
  for(const [realm,kind] of [[0,'rain'],[2,'snow']]){
    const game=fixture(t,realm)
    continent(game.zone)
    for(let i=0;i<80;i++){
      game.s.minutes=541+forecastMinutes*i
      if(weather(game.s)===kind&&weather({...game.s,minutes:game.s.minutes-forecastMinutes})!==kind)break
    }
    assert.equal(weather(game.s),kind)
    const count=()=>trace(game).filter(c=>c[0]==='deposit').length
    const start=count()
    game.s.minutes+=42
    assert.ok(count()>start)
    assert.deepEqual(trace({...game,s:{...game.s}}),trace(game))
  }
})

test('survey weather persists through watch changes and wet streetside ground produces splashes',t=>{
  for(const [frontier,r,kind] of [[1,2,'snow'],[15,3,'rain']]){
    const game=fixture(t,r)
    game.s.frontier=frontier
    game.zone=generate(game.s.seed,r,0,0,'',true,landscape,undefined,frontier)
    continent(game.zone)
    const deposits=minutes=>{
      game.s.minutes=minutes
      assert.equal(weather(game.s),kind)
      return trace(game).filter(c=>c[0]==='deposit')
    }
    let boundary=540
    while(boundary<50000&&[boundary-1,boundary+1].some(minutes=>weather({...game.s,minutes})!==kind))boundary+=forecastMinutes
    assert.ok(boundary<50000)
    const first=deposits(boundary-1)
    assert.ok(first.length)
    assert.deepEqual(deposits(boundary+1),first)
    if(kind==='rain'){
      const [x,y]=first[0].slice(-4)
      assert.ok(puddleAt(game.zone,x+14-W/2,y+3-H/2,game))
    }
  }
})

test('rain pools, splashes and snowdrifts stay clear of paths, bridges, steps and shorelines',t=>{
  for(const [realm,kind] of [[0,'rain'],[2,'snow']])for(const [i,j] of [[0,0],[4,0],[0,-1]]){
    const game=fixture(t,realm,i,j),{zone,s}=game
    continent(zone)
    const ink=surfacePalette(zone)
    s.minutes=603
    while(weather(s)!==kind&&s.minutes<9000)s.minutes+=forecastMinutes
    assert.equal(weather(s),kind)
    for(const q of [1,2,3]){
      const deposits=trace(game,[],q).filter(c=>c[0]==='deposit')
      assert.ok(deposits.length)
      for(const mark of deposits){
        const [x,y,w,h]=mark.slice(-4)
        assert.ok(x>=0&&y>=1&&x+w<=W&&y+h<=H)
        for(let v=y-1;v<y+h;v++)for(let u=x;u<x+w;u++){
          const row=ink[u+v*W]>>3
          assert.ok(row<8||row===10||row>=14&&row<=17)
        }
      }
    }
    if(kind==='rain')for(let index=0;index<ink.length;index+=31){
      if(![9,12,26,31].includes(ink[index]>>3))continue
      assert.equal(puddleAt(zone,index%W-W/2,Math.floor(index/W)-H/2,game),false)
    }
  }
})

test('the harbor walk stays on stone all the way from spawn to the inn and bakery',t=>{
  const {zone}=fixture(t)
  continent(zone)
  const ink=surfacePalette(zone)
  function check(x,y){
    assert.equal(ink[(y+H/2)*W+x+W/2],255)
    assert.equal(surfaceAt(x,y,zone.seed,zone.r,'',true,zone),'stone')
    assert.equal(waterKind(zone,x,y),'')
  }
  for(let y=0;y<=132;y++)check(0,y)
  const doors=zone.objects.filter(o=>o.doorway)
  assert.equal(doors.length,2)
  for(const door of doors){
    for(let x=0;x!==door.x;x+=Math.sign(door.x))check(x,132)
    for(let y=132;y>door.y+11;y--)check(door.x,y)
  }
  assert.equal(waterKind(zone,62,56),'lake')
})

test('paving accents never repaint a river or the deck of a bridge',t=>{
  const {zone}=fixture(t)
  const pixels=new Uint32Array(W*H),surface=new Uint8Array(W*H)
  for(const material of [waterStart,96]){
    surface.fill(material)
    streets(pixels,zone,surface)
    assert.ok(!pixels.some(c=>c))
  }
})

test('distant reflected peaks are confined to deep water and culled on Low',t=>{
  const game=fixture(t,0,1,2)
  continent(game.zone)
  const ink=surfacePalette(game.zone)
  const mountain=mark=>mark[0]==='#252952'||mark[0]==='#aaa6ce'||mark[0]==='#dbf5f9'
  assert.equal(trace(game,[],1).filter(mountain).length,0)
  const marks=trace(game,[],3).filter(mountain)
  assert.ok(marks.length>0)
  for(const [,,x,y,w] of marks){
    for(let j=0;j<w;j++){
      const tone=ink[y*W+x+j]
      assert.ok(tone>=waterStart&&tone<waterStart+4)
    }
  }
})

test('foliage bends locally around the player while its roots stay planted',t=>{
  const game=fixture(t)
  continent(game.zone)
  const blades=()=>trace(game).filter(c=>c[0]==='foliage')
  const before=blades()
  const index=before.findIndex(c=>c[7]>W*.7)
  assert.ok(index>=0)
  const plant=before[index]
  game.s.x=plant[7]+9-W/2
  game.s.y=plant[8]+11-H/2
  const bent=blades()[index]
  assert.deepEqual(bent.slice(7),plant.slice(7))
  assert.notEqual(bent[3],plant[3])
  assert.ok(bent[3]>=0&&bent[3]+bent[5]<=bent[2].width)
  assert.ok(bent[4]>=0&&bent[4]+bent[6]<=bent[2].height)
})

test('changing the active tile leaves a continuous scene across the seam',t=>{
  const west=fixture(t,3,1,2)
  const east=fixture(t,3,2,2)
  continent(west.zone)
  continent(east.zone)
  for(const game of [west,east]){
    game.s.x=game===west?W/2:-W/2
    game.at=(i,j)=>{
      assert.equal(j,2)
      assert.equal(i,game===west?2:1)
      return game===west?east.zone:west.zone
    }
  }
  for(let i=0;i<20&&weather(west.s)!==weather(east.s);i++){
    west.s.minutes+=90
    east.s.minutes+=90
  }
  assert.equal(weather(west.s),weather(east.s))
  const sprite={o:{kind:'hero'},x:W/2,y:H/2,image:{width:25,height:30}}
  assert.deepEqual(trace(west,[sprite],3,0),trace(east,[sprite],3,W))
})
