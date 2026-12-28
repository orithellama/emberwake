import { layout, zoneKey } from './world.js'

// Each village has one optional job. Count existing finds and camps, but start
// the hunting tally when the player agrees to take the patrol.
const jobs = [
  {
    name: 'Pip', title: 'The fading address',
    objective: 'Gather ink and paper', target: () => [0, 0],
    request: 'The damp got into Nell’s mailbag. Every evening another name washes off an envelope. Bring me four glowshrooms for ink and two sunleaf for paper.',
    hint: 'Look under the trees by Moth for glowshrooms. Pick the little flowers for sunleaf.',
    progress: ({ bag }) => [`Glowshrooms ${Math.min(4, bag.shroom)}/4`, `Sunleaf ${Math.min(2, bag.flower)}/2`],
    ready: ({ bag }) => bag.shroom >= 4 && bag.flower >= 2,
    delivery: { shroom: 4, flower: 2 },
    action: 'Hand over supplies',
    reply: 'There! The first address came back in a child’s handwriting. “To my dad, wherever he is.” I know just which boat he’s on.',
    reward: { coin: 18, ore: 2 }, skill: 'gather',
  },
  {
    name: 'Orra', title: 'The spark patrol',
    objective: 'Patrol the mail routes', target: () => null,
    request: 'My little boy sends sparks up the chimney in pairs, just like Nell. The monsters have learned to follow them. Will you patrol the mail routes for us?',
    hint: 'Defeat four monsters after accepting. Any realm counts.',
    progress: ({ kills }, job) => [`Monsters defeated ${Math.min(4, kills - job.start)}/4`],
    ready: ({ kills }, job) => kills - job.start >= 4,
    action: 'Report back',
    reply: 'Two sparks came down the chimney while you were away. He’s fallen asleep beside the grate with a grin from ear to ear.',
    reward: { coin: 24, potion: 2 }, skill: 'combat',
  },
  {
    name: 'Kit', title: 'A hearth on each stair',
    objective: 'Light both campfires', target: g => hasFire(g.s,'cave') ? g.goals.dungeon : g.goals.cave,
    request: 'Nell left a blanket on the long stairs for the next courier. Now there’s a whole flock of us. Can you light two campfires in Highmere, one inside the cave and one inside the dungeon?',
    hint: 'Craft a campfire in each place. Bring four pieces of any wood in all. Fires you’ve already built count.',
    progress: s => [`Cave ${hasFire(s, 'cave') ? 'lit' : 'unlit'}`, `Dungeon ${hasFire(s, 'dungeon') ? 'lit' : 'unlit'}`],
    ready: s => hasFire(s, 'cave') && hasFire(s, 'dungeon'),
    action: 'Report both fires',
    reply: 'We’ve hung a kettle above each fire. If you hear a whistle in the vault, it means the tea’s ready.',
    reward: { coin: 30, crystal: 2 }, skill: 'fire',
  },
  {
    name: 'Rue', title: 'The locksmith’s mark',
    objective: 'Find the spare key', target: g => g.goals.dungeon,
    request: 'I cut the locks on Lantern Lane. I used to hide a tiny picture under each key’s teeth. There’s a spare from number eight in the Sealed Vault. Let me see it once more?',
    hint: 'Open the chest inside the dungeon in the Hush. Show Rue the spare house key. You keep it.',
    progress: s => [s.relics.includes(11) ? 'Spare key found' : 'Find the spare key in the dungeon chest'],
    ready: s => s.relics.includes(11),
    action: 'Show the key',
    reply: 'Turn it sideways. See those two little birds? One has the other by the tail. That was you and Nell, the day you brought me the drawing.',
    reward: { coin: 40, potion: 3 }, skill: 'craft',
  },
]

function hasFire(s, inside) {
  return Boolean(s.camps[zoneKey(s.r, ...layout(s.seed, s.r, s.continent)[inside], inside)])
}

const names = { coin: 'crowns', ore: 'star ore', crystal: 'aether', potion: 'tonics' }

// The journal and the villager use the same requirements and kill baseline.
export function contractEntry(game) {
  const task=jobs[game.s.r], job=game.p.job
  return {
    title:task.title, patron:task.name, hint:task.hint, request:task.request,
    rewards:task.reward, skill:task.skill, accepted:!!job, done:!!job?.done,
    objective:task.objective, destination:task.target(game),
    ready:!!job && task.ready(game.s,job),
    progress:job && !job.done ? task.progress(game.s,job) : [],
  }
}

export function contractNote(game) {
  const task = jobs[game.s.r]
  const job = game.p.job
  const where = `${task.name} in ${game.w.village}`
  if (!job) return `Talk to ${where} for a side quest.`
  if (job.done) return `${task.title} · Complete`
  if (task.ready(game.s, job)) return `${task.title} · Return to ${where}.`
  return `${where} · ${task.progress(game.s, job).join(' · ')}`
}

export function contract(game) {
  const task = jobs[game.s.r]
  const progress = game.p
  const job = progress.job
  const title = `${task.name} · ${task.title}`
  const say = (text, buttons) => game.dialog(title, text, buttons, {speaker:{name:task.name,role:'villager',variant:game.s.r,citizen:game.zone?.objects?.find(o=>o.citizen?.name===task.name)?.citizen}})
  const reward = Object.entries(task.reward).map(([id, n]) => `${n} ${names[id]}`).join(' · ') + ' · 24 XP'
  if (job?.done) return say(task.reply + '\n\nQuest complete')
  if (!job) {
    say(task.request + '\n\n' + task.hint + '\n\n' + reward, [
      ['Accept quest', () => {
        if (game.p !== progress || progress.job) return
        progress.job = { start: game.s.kills, done: false }
        game.emit('save')
        game.sound('loot')
        if (task.ready(game.s, progress.job)) contract(game)
        else game.emit('toast', 'Quest accepted · ' + task.title)
      }],
      ['Maybe later', () => {}],
    ])
    return
  }
  const status = task.progress(game.s, job).join(' · ')
  if (!task.ready(game.s, job)) return say(task.hint + '\n\n' + status + '\n\n' + reward)
  say(status + '\n\n' + reward, [
    [task.action, () => {
      if (game.p !== progress || job.done || !task.ready(game.s, job)) return
      job.done = true
      for (const [id, n] of Object.entries(task.delivery || {})) game.gain(id, -n)
      for (const [id, n] of Object.entries(task.reward)) game.gain(id, n)
      game.xp(24, task.skill)
      game.sound('level')
      game.emit('save')
      say(task.reply + '\n\n' + reward)
    }],
    ['Later', () => {}],
  ])
}
