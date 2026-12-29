import {fail} from './auth.js'

const unavailable=()=>fail(403,'You do not have access to this server.')
const stale=()=>fail(409,'This private server has moved. Reconnect to continue.')
const missing=()=>fail(404,'This server is unavailable. Refresh the list.')
const exists=()=>fail(409,'That name is taken or you already own a server.')

// The World 1 process owns private games. A new process opening a room
// replaces its writer id so a stale writer can never overwrite its saves.
export function privateDatabase(pool,transaction){
  async function add(db,id,user,{id:player,campaign}){
    await db.query(`insert into emberwake.private_members(room,account,id,campaign)
      values ($1,$2,$3,$4)`,[id,user,player,campaign])
  }
  return {
    async list(user){
      const {rows}=await pool.query(`
        select r.id,r.name,r.seed,r.mode,r.capacity,r.owner=$1 as owner,
          case when r.owner=$1 then json_agg(json_build_object('id',m.id,'name',p.name,'allowed',m.allowed)
            order by p.name) filter (where m.account<>r.owner) end as guests
        from emberwake.private_members me join emberwake.private_servers r on me.room=r.id
          join emberwake.private_members m on m.room=r.id
          join emberwake.pilots p on p.user_id=m.account
        where me.account=$1 and me.allowed and me.granted
        group by r.id order by r.owner=$1 desc,r.name`,[user])
      return rows
    },
    async directory(user,q,page){
      const {rows}=await pool.query(`select r.id,r.name,r.seed,r.mode,r.capacity,p.name as host
        from emberwake.private_servers r join emberwake.pilots p on p.user_id=r.owner
        left join emberwake.private_members m on m.room=r.id and m.account=$1
        where (m.id is null or (m.allowed and not m.granted)) and strpos(lower(r.name),lower($2))>0
        order by lower(r.name) limit 21 offset $3`,[user,q,page*20])
      return rows
    },
    async password(id){
      const {rows:[room]}=await pool.query('select password_hash from emberwake.private_servers where id=$1',[id])
      if(!room)missing()
      return room.password_hash
    },
    create({id,name,seed,owner,passwordHash,mode,capacity},member){
      return transaction(async db=>{
        const created=await db.query(`insert into emberwake.private_servers(id,name,seed,owner,password_hash,mode,capacity)
          values ($1,$2,$3,$4,$5,$6,$7) on conflict do nothing`,[id,name,seed,owner,passwordHash,mode,capacity])
        if(!created.rowCount)exists()
        await add(db,id,owner,member)
      })
    },
    accept(id,user,verifiedHash,makeMember){
      return transaction(async db=>{
        // An owner changing the password while scrypt runs invalidates this attempt.
        const {rows:[room]}=await db.query(`select seed from emberwake.private_servers
          where id=$1 and password_hash=$2 for update`,[id,verifiedHash])
        if(!room)unavailable()
        const {rows:[member]}=await db.query('select allowed from emberwake.private_members where room=$1 and account=$2',[id,user])
        if(!member)await add(db,id,user,makeMember(room.seed))
        else if(!member.allowed)unavailable()
        else await db.query('update emberwake.private_members set granted=true where room=$1 and account=$2',[id,user])
      })
    },
    changePassword(id,user,passwordHash){
      return transaction(async db=>{
        const result=await db.query(`update emberwake.private_servers
          set password_hash=$3 where id=$1 and owner=$2`,[id,user,passwordHash])
        if(!result.rowCount)unavailable()
        await db.query('update emberwake.private_members set granted=false where room=$1 and account<>$2',[id,user])
      })
    },
    async access(id,user,player,allowed){
      const result=await pool.query(`update emberwake.private_members set allowed=$4
        where room=$1 and account<>$2 and id=$3 and exists
          (select from emberwake.private_servers where id=$1 and owner=$2)
        returning account`,[id,user,player,allowed])
      if(!result.rowCount)unavailable()
      return result.rows[0].account
    },
    async member(id,user){
      const {rows:[pilot]}=await pool.query(`select m.id,p.name,m.campaign,r.name as "serverName",r.mode,r.capacity
        from emberwake.private_members m join emberwake.pilots p on p.user_id=m.account
        join emberwake.private_servers r on m.room=r.id
        where m.room=$1 and m.account=$2 and m.allowed and m.granted`,[id,user])
      if(!pilot)unavailable()
      return pilot
    },
    acquire(id,host){
      return transaction(async db=>{
        const {rows:[room]}=await db.query(`update emberwake.private_servers
          set host=$2 where id=$1 returning seed,state,links,capacity`,[id,host])
        if(!room)unavailable()
        const {rows:records}=await db.query(`select m.id,p.name from emberwake.private_members m
          join emberwake.pilots p on p.user_id=m.account where m.room=$1`,[id])
        return {...room,records}
      })
    },
    async save(id,host,field,data,player){
      const result=field==='campaign'?
        await pool.query(`update emberwake.private_members set campaign=$3
          where room=$1 and id=$4 and exists
          (select from emberwake.private_servers where id=$1 and host=$2 for update)`,[id,host,data,player]):
        await pool.query(field==='state'?
          'update emberwake.private_servers set state=$3 where id=$1 and host=$2':
          'update emberwake.private_servers set links=$3 where id=$1 and host=$2',[id,host,JSON.stringify(data)])
      if(!result.rowCount)stale()
    }
  }
}

// Used only by --online-local. Nothing in this store can reach official ranks.
export function privateMemory(){
  const rooms=new Map()
  const owned=(id,user)=>{
    const room=rooms.get(id)
    if(room?.owner!==user)unavailable()
    return room
  }
  const guest=(r,user)=>r.members.get(user)
  const roomInfo=({id,name,seed,mode,capacity})=>({id,name,seed,mode,capacity})
  return {
    async list(user){
      return [...rooms.values()].filter(r=>guest(r,user)?.allowed&&guest(r,user).granted).map(r=>({
        ...roomInfo(r),owner:r.owner===user,
        guests:r.owner===user?[...r.members].filter(([key])=>key!==user)
          .map(([,p])=>({id:p.id,name:p.name,allowed:p.allowed})):null
      }))
    },
    async directory(user,q,page){
      return [...rooms.values()].filter(r=>(!guest(r,user)||guest(r,user).allowed&&!guest(r,user).granted)&&
        r.name.toLowerCase().includes(q.toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name))
        .slice(page*20,page*20+21).map(r=>({...roomInfo(r),host:guest(r,r.owner).name}))
    },
    async password(id){return rooms.get(id)?.passwordHash??missing()},
    async create(room,member){
      if([...rooms.values()].some(r=>r.owner===room.owner||r.name.toLowerCase()===room.name.toLowerCase()))exists()
      rooms.set(room.id,{...room,links:[],members:new Map([[room.owner,member]])})
    },
    async accept(id,user,verifiedHash,makeMember){
      const r=rooms.get(id)
      if(r?.passwordHash!==verifiedHash)unavailable()
      if(!r.members.has(user))r.members.set(user,makeMember(r.seed))
      if(!guest(r,user).allowed)unavailable()
      guest(r,user).granted=true
    },
    async changePassword(id,user,passwordHash){
      const room=owned(id,user)
      room.passwordHash=passwordHash
      for(const [key,p] of room.members)if(key!==user)p.granted=false
    },
    async access(id,user,player,allowed){
      const room=owned(id,user)
      const entry=[...room.members].find(([key,p])=>key!==user&&p.id===player)
      if(!entry)unavailable()
      entry[1].allowed=allowed
      return entry[0]
    },
    async member(id,user){
      const r=rooms.get(id),pilot=r?.members.get(user)
      if(!pilot?.allowed||!pilot.granted)unavailable()
      return {...structuredClone(pilot),serverName:r.name,mode:r.mode,capacity:r.capacity}
    },
    async acquire(id,host){
      const room=rooms.get(id)
      room.host=host
      const {state,seed,links,capacity}=room
      return structuredClone({state,seed,capacity,links,
        records:[...room.members.values()].map(({id,name})=>({id,name}))})
    },
    async save(id,host,field,data,player){
      const room=rooms.get(id)
      if(room.host!==host)stale()
      const target=player?[...room.members.values()].find(p=>p.id===player):room
      target[field]=structuredClone(data)
    }
  }
}
