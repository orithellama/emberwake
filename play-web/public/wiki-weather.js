import {forecastMinutes,forecastOdds,stormChance} from './forecast.js'
import {placeName} from './kingdoms.js'
import {worlds} from './lore.js'
import {regions} from './regions.js'
import {surveys} from './starfields.js'

// Outdoor terrain types reached by climateSample, grouped by world.
// Survey worlds keep one profile even where the ground changes.
const terrainByWorld=[
  ['meadow','forest','rainforest','elfwood','desert','coast','highlands','tundra'],
  ['badlands','obsidian','sulfur','desert','highlands'],
  ['tundra','highlands','forest','coast','meadow'],
  ['wetlands','forest','badlands','highlands','tundra']
]
const skyIcon={rain:'shower',wind:'air',mist:'haze',snow:'ice',ash:'fire'}
const worldId=index=>index<worlds.length?'planet-'+index:'space-survey-'+(index-worlds.length)
function climatePage(index){
  const name=placeName(index),stats={}
  let icon
  for(const biome of terrainByWorld[index]||[null]){
    const {chances,storms}=forecastOdds(index,biome)
    icon??=skyIcon[Object.keys(chances)[0]]
    const label=biome?(index===0?regions[biome].name:regions[biome].climate):'Whole planet'
    stats[label]=Object.entries(chances).map(([sky,percent])=>percent+'% '+sky).join(' · ')
    const hazards=Object.entries(storms).map(([sky,hazard])=>sky+' → '+hazard).join(' · ')
    if(biome)stats[label]+=' · '+hazards
    else stats['Possible storms']=hazards
  }
  return {
    id:'weather-'+index,name:name+' weather',category:'Guides',art:['icon',icon],
    description:index===0?'The first morning is clear in meadows and woods until 09:00. Later, try the Orchid jungle to refill your flask in the rain. Cross the snow line and the same forecast can bring flurries.':
      index<worlds.length?'Check the terrain on your route. Each row gives the chance of each sky at the start of a forecast. Wind and visibility can change during the journey.':
      'Look for '+name+' under the planet name on the chart. The same forecast covers the entire surface. Wind and precipitation vary as you move.',
    stats,source:'Check X → Needs → Weather outdoors for local conditions and the next two forecasts. Storms are possible only in the listed skies.',
    related:[worldId(index),'guide-weather','adventure-storms','adventure-climate','guide-nature']
  }
}
export function weatherPages(){
  const pages=Array.from({length:worlds.length+surveys.length},(_,i)=>climatePage(i))
  const row=(p,i)=>[placeName(i),p.id]
  const links=pages.map(row)
  const hours=forecastMinutes/60
  return [{
    id:'guide-weather',name:'Weather and storm forecasts',category:'Guides',art:['icon','shower'],
    description:'Open X → Needs → Weather outdoors. Check the wind, the next two forecasts and any storm times before you leave shelter. Choose a world below for its local chances of rain, wind, mist, snow, ash or clear skies.',
    stats:{
      Forecasts:'03:00 · 09:00 · 15:00 · 21:00',
      Duration:hours+' game hours · '+forecastMinutes/120+' minutes of active play. Rest advances the clock.',
      Regions:'One roll per planet each forecast, based on the world seed and time. A new map square keeps that roll. Different terrain can turn the same roll into different skies.',
      Storms:stormChance+'% chance during eligible forecasts. A storm lasts 34–61 seconds. Look for the approaching storm warning.',
      Safety:'Distant lightning is safe. Leave a red circle within 1.65 seconds, or shelter in town, near a campfire or at a field generator.',
      Rain:'Refill your flask and water planted beds for free. Rain dims a campfire but it still gives shelter.'
    },
    refs:{'Story worlds':links.slice(0,worlds.length),'Survey worlds':links.slice(worlds.length)},
    source:'For protective gear, see Storm hazards. On survey worlds use the biome below the planet name on your chart.',
    related:['adventure-storms','adventure-climate','guide-landing-weather','guide-travel','guide-shelter','guide-nature']
  },...pages]
}
