// Keep the GitHub reading guide in step with the illustrated, searchable wiki.
// The catalogue remains the detailed record for individual drops and quests.
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { byId, catalogue } from '../public/catalogue.js'
import { nativeCrops, cropRecipe, growingZones, waterCost } from '../public/nursery.js'
import { workshopItems } from '../public/professions.js'
import { harvestCatalogue } from '../public/harvests.js'
import { harvestMinutes, harvestRange } from '../public/regrowth.js'
import { refinement } from '../public/refining.js'

const folder = new URL('../docs/wiki/', import.meta.url)
const page = id => {
  const p = byId.get(id)
  if (!p) throw new Error('Missing wiki entry ' + id)
  return p
}
const entries = prefix => catalogue.filter(p => p.id.startsWith(prefix))
const paragraphs = (...parts) => parts.filter(Boolean).join('\n\n')
const cell = value => String(value).replaceAll('|', '\\|').replaceAll('\n', ' ')
const row = values => '| ' + values.map(cell).join(' | ') + ' |'
const table = (head, rows) => [row(head), row(head.map(() => '---')), ...rows.map(row)].join('\n')
const referenceRows = refs => Object.entries(refs).map(([group, rows]) => [group, rows.map(([name]) => name).join(' · ')])
const facts = stats => Object.entries(stats).map(([label, value]) => '- **' + label + '** ' + value).join('\n')
function guide(id, intro) {
  const p = page(id)
  return paragraphs('## ' + p.name, intro ?? p.description, facts(p.stats), p.source)
}

const chapters = [
  ['Adventure', 'First steps, skills and quests', 'Find your first job, train skills, clear a vault and run trials with friends.'],
  ['Harvesting', 'Harvesting, farming and crafting', 'Find a tree, check its grain, water a bed or decide what to refine.'],
  ['Combat', 'Combat, equipment and the hotbar', 'Switch weapons, assign a mana potion and learn the attack and special for each level.'],
  ['Travel', 'Planet routes and ship travel', 'Look up landing requirements, ship equipment, surveys and underwater exploration.'],
  ['Weather', 'Weather and survival', 'Check the odds of rain, snow, mist or ash and prepare for local storms.'],
  ['Settlements', 'Settlements and trading', 'Choose a charter, hire workers, buy and sell supplies or use the exchange.']
]

function home() {
  const story = page('guide-kingdoms').stats
  return paragraphs(
    '# Emberwake player wiki',
    page('guide-kingdoms').description,
    table(['Guide', 'What you can do'], chapters.map(([file, title, hint]) => ['[' + title + '](' + file + '.md)', hint])),
    '## Find a specific item or quest',
    'Open **Wiki** on the title screen for ' + catalogue.length.toLocaleString('en-US') + ' illustrated entries. Press **/** to search or use the dropdowns to narrow the results. Select a card for its full page. Choose **Save** to bookmark it. **Back to results** or **Esc** returns to the same spot in the list.',
    facts({
      Campaign: story.Acts + ' acts · ' + story.Chapters + ' chapters · ' + story.Worlds + ' worlds',
      Training: page('guide-skills').stats.Skills + ' skills · levels ' + page('guide-skills').stats.Levels,
      Guild: page('guide-guilds').stats.Quests + ' quests · ' + page('guide-guilds').stats.Recipes + ' workshop recipes',
      Armory: page('guide-gear').stats.Designs.toLocaleString('en-US') + ' designs · ' + page('guide-gear').stats.Outfits + ' outfits'
    }),
    '[Controls, installation and saves](../../PLAY.md) · [Illustrated field guide](../nature.md)'
  )
}

function adventure() {
  return paragraphs(
    guide('guide-start'), guide('guide-kingdoms'),
    guide('guide-skills', 'Open K and select a skill to see its XP thresholds. Choose Unlocks only to see rewards.'),
    table(['Group', 'Skills'], referenceRows(page('guide-skills').refs)),
    guide('guide-guilds'), table(['Guild path', 'Quests to look up'], referenceRows(page('guide-guilds').refs)),
    guide('guide-lodge'), ...page('guide-lodge').steps.map(s=>'**'+s.text+'** '+s.guide),
    table(['Hunter lodge', 'Unlocks'], referenceRows(page('guide-lodge').refs)),
    table(['Planet', 'Story', 'Permanent reward'], entries('lodge-story-').map(q=>[q.stats.Planet,q.name,q.stats.Reward])),
    guide('guide-five-orders'), guide('guide-dungeons'), guide('guide-thrones'), guide('guide-trials'),
    ...page('guide-trials').refs.Trials.map(([name, id]) => '**' + name + '** ' + page(id).description),
    guide('guide-coop'), guide('shared-frontier'), guide('shared-market'), guide('shared-guild'),
    guide('shared-expedition'), guide('shared-eclipse'), guide('shared-overworld'), guide('shared-arena'), guide('shared-wilderness'), guide('shared-bank'), guide('guide-saves'), guide('guide-mobile')
  )
}

function harvesting() {
  const timber = [], garden = []
  for (const [index] of growingZones.entries()) {
    const planet = index < 4 ? {r:index} : {frontier:index-4}
    const crops = [...nativeCrops(planet).values()]
    const origin = crops[0].origin
    const plants = ['flower','shroom','bush','cactus'].map(kind => crops.find(c => c.node === kind))
    const times = new Set(plants.filter(Boolean).map(c => harvestMinutes(c.node,c.id)))
    garden.push([origin, ...plants.map(c => c?.name ?? '—'), [...times].join(' / '), waterCost({...planet,inside:'cabin'})])
    for (const crop of crops.filter(c => c.node === 'tree')) {
      const r = cropRecipe(crop)
      timber.push([origin, crop.name, crop.zone, harvestMinutes('tree',crop.id), harvestMinutes('log',crop.id),
        r.level, r.amount + ' → ' + r.quantity + ' × ' + workshopItems[r.output][0]])
    }
  }
  const ore = harvestCatalogue.filter(h => h.node === 'ore').map(h => {
    const plan = refinement(h.id)
    const use = plan ? plan.name : h.biome ? page('field-' + h.id).stats.Recipe : 'Smelt at the Guild workshop'
    return [h.origin, h.name, harvestMinutes('ore',h.id), use, plan?.cargo ? plan.cargo.name + ' · ' + plan.chance + '%' : '—']
  })
  return paragraphs(
    guide('guide-harvesting'),
    table(['Wild resource', 'Return time in minutes'], [
      ['Standing trees and ore veins', harvestRange('tree')],
      ['Loose logs, flowers, mushrooms, bushes and succulents', harvestRange('log')]
    ]),
    '[See the field guide](../nature.md) for a first cutting, the difference between active play and game time, and worked examples.',
    guide('guide-nature'), guide('guide-processing'),
    '## Timber by world',
    '![Native tree shapes across the planets](../images/native-trees.png)',
    'Tree and log times show how long wild timber takes to return. Use Craft → Nature on the home world. The last column shows pieces of the named wood used per batch. Vesper has no growing beds. Loose Vesper lattice logs return in '+harvestMinutes('log','raw20tree')+' minutes.',
    table(['World', 'Tree', 'Habitat', 'Tree (min)', 'Log (min)', 'Crafting', 'Wood → output'], timber),
    '## Plantable crops',
    'The last column counts drinks from the flask when the weather is dry. If it rains, choose Collect rain for free water. See [weather by planet](Weather.md).',
    table(['World', 'Flower', 'Mushroom', 'Fruit', 'Succulent', 'Wild return (min)', 'Drinks'], garden),
    '## Camp brews', 'Open Backpack → Craft → Camp. The extra doses from Crafting mastery apply only to the standard tonic.',
    table(['Recipe', 'Ingredients', 'Output', 'Experience'], entries('recipe-').filter(p => p.stats.Output).map(p =>
      [p.name, p.stats.Ingredients, p.stats.Output, p.stats.Experience])),
    page('recipe-potion').description + ' ' + page('recipe-manaPotion').description,
    guide('guide-refining'),
    table(['World or habitat', 'Ore', 'Return (min)', 'Forge stock or special use', 'Extra trade cargo'], ore)
  )
}

function combat() {
  const attacks = Object.entries(page('guide-techniques').refs).flatMap(([style, list]) => list.map(([label,id]) => {
    const {Cost, Reach, Special} = page(id).stats
    return [style, label, Cost, Reach, Special.split(' · ').at(-1)]
  }))
  return paragraphs(
    guide('guide-combat'), guide('guide-loadout'), guide('guide-hotbar'), guide('guide-potions'),
    '[Find local ingredients for your next batch](Harvesting.md).',
    guide('guide-training'), page('guide-training').refs.Paths.map(([line]) => '- '+line).join('\n'),
    guide('guide-elites'), guide('guide-loot'), guide('guide-gear'),
    guide('guide-outfits', 'Wear the helmet, torso and legs from the same named outfit to activate the bonus. Switching weapons keeps the bonus.'),
    table(['Style', 'First outfit', 'Second outfit', 'Third outfit'], Object.entries(page('guide-outfits').refs).map(([style, rows]) => [style, ...rows.map(([text]) => text)])),
    guide('guide-reach'), guide('guide-casting'), guide('guide-reactions'),
    guide('guide-techniques', 'Use the level in your weapon skill to find an attack and its F special. Reach is for the normal attack.'),
    table(['Style', 'Level · attack → special', 'Attack cost', 'Reach', 'Special cost'], attacks)
  )
}

function travel() {
  const routes = Object.entries(page('guide-travel').refs).map(([act, visits]) => paragraphs(
    '### ' + act,
    table(['Destination', 'How to land', 'Capital', 'Gravity'], visits.map(([,id]) => {
      const p = page(id)
      return [p.name, p.source, p.stats.Capital, p.stats.Gravity]
    }))
  ))
  return paragraphs(
    guide('guide-travel', 'Follow J → Story. Each new route appears below in chapter order. Use the survey type beneath a planet’s name to identify it across different world seeds.'),
    '**Warp drive** ' + page('recipe-warp').stats.Ingredients + ' · ' + page('recipe-warp').stats.Experience + '. ' + page('recipe-warp').source,
    guide('space-flight'), guide('space-cruise'), guide('space-engine'), guide('space-kit'),
    '## Routes by act', ...routes,
    guide('planet-vesper'), guide('guide-survey'), guide('guide-ocean'), guide('space-first-contact'), guide('space-settle'), guide('guide-maps')
  )
}

function weather() {
  const {refs} = page('guide-weather')
  const worlds = refs['Story worlds'].map(([name,id]) => paragraphs(
    '### ' + name, id === 'weather-0' && page(id).description,
    table(['Region', 'Forecast or storm conditions'], Object.entries(page(id).stats))
  ))
  const surveys = refs['Survey worlds'].map(([name,id]) => {
    const stats = page(id).stats
    return [name, stats['Whole planet'], stats['Possible storms'] ?? '—']
  })
  return paragraphs(
    guide('guide-weather'), '![Weather across nine landscapes](../images/weather.png)',
    guide('adventure-storms'), '## Story worlds', ...worlds,
    '## Survey worlds', 'Use the habitat below the planet name on your chart. The same forecast covers the whole surface.',
    table(['Habitat', 'Forecast chances', 'Possible storms'], surveys),
    guide('adventure-climate'), guide('adventure-needs'), guide('adventure-stamina'), guide('guide-night'), guide('guide-shelter')
  )
}

function settlements() {
  return paragraphs(
    guide('guide-housing'), page('charter-homestead').source,
    table(['Charter', 'Construction', 'Fee', 'Requirements'], entries('charter-').map(p =>
      [p.name, p.stats.Construction ?? '—', p.stats.Fee, p.description])),
    '## Town plots',
    table(['Building', 'Timber', 'Ore', 'Crowns', 'Every 3 minutes'], entries('town-plot-').map(p =>
      [p.name.split(' · ')[0], p.stats.Timber, p.stats.Ore, p.stats.Crowns, p.stats['Every 3 minutes'] ?? '—'])),
    guide('guide-villagers'), guide('guide-happiness'), guide('guide-stable'),
    guide('guide-counter'), guide('guide-money'), guide('place-starwire'), guide('guide-pack')
  )
}

export function wikiDocs() {
  const render = {Adventure:adventure, Harvesting:harvesting, Combat:combat, Travel:travel, Weather:weather, Settlements:settlements}
  const docs = {'README.md': home()+'\n'}
  for (const [file, title] of chapters) {
    docs[file+'.md'] = paragraphs('# '+title, '[Emberwake wiki](README.md) · [Player guide](../../PLAY.md)', render[file]())+'\n'
  }
  return docs
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const docs = wikiDocs()
  await mkdir(folder, {recursive:true})
  for (const [file, text] of Object.entries(docs)) await writeFile(new URL(file, folder), text)
  console.log('Updated '+Object.keys(docs).length+' player guides in docs/wiki')
}
