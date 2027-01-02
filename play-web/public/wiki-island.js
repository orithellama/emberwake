import {stations} from './island-lessons.js'
import {trials} from './island-rules.js'
import {scoreSkills} from './score-skills.js'

// The checklist numbers follow the island map. Each direction starts at
// the previous mentor, with north at the top of the drawing.
function stop({title,mentor,x,y,steps},i){
  const from=stations[i-1]
  const direction=!from?'Start here':x>from.x?'East':x<from.x?'West':y<from.y?'North':'South'
  const actions=steps.map(step=>step.choices.find(choice=>choice.id===step.answer).label)
  const hints=steps.filter(step=>step.trial).map(step=>trials[step.trial].hint)
  return {text:title+' · '+mentor,guide:[direction,actions.join(' → '),...hints].join(' · ')}
}

export const islandGuide={
  id:'guide-gullwake',name:'Gullwake Isle',category:'Guides',art:['icon','compass'],
  caption:'First steps · Tutorial',
  description:'Fog has grounded the ferry to Bloomreach. New couriers on official worlds begin at Wreck Cove. Choose Find Mina, then Track beacon quest. Follow the '+stations.length+' numbered stops in order to relight the beacon.',
  stats:{
    Move:'Click or tap the gold marker to walk to a mentor. To steer yourself, use WASD, the arrow keys or the left stick on mobile.',
    Talk:'Press E or tap Talk beside a mentor. Choose the action by name. The buttons can change order.',
    Timing:'Press Space or tap the action when the icon reaches the gold band. If you miss, try again on the next pass.',
    Shortcuts:'Use the practice bar to light a fire in slot 6, assign a mana potion to 5 and draw a bow with 7. Hold Space or the attack button until all ten targets turn green. Release to continue.',
    Route:'While walking, press M or tap Route to check your stops and practice satchel. Choose Guide me for directions. Supplies stay on the island.',
    Resume:'Each courier has their own progress. Choose Worlds to leave and rejoin with the same courier to resume your last task.',
    Graduation:'This one-time reward brings your balance to 100 Crowns and raises your courier and all '+scoreSkills.length+' skills to level 2.'
  },
  stepTitle:'Island route',
  steps:stations.map(stop),
  sourceTitle:'At Beacon Pier',
  source:'After Sail to Bloomreach, choose Enter Bloomreach. Follow the gold arrow to the child beside Moth’s wreck. Press E or tap the child to start Nine days. Open J → Story to check the next objective.',
  related:['kingdoms-chapter-1','guide-start','guide-skills','guide-harvesting','guide-combat','guide-maps']
}
