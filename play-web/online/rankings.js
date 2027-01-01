import {scoreSkills,skillName} from '../public/score-skills.js'
import {points} from '../public/professions.js'
import {skillLevel,currentSkillXP} from '../public/progression.js'
import {acts,campaign} from '../public/kingdoms.js'
import {guildQuests} from '../public/guild-data.js'
import {stories} from '../public/lodge-data.js'

const count=(value,max=2147483647)=>Number.isSafeInteger(value)&&value>0?Math.min(value,max):0
const names=new Intl.Collator('en',{sensitivity:'base'})
const skillsById=scoreSkills.map(id=>({id,name:skillName(id)}))

export function skillSummary(s){
  return skillsById.map(({id,name})=>{
    const xp=currentSkillXP(points(s,id),s.xpCurve)
    return {id,name,level:skillLevel(xp),xp}
  })
}

// Construct the complete allowlist here. Never pass through arbitrary saved
// strings, IDs, avatar data, decisions, contacts, inventories or coordinates.
export function publicProgress(s){
  const skills=skillSummary(s)
  const total=skills.reduce((sum,t)=>sum+t.level,0)
  const chapter=count(s.journey?.step,campaign.length)
  const next=campaign[chapter]
  const story=next?{act:acts[next.act][0],chapter:next.name}:null
  const guild=guildQuests.filter(q=>s.guild?.[q.id]?.done===true).length
  const errands=[0,1,2,3].filter(i=>s.progress?.[i]?.job?.done===true).length
  const royal=Number(s.crown?.stage===8)
  const legends=stories.filter(({id})=>s.ledger?.stories?.[id]?.done===true).length
  const quests=chapter+guild+errands+royal+legends+count(s.raidClears,80)
  const commissions=Array.isArray(s.journey?.orders?.steps)?
    s.journey.orders.steps.slice(0,25).reduce((sum,v)=>sum+count(v,5),0):0
  return {skills,total,quests,guild,errands,royal,legends,commissions,chapter,chapters:campaign.length,story,
    kills:count(s.kills),bosses:count(s.ledger?.bossKills),hunts:count(s.ledger?.completed)}
}

// Stable score sorting preserves the same alphabetical tiebreak across
// boards. Cache only an ordered reference and a rank per pilot, independent
// of how many pages are requested. Build response objects for one page.
export function adventureBoards(profiles){
  const ordered=profiles.slice().sort((a,b)=>names.compare(a.name,b.name))
  const boards=new Map()
  return (metric,world,limit,offset)=>{
    const key=metric+'/'+world
    const skill=metric.startsWith('skill-')?scoreSkills.indexOf(metric.slice(6)):-1
    if(!boards.has(key)){
      const score=skill<0?p=>p.progress[metric]:p=>p.progress.skills[skill].xp
      const rows=world?ordered.filter(p=>p.worlds.includes(world)):ordered.slice()
      rows.sort((a,b)=>score(b)-score(a))
      const ranks=new Uint32Array(rows.length)
      for(let i=0;i<rows.length;i++)ranks[i]=i&&score(rows[i])===score(rows[i-1])?ranks[i-1]:i+1
      if(boards.size>=12)boards.delete(boards.keys().next().value)
      boards.set(key,{rows,ranks})
    }
    const {rows,ranks}=boards.get(key)
    return rows.slice(offset,offset+limit).map(({name,progress:p},i)=>{
      const row={rank:ranks[offset+i],name,total:p.total,quests:p.quests,bosses:p.bosses,kills:p.kills}
      if(skill>=0){
        row.level=p.skills[skill].level
        row[metric]=p.skills[skill].xp
      }
      return row
    })
  }
}

export function findRankedPilot(profiles,name){
  const pilot=profiles.find(p=>p.name.toLowerCase()===name.toLowerCase())
  return pilot?{name:pilot.name,...pilot.progress}:null
}

const projection=`
        select c.pilot_id, p.name, d."xpCurve", d."raidClears", d.skill, d.mastery, d.professions, d.guild, d.kills,
          jsonb_build_object('xp',d.fishing->'xp','cooking',d.fishing->'cooking') as fishing,
          jsonb_build_object('step',d.journey->'step','orders',jsonb_build_object('steps',d.journey#>'{orders,steps}')) as journey,
          jsonb_build_object('stage',d.crown->'stage') as crown,
          jsonb_build_object('bossKills',d.ledger->'bossKills','stories',d.ledger->'stories','completed',d.ledger->'completed') as ledger,
          jsonb_build_array(d.progress->0->'job',d.progress->1->'job',d.progress->2->'job',d.progress->3->'job') as jobs
        from emberwake.campaigns c join emberwake.pilots p on p.id=c.pilot_id
        cross join lateral jsonb_to_record(c.data) as d("xpCurve" integer,"raidClears" integer,skill jsonb,mastery jsonb,professions jsonb,guild jsonb,
          kills jsonb,fishing jsonb,journey jsonb,crown jsonb,ledger jsonb,progress jsonb)`

function summary(s){
  s.progress=s.jobs.map(job=>({job}))
  return publicProgress(s)
}

// One shared read for all skills and every page. Refresh only changed
// saves, in batches. Keep public summaries only, never raw campaign data.
export function postgresProfiles(pool){
  let saved=new Map(),pending,expires=0,page,byName
  async function refresh(){
    const {rows}=await pool.query(`
      select p.id,p.name,c.updated_at::text as stamp,array_agg(s.world_id::int order by s.world_id) as worlds
      from emberwake.scores s join emberwake.worlds w on w.id=s.world_id and w.enabled
      join emberwake.pilots p on p.id=s.pilot_id join emberwake.campaigns c on c.pilot_id=p.id
      group by p.id,c.updated_at`)
    const next=new Map(),changed=[]
    let reorder=!page||rows.length!==saved.size
    for(const row of rows){
      const old=saved.get(row.id)
      if(old?.stamp===row.stamp&&old.progress){
        row.progress=old.progress
        if(row.name!==old.name||row.worlds.join()!==old.worlds.join())reorder=true
      }else changed.push(row.id)
      next.set(row.id,row)
    }
    for(let i=0;i<changed.length;i+=200){
      const batch=await pool.query(projection+' where c.pilot_id=any($1::text[])',[changed.slice(i,i+200)])
      for(const s of batch.rows)next.get(s.pilot_id).progress=summary(s)
    }
    if(changed.length||reorder){
      const pilots=rows.filter(r=>r.progress)
      page=adventureBoards(pilots)
      byName=new Map(pilots.map(r=>[r.name.toLowerCase(),r]))
      saved=next
    }
    expires=Date.now()+5000
  }
  return {
    async highscores(...args){
      if(Date.now()>=expires){
        pending??=refresh().finally(()=>{pending=null})
        await pending
      }
      return page(...args)
    },
    async rankedPilot(name){
      if(Date.now()<expires){
        const row=byName.get(name.toLowerCase())
        return row?{name:row.name,...row.progress}:null
      }
      // Opening one profile from the default XP board should never
      // force a cold read of the entire campaign roster.
      const {rows:[row]}=await pool.query(projection+`
        where lower(p.name)=lower($1) and exists(
          select 1 from emberwake.scores s join emberwake.worlds w on w.id=s.world_id
          where w.enabled and s.pilot_id=p.id)`,[name])
      return row?{name:row.name,...summary(row)}:null
    }
  }
}
