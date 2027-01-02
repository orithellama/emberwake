import {scoreSkills} from '../public/score-skills.js'
import {points,train} from '../public/professions.js'
import {maxMana} from '../public/gear.js'
import {skillThreshold} from '../public/progression.js'
import {resumeIsland,resolveLesson,tickMs} from '../public/island-rules.js'

// One server-owned campaign checkpoint contains both the graduation flag
// and the grant. Retrying a failed write starts from the previous task.
export function islandCourse(campaign,clock=()=>performance.now()){
  let progress=resumeIsland(campaign.island),since=clock()
  return {
    get progress(){return progress},
    async act(command,save,prepare){
      if(progress.complete)return {ok:false,message:'Already on the mainland.'}
      const now=clock(),elapsed=Math.min(5500,now-since)
      const answer=resolveLesson(progress,command,elapsed)
      if(!answer.ok)return {...answer,progress}
      const consumed=command.frames.length*tickMs
      if(!answer.checkpoint){
        progress=answer.progress
        since=now-elapsed+consumed
        return answer
      }
      const next={...campaign,island:answer.progress}
      let ready
      if(next.island.complete){
        ready=prepare(structuredClone(next))
        const s=ready.state
        for(const id of scoreSkills){
          const missing=skillThreshold(2)-points(s,id)
          if(missing>0)train(s,id,missing)
        }
        s.level=Math.max(2,s.level)
        s.bag.coin=Math.max(100,s.bag.coin)
        s.hp=ready.game.max
        s.adventure.mana=maxMana(s)
      }
      await save(ready?structuredClone(ready.checkpoint()):next)
      progress=next.island
      since=now-elapsed+consumed
      return {...answer,ready}
    }
  }
}
