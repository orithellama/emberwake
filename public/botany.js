// Wild harvests are keyed by species, so travelling never changes a stack.
// These are also the reference ingredients used by workshop recipes.
export const plants={
  roseberry:{name:'Roseberry',icon:'roseberry',source:'Pick a berry bush in Bloomreach.',
    description:'A tart red berry with a scent of roses. Restores 5 HP and eases hunger by 18.',
    effects:{hp:5,hunger:-18}},
  dewpear:{name:'Dewpear',icon:'dewpear',source:'Pick a cactus in the deserts of Bloomreach.',
    description:'The waxy rind keeps a day’s dew inside. Eases thirst by 30.',
    effects:{thirst:-30}},
  emberplum:{name:'Emberplum',icon:'emberplum',source:'Pick a berry bush in Cinderdeep’s forests or along its coast.',
    description:'Warm enough to steam in the rain. Restores 25 stamina and eases exhaustion by 12.',
    effects:{stamina:25,exhaustion:-12}},
  frostaloe:{name:'Frostaloe',icon:'frostaloe',source:'Pick a cactus in the deserts or badlands of Cinderdeep.',
    description:'Cool gel from a thorny pad. Lowers excess temperature by up to 20 and eases thirst by 10.',
    effects:{temperature:-20,thirst:-10}},
  cloudberry:{name:'Cloudberry',icon:'cloudberry',source:'Pick a berry bush in Highmere’s meadows or forests.',
    description:'Tiny air pockets crackle between your teeth. Restores 20 oxygen and eases hunger by 8.',
    effects:{oxygen:20,hunger:-8}},
  nightcurrant:{name:'Nightcurrant',icon:'nightcurrant',source:'Pick a berry bush in the wetlands or forests of the Hush.',
    description:'A dark cluster that glitters under starlight. Restores 24 mana.',
    effects:{mana:24}},
  dusknectar:{name:'Dusknectar',icon:'dusknectar',source:'Pick a cactus in the badlands of the Hush.',
    description:'A sticky drop that shimmers after sunset. Restores 8 HP and 12 mana.',
    effects:{hp:8,mana:12}},
}

const berries=['roseberry','emberplum','cloudberry','nightcurrant']
// Highmere has no desert or badlands. An imported cactus still has a yield.
const succulents=['dewpear','frostaloe','dewpear','dusknectar']
const staples={tree:'wood',log:'wood',ore:'ore',shroom:'shroom',flower:'flower'}
export function harvestId(type,r){
  if(type==='bush')return berries[r]
  if(type==='cactus')return succulents[r]
  return staples[type]
}

export function initPlants(s){
  for(const id of Object.keys(plants)){
    const n=s.bag[id]
    s.bag[id]=Number.isSafeInteger(n)&&n>0?Math.min(n,1e9):0
  }
}

export const brews=berries.map((berry,r)=>({
  id:'brew-'+berry,title:plants[berry].name+' tonic',icon:berry,output:'potion',
  cost:r===2?{[berry]:2,shroom:1}:{[berry]:1,[succulents[r]]:1,shroom:1},
  desc:'Brew 1 tonic for 36 HP. Stacks with your other tonics.',
}))

export function usePlant(game,id,fruit=plants[id]){
  const s=game.s
  if(!fruit?.effects||!s.bag[id])return false
  const plant=fruit,benefits=[]
  for(const [stat,change] of Object.entries(plant.effects)){
    const target=stat==='hp'?s:s.adventure
    const before=target[stat]
    const limit=stat==='hp'?game.max:stat==='mana'?game.maxMana:100
    const after=change>0?Math.min(limit,before+change)
      :Math.max(stat==='temperature'?50:0,before+change)
    // Never warm a cold courier with cooling gel or spend a fruit on a full bar.
    if((after-before)*change<=0)continue
    target[stat]=after
    benefits.push((change>0?'+':'−')+Math.ceil(Math.abs(after-before))+' '+(stat==='hp'?'HP':stat))
  }
  if(!benefits.length){
    game.emit('toast','The '+plant.name+' would have no effect right now.')
    return false
  }
  game.gain(id,-1)
  game.sound('heal')
  game.emit('toast',plant.name+'  ·  '+benefits.join('  ·  '))
  game.emit('save')
  return true
}
