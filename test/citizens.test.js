import test from 'node:test'
import assert from 'node:assert/strict'
import { culture, relayHistory } from '../public/cultures.js'
import { townSprite } from '../public/art/town-life.js'
import { heraldry } from '../public/art/citizens.js'
import { portrait } from '../public/art/portraits.js'
import { byId, searchCatalogue } from '../public/catalogue.js'

function canvasStub(t) {
  const previous=globalThis.document
  t.after(()=>{if(previous) globalThis.document=previous; else delete globalThis.document})
  globalThis.document={createElement(){
    const pixels=[]
    return {pixels,style:{},setAttribute(){},append(child){this.firstChild=child},getContext(){
      return {
        fillRect(x,y){pixels.push([x,y,this.fillStyle])},
        createImageData(w,h){return {data:new Uint8ClampedArray(4*w*h)}},
        putImageData({data}){pixels.push(...data)}
      }
    }}
  }}
}

test('each culture has a unique native silhouette, speaking portrait and heraldic device',t=>{
  canvasStub(t)
  const bodies=new Set(),faces=new Set(),arms=new Set()
  for(let id=0;id<20;id++){
    const citizen={id,variant:34,name:'Finch'}
    const person={kind:'villager',citizen}
    const frame=f=>townSprite({width:24,height:30},person,{s:{minutes:720}},f)
    const still=frame(0)
    assert.equal(still,frame(0))
    assert.ok([1,2,3].some(f=>frame(f).pixels.join()!==still.pixels.join()))
    assert.ok(still.pixels.every(([x,y,c])=>x>=0&&x<24&&y>=0&&y<30&&/^#[\da-f]{6}$/i.test(c)))
    bodies.add(still.pixels.map(([x,y])=>y*24+x).join())
    faces.add(portrait({citizen},false).firstChild.pixels.join())
    arms.add(heraldry(id).pixels.map(([x,y,c])=>[x,y,c].join()).join())
    person.walking=true
    person.facing=3
    assert.notDeepEqual(frame(1).pixels,frame(3).pixels)
  }
  for(const set of [bodies,faces,arms])assert.equal(set.size,20)
})

test('the history section connects all 20 peoples to their home, offering and oral history',()=>{
  const category='Peoples & history'
  assert.equal(searchCatalogue({category}).count,20)
  for(let id=0;id<20;id++){
    const c=culture(id<4?{r:id}:{frontier:id-4})
    const profile=byId.get('culture-'+id)
    assert.equal(searchCatalogue({category,q:c.species}).entries[0],profile)
    assert.equal(profile.history,relayHistory)
    assert.equal(profile.description,c.history)
    assert.equal(profile.stats.Faith,c.faith)
    assert.equal(profile.stats.Emblem,c.emblem)
    const [home,material]=profile.related.map(key=>byId.get(key))
    assert.equal(profile.stats.Offering,material.name)
    assert.equal(profile.stats.Home,home.name)
    assert.ok(home.related.includes(profile.id))
  }
})
