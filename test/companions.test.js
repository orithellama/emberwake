import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {region} from '../public/world.js'
import {care,companionArt,companionPages,createCompanion,flying,hire,mixBait,ride,rideSpeed,
  selectCompanion,tame,tickCompanions,wildlifeNear} from '../public/companions.js'

const play=()=>new Game(newGame(21))
const reload=g=>new Game(JSON.parse(JSON.stringify(g.s)))
const gap=g=>Math.hypot(g.trailPet.x-g.s.x,g.trailPet.y-g.s.y)
function stock(g){
  Object.assign(g.s.bag,{flower:5,ore:3,crystal:3,coin:180})
  Object.assign(g.s.workshop,{parts:4,hide:1,rations:4,essence:3})
}
function stalk(g,kind){
  const [i,j]={fox:[2,0],elk:[-5,-6],lynx:[-1,7]}[kind]
  g.jump(i,j,0,0)
  const w=wildlifeNear(g)
  assert.equal(w?.kind,kind)
  g.s.x=w.x;g.s.y=w.y
  return w
}
test('wild companions are rare, stable and never appear in neighboring regions or harbors',()=>{
  const {s}=play(),time=0
  const seen=new Set(),species=new Set()
  for(let i=-18;i<=18;i++)for(let j=-18;j<=18;j++){
    const zone={...region(s.seed,0,i,j),objects:[]}
    const w=wildlifeNear({s,zone,time})
    if(!w)continue
    assert.equal(zone.type,zone.biome)
    assert.deepEqual(wildlifeNear({s,zone:{...zone},time}),w)
    for(let x=i-1;x<=i+1;x++)for(let y=j-1;y<=j+1;y++)assert.ok(!seen.has(x+','+y))
    seen.add(i+','+j)
    species.add(w.kind)
  }
  assert.ok(seen.size>30&&seen.size<110)
  assert.deepEqual(species,new Set(['fox','lynx','elk']))
})
test('a fox can be befriended through ordinary interaction, costs bait and collects nearby herbs once',()=>{
  let dialog
  const g=new Game(newGame(21),(k,v)=>{if(k==='dialog')dialog=v})
  assert.equal(wildlifeNear(g),null)
  stalk(g,'fox')
  assert.equal(tame(g,'fox'),false)
  g.s.bag.flower=2
  assert.ok(mixBait(g))
  assert.ok(mixBait(g))
  assert.equal(g.s.bag.flower,0)
  g.train('hunting',41)
  assert.equal(tame(g,'fox'),false)
  assert.equal(g.s.workshop.bait,2)
  g.train('hunting',1)
  g.s.x+=50
  assert.equal(tame(g,'fox'),false)
  g.s.x-=50
  assert.match(g.action,/Befriend/)
  g.use()
  dialog.buttons[0][1]()
  assert.equal(g.s.companions.active,'fox')
  assert.equal(g.s.workshop.bait,0)
  assert.equal(wildlifeNear(g),null)
  g.zone.objects=[{x:g.s.x+10,y:g.s.y,id:'test',kind:'flower'}]
  tickCompanions(g,.1)
  assert.equal(g.s.bag.flower,1)
  assert.ok(g.zone.objects[0].gone)
  tickCompanions(g,100)
  assert.equal(g.s.bag.flower,1)
  assert.deepEqual(reload(g).s.companions,g.s.companions)
})
test('companions keep clear of the courier at rest, through reversals and when crossing regions',()=>{
  for(const fps of [30,60]){
    const g=play()
    stock(g)
    assert.ok(createCompanion(g,'beetle'))
    g.face=[1,0]
    tickCompanions(g,1/fps)
    assert.ok(g.trailPet.x<g.s.x)
    assert.ok(gap(g)>29)
    for(const dir of [[-1,0],[0,1],[0,-1],[Math.SQRT1_2,Math.SQRT1_2]]){
      g.face=dir
      for(let f=0;f<fps;f++){
        const {x,y}=g.trailPet
        tickCompanions(g,1/fps)
        assert.ok(gap(g)>29)
        assert.ok(Math.hypot(g.trailPet.x-x,g.trailPet.y-y)<250/fps)
      }
      assert.ok(gap(g)<31)
      assert.ok((g.trailPet.x-g.s.x)*dir[0]+(g.trailPet.y-g.s.y)*dir[1]<-26)
      assert.equal(g.trailPet.moving,false)
    }
    g.jump(1,0,-260,-60)
    tickCompanions(g,1/fps)
    assert.equal(g.trailPet.key,g.zone.key)
    assert.ok(gap(g)>29&&gap(g)<31)
  }
})
test('sky eggs incubate in the save, hatch once, fly over obstacles and can only land in clear terrain',()=>{
  let g=play()
  assert.equal(createCompanion(g,'drake'),false)
  stock(g)
  assert.ok(createCompanion(g,'drake'))
  assert.equal(g.s.workshop.essence,1)
  assert.equal(createCompanion(g,'drake'),false)
  tickCompanions(g,34)
  g=reload(g)
  assert.equal(g.s.companions.egg,41)
  tickCompanions(g,42)
  assert.equal(g.s.companions.active,'drake')
  assert.equal(g.s.companions.egg,null)
  assert.ok(gap(g)>35)
  assert.ok(ride(g))
  assert.ok(flying(g)&&rideSpeed(g)>1.7)
  const rock=g.zone.objects.find(o=>o.kind==='rock')
  g.move(rock.x,rock.y)
  assert.equal(g.s.x,rock.x)
  assert.equal(g.s.y,rock.y)
  assert.equal(ride(g),false)
  assert.equal(selectCompanion(g,null),false)
  g.move(0,0)
  assert.ok(ride(g))
  assert.equal(rideSpeed(g),1)
  assert.ok(ride(g))
  g.jump(0,0,0,0,'cabin')
  assert.equal(flying(g),false)
  tickCompanions(g,.01)
  assert.equal(g.s.companions.riding,false)
  assert.ok(gap(g)>35&&gap(g)<39)
  assert.equal(g.s.companions.roster.length,1)
})
test('a tame elk speeds travel, responds to training and needs feeding after a long ride',()=>{
  const g=play()
  stock(g);g.s.workshop.bait=3
  stalk(g,'elk')
  g.train('hunting',192)
  assert.equal(tame(g,'elk'),false)
  assert.equal(g.s.workshop.bait,3)
  g.s.workshop.bait++
  assert.ok(tame(g,'elk'))
  assert.equal(g.s.workshop.bait,0)
  assert.ok(ride(g))
  assert.equal(flying(g),false)
  assert.equal(rideSpeed(g),1.55)
  assert.ok(care(g,'elk',true))
  assert.ok(care(g,'elk',true))
  assert.ok(rideSpeed(g)>1.55)
  g.walking=true
  tickCompanions(g,600)
  assert.equal(rideSpeed(g),1)
  assert.equal(ride(g),false)
  assert.ok(care(g,'elk'))
  assert.equal(g.s.workshop.rations,1)
  assert.ok(ride(g))
})
test('helpers honor active selection, cooldowns and care costs',()=>{
  const g=play()
  stock(g)
  assert.ok(createCompanion(g,'beetle'))
  assert.equal(g.s.workshop.parts,1)
  assert.equal(createCompanion(g,'beetle'),false)
  g.s.adventure.condition.bow=45
  tickCompanions(g,.1)
  assert.equal(g.s.adventure.condition.bow,49)
  assert.ok(care(g,'beetle'))
  assert.equal(g.s.workshop.parts,0)
  const loaded=reload(g)
  tickCompanions(loaded,.1)
  assert.equal(loaded.s.adventure.condition.bow,49)
  assert.ok(createCompanion(g,'wisp'))
  g.s.hp-=12
  tickCompanions(g,.01)
  assert.equal(g.s.hp,g.max-8)
  assert.ok(selectCompanion(g,null))
  tickCompanions(g,50)
  assert.equal(g.s.hp,g.max-8)
})
test('a hired resident charges once, leaves the finishing blow and never breaks a stealth attempt',()=>{
  const g=play()
  assert.equal(hire(g,{id:311,name:'Hedda'}),false)
  stock(g)
  assert.ok(hire(g,{id:311,name:'Hedda'}))
  assert.equal(hire(g,{id:311,name:'Hedda'}),false)
  assert.equal(g.s.bag.coin,148)
  const angry={kind:'demon',hp:4,x:g.s.x+35,y:g.s.y,alert:100}
  g.zone.objects=[angry]
  g.s.adventure.stealth=true
  tickCompanions(g,.1)
  assert.equal(angry.hp,4)
  g.s.adventure.stealth=false
  g.time++
  tickCompanions(g,.1)
  assert.equal(angry.hp,1)
  assert.equal(g.s.kills,0)
  const loaded=reload(g)
  assert.equal(loaded.s.companions.roster[0].name,'Hedda')
  assert.equal(hire(loaded,{id:311,name:'Finch'}),false)
  loaded.s.workshop.bait=5
  stalk(loaded,'lynx')
  loaded.train('hunting',431)
  assert.equal(tame(loaded,'lynx'),false)
  loaded.train('hunting',1)
  assert.ok(tame(loaded,'lynx'))
  assert.equal(loaded.s.companions.active,'lynx')
})
test('roster import validates species, active rider, finite stats and unique member IDs',()=>{
  const s=newGame(1)
  s.companions={active:'constructor',riding:true,egg:Infinity,roster:[
    {kind:'constructor'},{kind:'fox',bond:135,energy:-5},{kind:'fox'},{kind:'recruit',id:'fox'}]}
  const c=new Game(s).s.companions
  assert.equal(c.active,null);assert.equal(c.riding,false);assert.equal(c.egg,null)
  assert.deepEqual(c.roster.map(o=>[o.kind,o.energy,o.bond]),[['fox',0,100]])
})
test('seven wiki portraits have unique labels and independent canvases across animation frames',t=>{
  const original=globalThis.document
  let draws=0
  globalThis.document={createElement:()=>({getContext:()=>({fillRect(){draws++},drawImage(){draws++}})})}
  t.after(()=>{if(original===undefined)delete globalThis.document;else globalThis.document=original})
  const pages=companionPages()
  assert.equal(new Set(pages.map(p=>p.name)).size,7)
  for(const p of pages){
    const kind=p.art[1].slice(10)
    const portrait=companionArt(kind)
    assert.ok(portrait.width>=16&&portrait.height>=14)
    for(let i=0;i<4;i++)assert.notEqual(portrait,companionArt(kind,i,!!(i%2)))
  }
  assert.ok(draws>1000)
})
