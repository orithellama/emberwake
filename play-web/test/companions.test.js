import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {region} from '../public/world.js'
import {stacks} from '../public/pack.js'
import {adopt,care,companionArt,companionPages,createCompanion,flying,hire,mixBait,moveSaddle,ride,rideSpeed,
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
test('trail bait and companion recipes spend matching native ingredients',()=>{
  const g=play(),{s}=g
  Object.assign(s.bag,{shroom:0,raw1shroom:1,raw1flower:2,raw2flower:1,raw3ore:2})
  Object.assign(s.workshop,{essence:1,parts:3})
  assert.ok(mixBait(g))
  assert.equal(s.workshop.bait,1)
  assert.equal(s.bag.raw1shroom,0)
  assert.equal(mixBait(g),false)
  assert.ok(createCompanion(g,'wisp'))
  assert.ok(createCompanion(g,'beetle'))
  assert.equal(s.bag.raw1flower+s.bag.raw2flower+s.bag.raw3ore,0)
  assert.equal(s.bag.ore+s.bag.shroom+s.bag.flower,0)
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
test('turning in place leaves a companion still and crossing regions brings it along',()=>{
  const g=play()
  stock(g)
  assert.ok(createCompanion(g,'beetle'))
  g.face=[1,0]
  tickCompanions(g,1/60)
  const {x,y}=g.trailPet
  assert.ok(x<g.s.x&&gap(g)>29)
  for(let f=0;f<60;f++){
    g.face=[Math.cos(f/8),Math.sin(f/8)]
    tickCompanions(g,1/60)
    assert.equal(g.trailPet.x,x)
    assert.equal(g.trailPet.y,y)
    assert.equal(g.trailPet.moving,false)
  }
  g.jump(1,0,-260,-60)
  tickCompanions(g,1/60)
  assert.equal(g.trailPet.key,g.zone.key)
  assert.ok(gap(g)>29&&gap(g)<31)
})
test('small stick corrections while walking right do not swing the dog side to side',()=>{
  for(const fps of [30,60]){
    const g=play()
    assert.ok(adopt(g,'dog'))
    g.s.companions.roster[0].order='follow'
    g.face=[1,0]
    for(let f=0;f<fps;f++)g.tick(1/fps,1,0)
    for(let f=0;f<fps;f++){
      const {x,y}=g.trailPet
      g.tick(1/fps,1,f%2?.2:-.2)
      assert.ok(g.trailPet.x>x&&g.trailPet.x<g.s.x)
      assert.ok(Math.abs(g.trailPet.y-y)<6/fps)
      assert.equal(g.trailPet.left,false)
    }
  }
})
test('keyboard and stick reversals let the courier pass before the companion follows back',()=>{
  for(const fps of [30,60])for(const wobble of [0,.2]){
    const g=play()
    stock(g)
    assert.ok(createCompanion(g,'beetle'))
    g.face=[1,0]
    for(let f=0;f<fps;f++)g.tick(1/fps,1,0)
    for(let f=0;f<fps;f++){
      const {x,y}=g.trailPet
      g.tick(1/fps,-1,f%2?wobble:-wobble)
      assert.ok(gap(g)>18)
      assert.ok(Math.hypot(g.trailPet.x-x,g.trailPet.y-y)<100/fps)
    }
    assert.ok(g.trailPet.x>g.s.x+26)
    assert.equal(g.trailPet.left,true)
    for(let f=0;f<fps;f++)g.tick(1/fps)
    assert.ok(gap(g)>29&&gap(g)<31)
    assert.equal(g.trailPet.moving,false)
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
test('the stable admits each adoption once outdoors in town and retains a full party',()=>{
  const g=play(),s=g.s
  assert.equal(adopt(g,'horse'),false)
  assert.equal(adopt(g,'constructor'),false)
  assert.equal(adopt(g,'elk'),false)
  g.jump(2,0,0,0)
  assert.equal(adopt(g,'dog'),false)
  g.zone.estateName='Larkspur'
  assert.ok(adopt(g,'dog'))
  assert.equal(s.bag.coin,2)
  g.jump(0,0,0,0)
  s.bag.coin=2000
  assert.equal(adopt(g,'dog'),false)
  assert.equal(s.bag.coin,2000)
  for(const kind of ['cat','eagle','owl','hare','dragonfly','horse','donkey'])assert.ok(adopt(g,kind))
  for(let i=0;i<3;i++)assert.ok(hire(g,{id:i,name:'Friend '+i}))
  assert.equal(s.companions.roster.length,11)
  assert.deepEqual(reload(g).s.companions,s.companions)
})
test('foragers respect orders, pack capacity, cooldowns, native plants and the courier’s animation',()=>{
  for(const [kind,node,ignored,id] of [
    ['dog','log','shroom','raw1tree'],['cat','shroom','log','raw1shroom'],
    ['dragonfly','cactus','shroom','frostaloe'],['eagle','log','flower','raw1tree'],
    ['hare','bush','flower','emberplum'],['owl','flower','cactus','raw1flower']
  ]){
    const g=play(),s=g.s
    stock(g)
    assert.ok(adopt(g,kind))
    s.r=1
    const o=s.companions.roster[0],swing=g.swing={tool:'sword'}
    const item=(resource,d=20)=>({kind:resource,id:kind+'-'+d,x:s.x+d,y:s.y})
    const target=item(node,kind==='eagle'||kind==='owl'?98:20)
    const story={...item(node,3),story:true},other=item(ignored,2),second=item(node,130)
    g.zone.objects=[story,other,target,second]
    const step=()=>{g.time++;tickCompanions(g,.5)}
    o.order='follow';step()
    assert.equal(s.bag[id],0)
    o.order='help'
    s.minutes=600
    if(kind==='owl'){step();assert.equal(s.bag[id],0);s.minutes=1400}
    s.armory.owned=Array.from({length:28},(_,id)=>({id,count:1}))
    step();assert.equal(s.bag[id],0)
    s.armory.owned=[]
    step()
    assert.ok(s.bag[id]>0,kind)
    assert.ok(target.gone)
    assert.ok(!story.gone&&!other.gone)
    assert.equal(g.swing,swing)
    assert.ok(o.cooldown>0&&o.energy<100&&o.bond>10)
    second.x=s.x+5
    step();assert.ok(!second.gone)
    o.cooldown=0;o.energy=0
    step();assert.ok(!second.gone)
  }
})
test('foraging waits out danger and its save includes care costs alongside the harvested item',()=>{
  let saved
  const g=new Game(newGame(413),event=>{
    if(event==='save')saved=structuredClone(g.s)
  })
  const s=g.s,log={kind:'log',id:'fallen',x:s.x+12,y:s.y}
  adopt(g,'dog')
  g.zone.objects=[log,{kind:'slime',id:'guard',x:s.x+10,y:s.y}]
  tickCompanions(g,.1)
  assert.ok(!log.gone)
  g.zone.objects.pop()
  g.time++
  tickCompanions(g,.1)
  assert.ok(saved.bag.wood>0)
  assert.equal(saved.companions.roster[0].cooldown,8)
  assert.equal(saved.companions.roster[0].energy,98.5)
  assert.equal(saved.changes.fallen.returnAt,saved.huntTime+60)
})
test('saddlebags preserve stack identity, protect worn gear and belong to the accompanying mount',()=>{
  const g=play(),s=g.s
  s.bag.coin=1000
  assert.equal(moveSaddle(g,'potion'),false)
  assert.ok(adopt(g,'donkey'))
  assert.ok(ride(g))
  assert.equal(rideSpeed(g),1.28)
  s.armory.owned=[{id:0,count:3}]
  s.armory.equipped.sword=0
  s.bag.raw1tree=s.armory.stock[0]=s.fishing.held[0]=s.fishing.meals[0]=s.drops.resin=s.workshop.parts=3
  const before=stacks(s)
  for(const {id,count} of before)assert.ok(moveSaddle(g,id,false,count),id)
  assert.deepEqual(stacks(s),[])
  assert.equal(s.armory.owned[0].count,1)
  assert.equal(moveSaddle(g,'gear:0'),false)
  assert.equal(moveSaddle(g,'coin'),false)
  assert.equal(moveSaddle(g,'potion',true,-1),false)
  assert.equal(moveSaddle(g,'potion',true,999),false)
  assert.ok(adopt(g,'horse'))
  assert.equal(s.companions.active,'donkey')
  assert.ok(selectCompanion(g,'horse'))
  assert.equal(moveSaddle(g,'potion',true),false)
  assert.ok(ride(g))
  assert.equal(rideSpeed(g),1.68)
  const h=reload(g)
  assert.deepEqual(h.s.companions,s.companions)
  assert.ok(selectCompanion(h,'donkey'))
  for(const {id,count} of before)assert.ok(moveSaddle(h,id,true,count),id)
  assert.deepEqual(stacks(h.s),before)
  assert.deepEqual(h.s.pack.locker,{})
})
test('a full mount or backpack still accepts matching stacks and rejects any excess or invalid entries',()=>{
  const g=play(),s=g.s
  s.bag.coin=500
  assert.ok(adopt(g,'horse'))
  s.armory.owned=Array.from({length:25},(_,id)=>({id,count:2}))
  const saddle=s.companions.roster[0].saddle
  for(let i=0;i<7;i++)assert.ok(moveSaddle(g,'gear:'+i))
  assert.equal(moveSaddle(g,'potion'),false)
  assert.ok(moveSaddle(g,'gear:0'))
  s.bag.wood=1
  assert.equal(stacks(s).length,28)
  assert.equal(moveSaddle(g,'gear:0',true),false)
  assert.equal(saddle['gear:0'],2)
  assert.ok(moveSaddle(g,'gear:1',true))
  const expected={...saddle,wood:1}
  Object.assign(saddle,{coin:4,'gear:999999':1,'fish:-1':2,constructor:2,ore:-5,shroom:NaN,wood:1,parts:1})
  assert.deepEqual(reload(g).s.companions.roster[0].saddle,expected)
})
test('wiki portraits have unique labels and independent canvases across animation frames',t=>{
  const original=globalThis.document
  let draws=0
  globalThis.document={createElement:()=>({getContext:()=>({fillRect(){draws++},drawImage(){draws++}})})}
  t.after(()=>{if(original===undefined)delete globalThis.document;else globalThis.document=original})
  const pages=companionPages()
  assert.equal(new Set(pages.map(p=>p.name)).size,19)
  assert.match(pages.find(p=>p.id==='companion-horse').stats.Saddlebags,/7 stacks/)
  assert.match(pages.find(p=>p.id==='companion-donkey').stats.Saddlebags,/14 stacks/)
  assert.match(pages.find(p=>p.id==='companion-dragonfly').stats.Foraging,/7 seconds/)
  for(const p of pages){
    const kind=p.art[1].slice(10)
    const portrait=companionArt(kind)
    assert.ok(portrait.width>=16&&portrait.height>=14)
    for(let i=0;i<4;i++)assert.notEqual(portrait,companionArt(kind,i,!!(i%2)))
  }
  assert.ok(draws>1000)
})
