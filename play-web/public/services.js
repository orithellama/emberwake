import {ingredientPlan,raw,localIngredient} from './harvests.js'
import {culture,speakerFor,customs} from './cultures.js'
import { titles, shops } from './districts.js'
import { fieldbook } from './wilds.js'
import { fitsPack, packFull } from './pack.js'

// Keep the same shopkeepers and commissions for each realm across visits.
const keepers = {
  inn: ['Maud', 'Tallow', 'Pella', 'Vesper'],
  forge: ['Flint', 'Anvil', 'Gale', 'Nox'],
  library: ['Ibis', 'Char', 'Quill', 'Sable'],
  chapel: ['Sister May', 'Brother Coal', 'Sister Linn', 'Brother Lux'],
  bakery: ['Honey', 'Pepper', 'Floss', 'Clove'],
  guild: ['Captain Iris', 'Captain Dross', 'Captain Finch', 'Captain Moss'],
  house: ['Bram', 'Tilda', 'Fen', 'Miri', 'Ada', 'Poe', 'Ned', 'Sol', 'Bess', 'Otto', 'Fern', 'Tam'],
  tower: ['Scout Ash', 'Scout Garnet', 'Scout Dove', 'Scout Indigo'],
}
const rumors = [
  'Nell paid for two beds. She spent the night in one and tucked a sick little apple tree into the other.',
  'Someone taught the furnace to whistle the shift change. It keeps giving the night crew an extra hour for lunch.',
  'The angels have been taking turns flying the mail. Look up when it snows. Some of those flakes are receipts.',
  'Every night at two, a kettle whistles somewhere under the floorboards. It’s always a little flat.',
]
const requests = [
  ['My daughter won’t sleep till the swifts have a roof of their own. Can you spare some wood?', {wood:3}, 'Two tiny heads poke out of the new birdhouse. Upstairs, the lamp goes out.'],
  ['The children want a bell for the schoolyard. I can cast one if you bring me some metal.', {ore:2}, 'Tilda lets you ring the school bell. Thirty children sprint outside for a second lunch.'],
  ['I mend wings. The young ones are growing faster than I can sew. I need sunleaf for thread.', {flower:3}, 'A little angel beats one patched wing. The whole kitchen fills with flour.'],
  ['My husband fishes at night. Could you bring me some lights to mark the shallows?', {shroom:4}, 'Miri floats the little caps in walnut shells. A boat answers with two flashes.'],
  ['There’s a draft under the nursery door. I could make a little wooden snake to stop it.', {wood:2,flower:1}, 'Ada draws on two sleepy eyes. The baby settles down beside the snake.'],
  ['The supper club is meeting here tonight. They’ve asked for something bright enough to read by.', {shroom:3,flower:1}, 'Poe dims the lamps. Eight bowls of luminous soup shine on the table.'],
  ['My old mail scale is missing a weight. Have a little star ore and a bit of wood?', {ore:1,wood:2}, 'Ned weighs your scarf. “Two stamps exactly. Where shall we send it?”'],
  ['I make tiny glass stars for friends on the night watch. A sliver of aether lights a dozen.', {crystal:1}, 'Sol holds a star to the window. Across the rooftops three more blink on.'],
  ['My best hen keeps laying eggs in the chimney. Could we build her somewhere cozy?', {wood:4}, 'The hen inspects the new nest. A minute later an egg rolls out of the chimney.'],
  ['My boy wants green ink for his first letter. He’s writing to a tree.', {flower:2,shroom:1}, 'The envelope reads “To the tallest one by the pond.” Otto tucks it under a twig.'],
  ['Our kettle has lost its whistle. A scrap of metal and a little aether should get it singing.', {ore:1,crystal:1}, 'The kettle sings three notes in a row. Next door a dog joins in.'],
  ['My wife and I are putting on a shadow play. All we need is a stage and a light.', {wood:2,shroom:2}, 'A paper mailship swoops across the wall. The children cheer for a second flight.'],
]
const riddles = [
  ['I have a spine and many leaves. Crack me open and I can tell you a secret.', ['A book','A tree','A door'], 0, 'Try the shelves.'],
  ['I ride in a corner and see the world. One dab of glue pays my fare.', ['A map','A stamp','A ticket'], 1, 'Look at the top corner of a letter.'],
  ['The more steps you take, the more of us you leave behind.', ['Shoes','Stairs','Footprints'], 2, 'Walk through fresh snow.'],
  ['I have a tongue of brass. Pull my tail to hear me sing.', ['A bell','A bird','A whistle'], 0, 'Reach for the rope.'],
  ['I grow shorter as I work. I cry hot tears and keep the dark away.', ['A lamp','A candle','A match'], 1, 'My tears harden into wax.'],
  ['I have hands and a face. I can strike twelve times without making a fist.', ['A drummer','A knight','A clock'], 2, 'Come back at noon.'],
]
const supplies = {coin:'crowns', wood:'heartwood', ore:'star ore', flower:'sunleaf', shroom:'glowshrooms', crystal:'aether'}
const price = cost => Object.entries(cost).map(([k,n]) => n+' '+(raw[k]?.name||supplies[k])).join(' + ')
const leave = ['Leave', () => {}]
// A listing and its transaction share the same cost object. Conversations
// reached through the listing (orders, patrols, gossip) keep their speaker.
function offer(art, label, category, detail, action, fn, cost = {}, locked = '') {
  const suffix = Object.keys(cost).length ? ' · '+price(cost) : ''
  return [label+suffix, () => fn(cost), {art,label,category,detail,action,cost,locked}]
}

export function service(game, kind) {
  if (kind === 'bank') return game.emit('panel','bank')
  const {s,w} = game, r = s.r
  if (!s.services || typeof s.services !== 'object' || Array.isArray(s.services)) s.services = {}
  const log = s.services[r] ??= {}
  const day = Math.floor(s.minutes / 1440)
  // Neighbors use the same room layout. Their front doors identify them
  // even when a district has a whole row of identical houses.
  const door = s.threshold
  const lot = kind === 'house' && door ? game.at(s.i,s.j).objects
    .filter(o => o.kind === 'house').findIndex(o => o.x === door.x && o.y+21 === door.y) : 0
  const names = keepers[kind] || []
  const resident = (Math.abs(r+5*s.i+7*s.j)+Math.max(0,lot)) % (names.length || 1)
  const host=game.zone?.objects?.find(o=>o.service===kind&&o.citizen)
  const name = host?.citizen.name || names[resident]
  const speaker = name && {...speakerFor(host,kind,shops.indexOf(kind)%4),name}
  const back = ['Back', () => service(game, kind)]
  const wallet = s.bag.coin+' crowns in your purse.'
  const active = s.blessing?.until > s.minutes ? s.blessing.name : ''
  const duration = 'Lasts two hours.' + (active ? ' Replaces '+active+'.' : '')

  // Each set of choices is valid for one click, including rapid touch taps.
  function ask(title, text, buttons, shop) {
    let open = true
    game.dialog(title, text, buttons.map(([label, fn]) => [label, () => {
      if (!open || game.s !== s || s.r !== r) return
      open = false
      fn()
    }]), {speaker,shop})
  }
  function menu(text, ...choices) {
    const place = titles[kind]
    const shop = choices[0]?.[2] && {place,offers:choices.map(entry => entry[2])}
    ask(name ? name+' · '+place : place, text, [...choices, leave], shop)
  }
  function reply(text) {
    ask(name || w.name, text, [back,leave])
  }
  function finish(text) {
    game.emit('save')
    reply(text)
  }
  function pay(cost, gain) {
    cost=ingredientPlan(s,cost)
    const short = Object.keys(cost).filter(k => s.bag[k] < cost[k])
    if (short.length) {
      reply('Still needed · '+price(Object.fromEntries(short.map(k => [k,cost[k]-s.bag[k]]))))
      return false
    }
    if (gain && !fitsPack(s,gain,cost)) {
      reply(packFull)
      return false
    }
    for (const [k,n] of Object.entries(cost)) game.gain(k,-n)
    return true
  }
  function boon(art, title, cost, bonus, effect, text) {
    return offer(art,title,'Blessing',effect+' '+duration,'Buy',() => {
      if (!pay(cost)) return
      s.blessing = {name:title, until:s.minutes+120, ...bonus}
      game.sound('level')
      finish(text+'\n\n'+title+' · 2 hours')
    },cost)
  }
  const full = s.hp >= game.max ? 'Already at full health.' : ''
  const heal = () => { if (s.hp < game.max) game.heal(game.max-s.hp) }
  switch (kind) {
    case 'inn': {
      const hour = Math.floor(s.minutes % 1440 / 60)
      const greeting = hour < 6 ? 'Come in. Even the cat’s asleep.' : hour >= 18 ? 'The lamps are lit. Your boots can dry by the fire.' : 'The kettle’s on. Sit a spell.'
      menu(greeting+' A bed restores all health at 6 am.\n\n'+wallet,
        offer('stew','Supper','Hot meal','Recover up to 22 HP at the inn.','Order', cost => {
          if (s.hp >= game.max) return reply('You look full to me. The bakery packs stew for the road.')
          if (!pay(cost)) return
          const n = Math.min(22,game.max-s.hp)
          game.heal(n)
          finish('A heel of bread to mop up the gravy. +'+n+' HP.')
        }, {coin:4},full),
        offer('moon','Sleep','Lodging','Rest until 6 am and wake up at full health.','Rent bed', cost => {
          if (!pay(cost)) return
          s.minutes = (day + (hour >= 6 ? 1 : 0))*1440 + 360
          heal()
          finish('A soft knock. Your boots are clean, your scarf neatly folded.\n\n6 am · Day '+(Math.floor(s.minutes/1440)+1)+' · Full health')
        }, {coin:8}),
        offer('mail','Local gossip','Rumours',greeting,'Talk',() => reply(day%2 ? w.merchant : host ? culture(s).rumor : rumors[r])))
      break
    }
    case 'forge':
      menu('A little singing steel gives every hit +3 attack. '+duration+'\n\n'+wallet,
        boon('sword','Keen edge',{ore:1,coin:7},{attack:3},'Add 3 attack to every hit.','The last hammer blow rings clear. +3 attack.'),
        offer('hammer','Forge gear','Armory','Compare equipment or forge a new piece.','Open armory',() => game.emit('panel','armory')),
        offer('axe','Craft supplies','Workshop','Browse recipes and craft with your own materials.','Open recipes',() => game.emit('panel','craft')))
      break
    case 'library': {
      const [question,answers,correct,hint] = riddles[(day+r)%riddles.length]
      function quiz(retry) {
        ask('The reading prize', question+(retry?'\n\n'+hint:''), [...answers.map((answer,i) => [answer,() => {
          if (i !== correct) return quiz(true)
          if (log.quiz === day) return
          log.quiz = day
          game.gain('crystal',1)
          game.xp(10,'craft')
          game.sound('loot')
          finish('A little crystal drops from the spine. +1 aether · +10 Crafting XP.')
        }]),back])
      }
      menu(Number.isInteger(game.s.frontier)?game.w.subtitle:'Nell used to press flowers in the atlas. I still find petals in the sea lanes.',
        [log.quiz === day ? 'Prize claimed' : 'Daily riddle', () => log.quiz === day ? reply('A fresh riddle tomorrow.') : quiz(false)],
        ['Read the fieldbook', () => fieldbook(game)],
        ['Postbag', () => game.emit('panel','letters')])
      break
    }
    case 'chapel':
      menu(culture(s).faith+' · Our ward softens incoming blows by 10%. '+duration,
        boon('shield','Bell ward',{crystal:1},{defense:.1},'Reduce incoming damage by 10%.','A tiny bell fastens to your scarf. +10% defense.'),
        offer('heart','Heal fully','Healing','Restore all missing health with a sunleaf.','Heal',cost => {
          if (s.hp >= game.max) return reply('Keep your sunleaf. Your heart is steady.')
          if (!pay(cost)) return
          heal()
          finish('Cool leaves on a warm brow. Full health.')
        }, {flower:1},full),
        offer('book','Local rites',culture(s).faith,culture(s).custom,'Listen',()=>customs(game,speaker,()=>service(game,kind))))
      break
    case 'bakery': {
      const stew = {'meal:4':1}
      menu('Moon buns put a spring in your step. +15% speed. '+duration+'\n\n'+wallet,
        boon('bun','Moon bun',{coin:7},{speed:1.15},'Run 15% faster.','You have to catch the bun first. +15% speed.'),
        offer('stew','Pack glow stew','Takeaway','A sealed pot for the road. Restores 48 HP from your meal pack.','Buy',cost => {
          if (!pay(cost,stew)) return
          s.fishing.meals[4]++
          game.sound('loot')
          finish('One sealed pot for the road. Open Backpack → Fish → Meals to recover 48 HP.')
        }, {coin:12},fitsPack(s,stew) ? '' : packFull),
        offer('book','Kitchen order','Daily order','Deliver 2 glowshrooms and 1 sunleaf for 14 crowns and 12 Cooking XP.','Review order', () => {
          if (log.order === day) return reply('We have enough for today. Try again tomorrow.')
          const cost = {shroom:2,flower:1}
          ask('Soup of the day','Bring '+price(cost)+' for 14 crowns and 12 Cooking XP.',[
            ['Deliver', () => {
              if (log.order === day || !pay(cost)) return
              log.order = day
              game.gain('coin',14)
              s.fishing.cooking += 12
              game.sound('loot')
              finish('You take turns stirring. +14 crowns · +12 Cooking XP.')
            }],back])
        },{},log.order === day ? 'Delivered today.' : ''))
      break
    }
    case 'guild': {
      const quota = 4+r, reward = 30+8*r
      const progress = log.start == null ? 0 : Math.min(quota,s.kills-log.start)
      const bounty = () => {
        if (log.paid === day) return reply('The roads are quiet. New patrols tomorrow.')
        if (log.start == null) {
          log.start = s.kills
          return finish('Patrol signed. Defeat '+quota+' monsters anywhere, then report back here.')
        }
        if (progress < quota) return reply('Patrol · '+progress+'/'+quota+' monsters defeated. Every realm counts.')
        delete log.start
        log.paid = day
        game.gain('coin',reward)
        game.xp(24,'combat')
        game.sound('loot')
        finish('The night coach made it through. +'+reward+' crowns · +24 Combat XP.')
      }
      menu('Defeat '+quota+' monsters after signing on for '+reward+' crowns and 24 Combat XP.\n\n'+wallet,
        offer('shield',log.paid === day ? 'Patrol complete' : log.start == null ? 'Sign patrol' : 'Report · '+progress+'/'+quota,
          'Daily bounty','Defeat '+quota+' monsters after signing on for '+reward+' crowns and 24 Combat XP.',log.start == null ? 'Sign on' : 'Report',bounty,{},log.paid === day ? 'Patrol complete.' : ''))
      break
    }
    case 'house': {
      const [request,cost,tale] = requests[resident]
      const story=tale.replace(names[resident],name)
      const address = [s.i,s.j,door?.x,door?.y].join(',')
      const helped = log.households ??= {}
      if (helped[address]) return menu(story+'\n\nYou’re always welcome here.')
      menu(request+'\n\nReward · 20 crowns and a tonic.',
        ['Give '+price(cost), () => {
          if (helped[address] || !pay(cost,{potion:1})) return
          helped[address] = true
          game.gain('coin',20)
          game.gain('potion',1)
          game.xp(12,'gather')
          game.sound('loot')
          finish(story+'\n\n+20 crowns · +1 tonic · +12 Herbalism XP.')
        }])
      break
    }
    case 'tower': {
      const goals = game.goals
      menu('Pick a landmark. I’ll pin it on your chart. Follow the pointer once you step outside.',
        ...Object.entries({village:w.village,city:w.town,cave:'Echo Cavern',dungeon:'Sealed Vault'}).filter(([id]) => {
          const [i,j] = goals[id]
          return i !== s.i || j !== s.j
        }).map(([id,label]) => [label,() => {
          const [i,j] = goals[id]
          s.pin = {r,i,j}
          finish(label+' marked on your chart.')
        }]))
      break
    }
    case 'fountain':
      menu('Coins flash like scales between the stones. A copper cup hangs from the rim.',
        ['Drink',() => {
          if (log.drank === day) return reply('The cup fills again tomorrow.')
          if (s.hp >= game.max) return reply('You’re already at full health.')
          log.drank = day
          heal()
          finish('The water tastes like the first rain of spring. Full health.')
        }],
        ['Wish · 1 crown',() => {
          if (log.wish === day) return reply('One wish a day, says the tiny sign.')
          if (!pay({coin:1},{[localIngredient(s,'flower')]:1})) return
          log.wish = day
          game.gain(localIngredient(s,'flower'),1)
          finish('A leaf floats up from between the stones. +1 '+game.itemName(localIngredient(s,'flower'))+'.')
        }])
      break
    case 'well':
      if (log.bucket === day) return menu('A distant voice calls up, “Thanks for the lift!”')
      menu('Someone below taps a message on the bucket. A brass plate reads “Answer with the same rhythm.”\n\n'+(day%2 ? 'Tap. Tap. Pause. Tap.' : 'Tap. Pause. Tap. Tap.'),
        ...['1 then 2','2 then 1','3 then 1'].map((beat,i) => [beat,() => {
          if (i !== day%2) return reply('The bucket stops halfway. Listen again.')
          if (log.bucket === day) return
          log.bucket = day
          game.gain(localIngredient(s,'ore'),1)
          game.sound('loot')
          finish('A tiny miner climbs out, pays you a fare and vanishes into a drain. +1 '+game.itemName(localIngredient(s,'ore'))+'.')
        }]))
      break
    case 'statue':
      menu('A courier in weathered bronze holds an empty ring. Beneath the moss you find a name. '+w.boss+'.',
        ['Read the inscription',() => reply(game.p.boss ? w.victory : !Number.isInteger(game.s.frontier) ? 'Follow the story to awaken '+w.boss+'. Your current task is “'+game.goal()[0]+'”.' : 'Two seals hold the '+w.sigil+'. Seek the letter at '+w.village+', then visit the cave and the vault.')],
        ['Show the sigil',() => {
          if (!game.p.boss) return reply('The empty ring waits for the '+w.sigil+'.')
          if (log.honor) return reply('The courier’s hand still points home.')
          log.honor = true
          for (const id of ['swordsmanship','archery','magic','marksmanship'])game.train(id,12)
          game.sound('level')
          finish('The bronze hand lifts and points home. Your sigil glows warm in your pocket.\n\n+12 mastery XP in all four weapons.')
        }])
      break
  }
}
