// One private lobby per leader. The host owns all random draws, clocks and
// turn counters. Only completed score rows are persisted across host restarts.
import {beginTrial,tickTrial,trialInput,trialById,rankTrials} from './trials.js'

const reject=(status,message)=>{throw Object.assign(Error(message),{status})}
const friend=(a,b)=>a.id===b.id||(a.friends.includes(b.id)&&b.friends.includes(a.id))
const partySize=4
export function createTrialHost({now,code,records,hidden,save,scores=[]}){
  const seats=new Map()
  const pilots=room=>room.ids.map(id=>records.get(id))
  function finish(room){
    const {run,ids}=room
    if(!run?.result||room.finished)return
    room.finished=true
    if(!run.cleared)return
    const crew=[...ids].sort()
    const prior=scores.findIndex(row=>row.mode===run.mode&&row.ids.join(',')===crew.join(','))
    const row={mode:run.mode,ids:crew,score:run.score,cleared:run.cleared}
    if(prior>=0&&rankTrials(row,scores[prior])>=0)return
    if(prior>=0)scores.splice(prior,1)
    scores.push(row)
    scores.sort(rankTrials)
    // Retain enough entries per category to show a full board after filtering.
    let count=0
    scores=scores.filter(r=>r.mode!==row.mode||(r.ids.length===1)!==(crew.length===1)||++count<=100)
    save(scores)
  }
  function leave(id){
    const room=seats.get(id)
    if(!room)return
    seats.delete(id)
    if(room.run){
      if(!room.run.result)room.run.result='Party disbanded'
      finish(room)
    }else if(room.ids[0]===id){
      for(const pilot of room.ids)seats.delete(pilot)
    }else room.ids=room.ids.filter(i=>i!==id)
  }
  function view(room,p,t){
    const {mode,key,run}=room,index=room.ids.indexOf(p.id)
    const names=pilots(room).map(q=>hidden(p,q)?'Pilot':q.name)
    const result={mode,key,names,index}
    if(run)result.run={...run,players:run.players.map((player,i)=>{
      if(i!==index)return {points:player.points,progress:player.progress}
      const copy={...player}
      if(copy.recipe&&(t<run.start||t>=run.open))copy.recipe=copy.recipe.slice(0,player.progress)
      return copy
    })}
    return result
  }
  function handle(p,data){
    const t=now()
    for(const [id,room] of seats){
      if(t-room.seen[id]>10000)leave(id)
    }
    const action=data.action??'poll'
    let room=seats.get(p.id)
    if(room&&action!=='poll'&&data.key!==room.key)reject(409,'This run has ended.')
    if(action==='leave'){leave(p.id);room=null}
    if(room){
      room.seen[p.id]=t
      if(action==='start'){
        if(room.run||p.id!==room.ids[0]||room.ids.length<2)reject(409,'Wait for at least one friend to join.')
        room.run=beginTrial(room.mode,room.ids.length,t)
      }
      if(room.run){
        tickTrial(room.run,t)
        if(action==='play')trialInput(room.run,room.ids.indexOf(p.id),data.turn,data.button,t)
        if(action==='retire'&&!room.run.result)room.run.result='Retired'
        finish(room)
      }
    }else if(action==='host'||action==='solo'){
      if(!trialById(data.mode))reject(400,'Unknown trial.')
      room={key:code(),mode:data.mode,ids:[p.id],seen:{[p.id]:t}}
      if(action==='solo')room.run=beginTrial(room.mode,1,t)
      seats.set(p.id,room)
    }else if(action==='join'){
      room=seats.get(data.host)
      if(!room||room.ids[0]!==data.host||room.run||room.ids.length>=partySize)reject(409,'No room in that party.')
      if(!pilots(room).every(q=>friend(q,p)))reject(403,'Become friends with everyone before joining.')
      room.ids.push(p.id)
      room.seen[p.id]=t
      seats.set(p.id,room)
    }else if(action!=='poll'&&action!=='leave')reject(409,'The room closed. Choose a new run.')
    if(room)return {time:t,room:view(room,p,t)}
    const lobbies=[]
    for(const [host,r] of seats){
      if(r.run||r.ids[0]!==host||r.ids.length>=partySize||!pilots(r).every(q=>friend(q,p)))continue
      lobbies.push({host,name:records.get(host).name,count:r.ids.length,mode:r.mode})
    }
    const counts={}
    const board=scores.flatMap(row=>{
      if(row.ids.some(id=>!records.has(id)||hidden(p,records.get(id))))return []
      const category=row.mode+(row.ids.length===1?'Solo':'Party')
      counts[category]=(counts[category]||0)+1
      if(counts[category]>10)return []
      return [{mode:row.mode,score:row.score,cleared:row.cleared,
        mine:row.ids.includes(p.id),names:row.ids.map(id=>records.get(id).name)}]
    })
    return {time:t,lobbies,board}
  }
  return {handle,leave,active:id=>seats.has(id)}
}
