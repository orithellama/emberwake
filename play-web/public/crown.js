// The Black Post follows the courier across realms. The court travels too,
// so every capital offers the same case, and the same daily entitlement.
import { worlds } from './lore.js'

const names = {
  king: 'King Orren', guard: 'Captain Ives', archive: 'The royal archive',
  lunar: 'Oona, lunar printer', relay: 'Vesper relay',
}
const endings = {
  trial: {
    choice: 'Demand a trial', item: 'The Captain’s Spur', role: 'guard',
    preview: 'Hand the cylinder to the guard. The crown falls. Every signature in the record becomes public.',
    result: 'Ives removes his white gloves before he puts the irons on Orren. “I swore to keep the king safe,” he says. “I can do that in a cell.”',
    gift: 'Train with the guard once a day for 24 mastery XP in your equipped weapon and a tonic.',
    daily: 'Drill with Ives',
    grant(game) {
      const style=game.s.slot===6?'bow':game.s.style
      game.train({gun:'marksmanship',sword:'swordsmanship',bow:'archery',staff:'magic'}[style],24)
      game.gain('potion', 1)
      return 'Ives lets you knock his hat off exactly once.\n\n+24 ' + style + ' mastery XP · 1 tonic'
    },
  },
  silence: {
    choice: 'Sell the cylinder', item: 'The Black Purse', role: 'king',
    preview: 'Accept the king’s bargain. The palace buys the recording. The missing relief money stays in the treasury.',
    result: 'Orren lowers the wax into a candle flame. A little voice says “sever” once more. He offers you a seat at supper. There are thirty-one empty chairs.',
    gift: 'Collect a royal pension of 30 crowns once a day from the king.',
    daily: 'Collect pension',
    grant(game) {
      game.gain('coin', 30)
      return 'A velvet pouch arrives on a silver tray. Its tag reads “Relief expenses.”\n\n30 crowns'
    },
  },
  broadcast: {
    choice: 'Send the clean copy', item: 'The Vesper Press', role: 'lunar',
    preview: 'Use Oona’s private line. Play the order in every square and hide the workers’ names. Ives must give up his post to carry the signal.',
    result: 'Ives folds his uniform on the palace steps. Across four worlds every public clock speaks with the king’s voice. By noon, workers are reading the stolen accounts aloud and paying back each family.',
    gift: 'Visit Oona on Vesper once a day to print 2 aether and earn 18 Crafting XP.',
    daily: 'Run the press',
    grant(game) {
      game.gain('crystal', 2)
      game.xp(18, 'craft')
      return 'Two luminous stamps slide from the rollers. “Put them somewhere dark,” Oona says. “They like to read.”\n\n2 aether · 18 Crafting XP'
    },
  },
}

// Save the player's choices and position in the puzzle, never callbacks,
// computed rewards or a copy of the dialogue. Older saves start at the gate.
export function initCrown(s) {
  const raw = s.crown || {}
  let stage = Number.isInteger(raw.stage) && raw.stage>=0 && raw.stage<=8 ? raw.stage : 0
  const witness = stage >= 4 && ['protected','named'].includes(raw.witness) ? raw.witness : ''
  if (stage >= 4 && !witness) stage = 3
  const verdict = stage === 8 && typeof raw.verdict === 'string' && Object.hasOwn(endings, raw.verdict) &&
    (raw.verdict !== 'broadcast' || witness === 'protected') ? raw.verdict : ''
  if (stage === 8 && !verdict) stage = 7
  const turn = stage === 5 && [1,2].includes(raw.turn) ? raw.turn : 0
  const claimed = verdict && Number.isSafeInteger(raw.claimed) && raw.claimed>=0 ? raw.claimed : -1
  s.crown = {stage, witness, turn, verdict, claimed}
  return s.crown
}

const day = s => Math.floor(s.minutes/1440)
const solvent = bag => bag.shroom>=2 && bag.flower>=1
const reagents = bag => 'Glowshrooms ' + Math.min(2,bag.shroom) + '/2 · Sunleaf ' + Math.min(1,bag.flower) + '/1'

export function crownNote(game) {
  const s = game.s, c = s.crown || {stage:0}
  const capital = worlds[s.r].town
  switch (c.stage) {
    case 1: return 'Speak to the guard on the right of the palace.'
    case 2: return 'Reveal the ledger in the archive left of the palace. ' + reagents(s.bag)
    case 3: return 'Decide whose name to enter at the royal archive.'
    case 4: return 'Take the east shuttle in ' + capital + ' to Vesper. Find Oona.'
    case 5: return 'Tune the Vesper relay · ' + c.turn + '/3 signals'
    case 6: return 'Take the wax cylinder back to Oona on Vesper.'
    case 7: return 'Return to the king in ' + capital + ' with the recording.'
    case 8: {
      const reward = endings[c.verdict]
      return 'Complete · ' + reward.item + ' · ' + names[reward.role] +
        (c.claimed>=day(s) ? ' · Return tomorrow' : ' · Daily reward ready')
    }
    default: {
      const [i,j] = game.goals.city
      return 'Meet King Orren north of ' + capital + ' square (' + i + ', ' + -j + ').'
    }
  }
}

const rumors = {
  king: 'Orren traces a loose thread on his cuff. “I gave you a parcel to find. I did not ask for a history of the war.”',
  guard: 'Ives slips you a warning. “The walls have ears. The moon keeps a copy of everything those ears hear.”',
  archive: 'The archivist has scraped thirty-one names off a brass plate. Against the light you can still make out the first address. Lantern Lane.',
  lunar: '“A royal stamp opens the press,” the printer says. “Your scarf would do just as well, but I need the paperwork.”',
  relay: 'Three porcelain keys sit in the dust. There is a little groove in each one, worn by the same thumbnail.',
}

const leave = ['Later', () => {}]
const signals = ['Gull', 'Bell', 'Tower']
function sequence(seed) {
  // Two independent choices give all six orders. The clue and the relay
  // use the same order even after a save, a reload or a change of realm.
  const order = [...signals]
  const first = order.splice(seed % 3, 1)[0]
  if ((seed >>> 4) & 1) order.reverse()
  return [first,...order]
}

function epilogue(game, c, role, ask) {
  const s = game.s, prize = endings[c.verdict]
  const accounts = {
    trial: {
      king: 'A grey prison coat hangs loose around Orren’s shoulders. He is writing thirty-one apologies by hand. So far he has managed the dates.',
      guard: 'Ives has sent both the king and himself for trial. He spends his bail teaching the old drills to couriers.',
      lunar: c.witness==='named' ? 'Oona has finished her testimony. The palace froze her wages, so the press runs on donations.' : 'The court knows Oona only as Witness Seven. From her desk comes a slim envelope marked “Thank you.”',
    },
    silence: {
      king: '“We understand one another.” The king’s clerk adds another line to the relief ledger.',
      guard: 'Ives keeps his eyes on the road. He has taken to delivering medicine himself after dark.',
      lunar: 'The press has been sealed with a royal ribbon. Oona leaves your last letter unopened on the sill.',
    },
    broadcast: {
      king: 'Orren has given back the crown. He waits with everybody else for his name to be called at the tribunal.',
      guard: 'The former captain has a new job. On the first morning of every month he reads the city accounts to a crowd of bakers.',
      lunar: '“We have a waiting list for printing apprentices,” Oona says. “Three of them are former ministers.”',
    },
  }
  const line = accounts[c.verdict][role] || (role==='relay' ? 'The last transmission ends with two familiar taps.' : 'The clerk has filed your decision under “The Black Post.”')
  if (role!==prize.role) return ask(line+'\n\n'+prize.item+' · '+prize.gift)
  if (c.claimed>=day(s)) return ask(line+'\n\n'+prize.item+' · Return tomorrow.')
  ask(line+'\n\n'+prize.gift, [[prize.daily,()=>{
    if (c.claimed>=day(s)) return
    c.claimed=day(s)
    const text=prize.grant(game)
    game.sound('loot')
    game.emit('save')
    ask(text,undefined,prize.item)
  }],leave])
}

export function intrigue(game, role) {
  const s=game.s
  const c=s.crown || initCrown(s)
  const host=game.zone?.objects?.find(o=>o.role===role)?.citizen
  const citizen=role==='lunar'||host?.name===names[role]?host:undefined
  const speaker=['king','guard','lunar'].includes(role)?{name:names[role],role,citizen}:undefined
  const ask=(text, options, title=names[role])=>{
    // Discard stale buttons, including a second tap on the same relay key.
    const stage=c.stage, turn=c.turn
    let active=true
    game.dialog(title,text,options?.map(([label,action])=>[label,()=>{
      if(!active || game.s!==s || s.crown!==c || c.stage!==stage || c.turn!==turn)return
      active=false
      action()
    }]),{speaker})
  }
  const advance=(stage,patch={},sound='loot')=>{
    Object.assign(c,{stage,turn:0},patch)
    game.sound(sound)
    game.emit('save')
  }
  const clue=text=>ask(text+'\n\n'+crownNote(game))
  if(c.stage===8)return epilogue(game,c,role,ask)
  if(role==='king' && !c.stage){
    return ask('“For seven years the treasury has paid for medicine in Lowbell. Last night a parcel came back from the moon. Inside were thirty-one empty bottles and a dead woman’s signature.”\n\nOrren holds out his seal. “Find the thief, courier. Keep this between us.”',[
      ['Take the seal',()=>{advance(1);clue('The king presses the warm wax into your palm. “Start with my captain.”')}],leave,
    ],'The Black Post · King Orren')
  }
  if(role==='guard' && c.stage===1){
    return ask('“My mother signed that receipt. I buried her before Lowbell fell.”\n\nIves passes you a key. “The real accounts are written under the ink. Crush two glowshrooms with one sunleaf over the ledger. Find it left of the palace.”',[
      ['Take the key',()=>{advance(2);clue('A strip of paper circles the key. It bears the number of your old house.')}],leave,
    ])
  }
  if(role==='archive' && c.stage===2){
    const info='The ledger smells of burnt sugar. A bottle of water and a mortar sit in the margin of a map.\n\n'+reagents(s.bag)
    if(!solvent(s.bag))return ask(info+'\n\nGather glowshrooms outside the walls. The little flowers in the woods give sunleaf.')
    return ask(info,[['Use 2 shrooms and 1 sunleaf',()=>{
      if(!solvent(s.bag))return intrigue(game,role)
      game.gain('shroom',-2);game.gain('flower',-1)
      game.xp(18,'gather')
      advance(3)
      intrigue(game,role)
    }],leave])
  }
  if(role==='archive' && c.stage===3){
    const witness=choice=>{
      advance(4,{witness:choice})
      clue(choice==='protected' ? 'You put your own name in the register. A tiny green light comes on beside the printer’s private line.' :
        'The palace pays 25 crowns for a witness. On the other side of the glass, a clerk seals the private line.')
    }
    return ask('The new ink rises. Every relief payment went to the palace. The first receipt is dated three days BEFORE the fall.\n\nA printer on Vesper signed the proof. Name Oona for a 25-crown bounty, or sign in her place to keep her private line open.',[
      ['Protect Oona',()=>witness('protected')],['Name Oona · 25 crowns',()=>{game.gain('coin',25);witness('named')}],leave,
    ])
  }
  if(role==='lunar' && c.stage===4){
    const entry=c.witness==='protected'?'“Your name on my warrant. I won’t forget that.”':'“I had to sell my coat to make bail. I hope the bounty bought you something warm.”'
    return ask(entry+'\n\nOona rolls up a sleeve. On her wrist is the same birthmark as the king’s. “My father sent me here to forge receipts. I kept his orders in the relay. You can still hear him breathing between the words.”',[
      ['Take the listening horn',()=>{advance(5);clue('“Touch each key once. The brass plate tells you which goes first.”')}],leave,
    ])
  }
  if(role==='relay' && c.stage===5){
    const [a,b,d]=sequence(s.seed)
    const tune=(hint='')=>{
      const order=[a,b,d]
      const text='“'+b+' sounds immediately after '+a+'. '+d+' never sounds first.”\n\n'+
        order.map((symbol,i)=>i<c.turn?symbol:'—').join('   ·   ')+(hint?'\n\n'+hint:'')
      const buttons=signals.map(symbol=>[symbol,()=>{
        if(symbol!==order[c.turn]){
          game.sound('hurt')
          return tune('The key springs back. '+(c.turn===0?'If '+b+' followed '+a+' at the end, '+d+' would have to be first.':'The keys you have lit stay in place. Each sounds just once.'))
        }
        if(c.turn<2){
          advance(5,{turn:c.turn+1},'ui')
          return tune()
        }
        game.xp(28,'craft')
        advance(6,{},'level')
        clue('A wax cylinder drops into the tray.\n\n“Sever the Lowbell chain. The capital stays aloft. Charge the mourning fund for the saws.”\n\nA little cough. The voice that gave you the seal.')
      }])
      ask(text,[...buttons,leave],'Vesper relay · '+c.turn+'/3')
    }
    return tune()
  }
  if(role==='lunar' && c.stage===6){
    const plan=c.witness==='protected'?'“I can hide the workers’ names on my private line. Carry this copy to the throne. Ives knows where to plug it in.”':'“The guards took my clean copy when you named me. Whatever you do now, the workers’ signatures are on that cylinder.”'
    return ask('“The capital was sinking. We needed to lose the weight of thirty-one houses. My father chose your street because nobody there could vote.”\n\n'+plan,[
      ['Carry the evidence',()=>{advance(7);clue('Oona sews the recording into the hem of your scarf.')}],leave,
    ])
  }
  if(role==='king' && c.stage===7){
    const verdicts=c.witness==='protected'?['trial','silence','broadcast']:['trial','silence']
    const options=verdicts.map(id=>{
      const prize=endings[id]
      return [prize.choice,()=>ask(prize.preview+'\n\n'+prize.item+' · '+prize.gift+'\n\nThis decision is final.',[
        ['Confirm',()=>{
          game.xp(60,'craft')
          advance(8,{verdict:id},'level')
          ask(prize.result+'\n\n+60 XP · '+prize.item+'\n'+prize.gift,undefined,'The Black Post · Complete')
        }],
        ['Go back',()=>intrigue(game,role)],
      ],prize.choice)]
    })
    return ask('Orren stops the palace clock. “If I had let the capital fall, ten thousand would have died. I can live with the saws.”\n\nYou lay the accounts beside his plate.\n\n“Ah,” he says. “You found the money.”',[...options,leave])
  }
  clue(rumors[role]||'A broken wax seal is all that remains.')
}
