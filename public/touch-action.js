import {icon} from './art/icons.js'

// Use the resolved prompt, including fishing and story overrides. Only short
// verbs get a caption inside the circle. The prompt carries the full action.
const symbols={
  Pick:'hand',Take:'hand',Chop:'axe',Mine:'pick',Open:'bag',Read:'book',
  Talk:'pilot',Trade:'coin',Cast:'bait',Reel:'bait',Collect:'fish',Skiff:'water',
  Enter:'portal',Leave:'boots',Climb:'boots',Descend:'portal',Board:'pilot',
  Rest:'fire',Craft:'hammer',Work:'hammer',Repair:'parts',Rebuild:'hammer',
  Light:'spark',Waystone:'map',Befriend:'heart',Survey:'chart',Story:'book',
  Look:'focus',Check:'focus',Visit:'house',Dry:'rations',Manage:'gear',
  Cut:'dagger',Touch:'hand',Slip:'boots',Decide:'book',Excavate:'pick',
}
const aliases={Speak:'Talk',Audience:'Talk',Inspect:'Look',Examine:'Look',Investigate:'Look',Study:'Read'}

export function updateTouchAction(button,prompt){
  const first=prompt.split(' ',1)[0]
  const verb=prompt.endsWith(' · Board or take off')?'Board':aliases[first]||first
  const action=Object.hasOwn(symbols,verb)?verb:''
  button.title=prompt||'Interact'
  // Hit counters and fishing timers change without changing the action.
  if(button.dataset.action===action)return
  button.dataset.action=action
  button.replaceChildren(icon(symbols[action]||'hand'))
  if(action&&action.length<=5){
    const caption=document.createElement('span')
    caption.textContent=action
    button.append(caption)
  }
}
