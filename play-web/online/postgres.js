// Private official-world persistence. Callers pass identities from verified
// auth tokens and server-generated host/session UUIDs, never client claims.
import { Pool } from 'pg';
import { loginStore } from './login-store.js';
import { newGame } from '../public/game.js';
import { validName } from './auth.js';
import { initialHero, lobbyProfile } from './pilot.js';
import { privateDatabase } from './private-database.js';
import { scoreMetric } from '../public/score-skills.js';
import { postgresProfiles } from './rankings.js';

function failure(status, message) {
  return Object.assign(new Error(message), { status });
}

function databaseError(error) {
  if (error.code === '23505') {
    if (error.constraint === 'pilots_user_id_key') return failure(409, 'This account already has a pilot.');
    return failure(409, error.constraint === 'pilots_unique_name'
      ? 'That pilot name is taken.' : 'This pilot is already playing.');
  }
  if (error.code === '23503') return failure(401, 'Account unavailable. Sign in again.');
  if (['23514', '22P02', '22003'].includes(error.code)) return failure(400, 'Invalid game data.');
  return error;
}

const lostLease = () => failure(409, 'This server no longer owns the world.');

// Only the pilot creation transaction may initialize a campaign. Concurrent
// requests are arbitrated by the unique account and case-insensitive name keys.
async function insertPilot(db, userId, name, hero) {
  const requested = typeof name === 'string' ? name.trim() : '';
  if (!validName(requested)) throw failure(400, 'Choose a pilot name of 2–20 characters.');
  const { rows: [{ id, seed }] } = await db.query(`
    insert into emberwake.pilots (user_id, name) values ($1, $2)
    returning id, (select seed from emberwake.settings) as seed`, [userId, requested]);
  const campaign = newGame(seed);
  if (hero) campaign.hero = hero;
  await db.query('insert into emberwake.campaigns (pilot_id, data) values ($1, $2)', [id, campaign]);
  return { id, name: requested, canRename: true, campaign };
}

export function postgresStore({ connectionString, ssl = { rejectUnauthorized: true } }) {
  // node-postgres URI parameters can replace the supplied TLS/CA settings.
  let url, host;
  try {
    url = new URL(connectionString);
    host = decodeURIComponent(url.hostname);
  } catch {
    // The native URL error includes the input, possibly a database password.
    throw new Error('Set EMBER_DATABASE_URL to a PostgreSQL URI.');
  }
  const local = host.startsWith('/') || ['localhost', '127.0.0.1', '[::1]'].includes(host);
  if (url.search || url.hash || !['postgresql:', 'postgres:'].includes(url.protocol)) {
    throw new Error('Use a PostgreSQL URI without query parameters.');
  }
  if (!(local && ssl === false) && ssl !== true && ssl?.rejectUnauthorized !== true) {
    throw new Error('A verified TLS connection is required for remote PostgreSQL.');
  }
  const pool = new Pool({ connectionString, ssl: host.startsWith('/') ? false : ssl, max: 5, connectionTimeoutMillis: 5000, statement_timeout: 8000, query_timeout: 10000 });
  pool.on('error', error => console.error('Idle database connection closed', error.code));
  const profiles = postgresProfiles(pool);

  // Every world mutation locks its row first. A new owner waits for any
  // in-flight checkpoint and a stale process cannot overwrite its successor.
  async function transaction(work) {
    const db = await pool.connect();
    let discard = false;
    try {
      await db.query('begin');
      const result = await work(db);
      await db.query('commit');
      return result;
    } catch (error) {
      try { await db.query('rollback'); } catch { discard = true; }
      throw databaseError(error);
    } finally {
      db.release(discard);
    }
  }

  async function lockWorld(db, worldId, owner) {
    const { rows } = await db.query(`
      select capacity from emberwake.worlds
      where id = $1 and host = $2 and enabled and lease_until > clock_timestamp()
      for update`, [worldId, owner]);
    if (!rows.length) throw lostLease();
    return rows[0].capacity;
  }

  return {
    logins: loginStore(pool),
    async safetyEvent(kind, subject, actor, reason) {
      await pool.query('insert into emberwake.safety_events (kind,subject,actor,reason) values ($1,$2,$3,$4)',[kind,subject,actor,reason]);
    },
    async muted(id) {
      return !!(await pool.query('select 1 from emberwake.chat_mutes where pilot_id=$1 and until_at>now()',[id])).rowCount;
    },
    async checkAccess() {
      // Check the connected role rather than inferring privileges from a pooler URI.
      const {rows:[row]} = await pool.query(`
        select current_user = 'emberwake_server' as game_role,
          has_column_privilege(current_user,'emberwake.worlds','host','UPDATE')
          and has_column_privilege(current_user,'emberwake.worlds','lease_until','UPDATE')
          and has_column_privilege(current_user,'emberwake.pilots','name','INSERT')
          and has_table_privilege(current_user,'emberwake.sessions','INSERT')
          and has_table_privilege(current_user,'emberwake.campaigns','UPDATE')
          and has_table_privilege(current_user,'emberwake.snapshots','UPDATE')
          and has_table_privilege(current_user,'emberwake.scores','UPDATE')
          and has_table_privilege(current_user,'emberwake.links','INSERT') as grants`)
      return row
    },

    async worlds() {
      const { rows } = await pool.query(`
        select w.id, g.seed, w.capacity,
          case when w.enabled and w.lease_until > now() then count(s.seat)::int else 0 end as online,
          (w.enabled and w.host is not null and w.lease_until > now()) as available
        from emberwake.worlds w cross join emberwake.settings g
        left join emberwake.sessions s on s.world_id = w.id and s.expires_at > now()
        where w.enabled group by w.id, g.seed order by w.id`);
      return rows;
    },

    async pilot(userId) {
      const { rows } = await pool.query('select name from emberwake.pilots where user_id = $1', [userId]);
      return rows[0] ?? null;
    },

    createPilot(userId, name, appearance) {
      return transaction(async db => {
        const pilot = await insertPilot(db, userId, name, initialHero(name, appearance));
        return lobbyProfile(pilot.name, pilot.campaign.hero);
      });
    },

    async lobbyPilot(userId) {
      const { rows: [pilot] } = await pool.query(`
        select p.name, c.data->'hero' as hero from emberwake.pilots p
        left join emberwake.campaigns c on c.pilot_id = p.id
        where p.user_id = $1`, [userId]);
      return pilot ? lobbyProfile(pilot.name, pilot.hero) : null;
    },

    async onlineFriends(userId) {
      const { rows } = await pool.query(`
        select p.name, w.id as world from emberwake.pilots me
        join emberwake.links a on a.source = me.id and a.kind = 'friend'
        join emberwake.links b on b.source = a.target and b.target = me.id and b.kind = 'friend'
        join emberwake.pilots p on p.id = a.target
        join emberwake.sessions s on s.pilot_id = p.id and s.expires_at > now()
        join emberwake.worlds w on w.id = s.world_id
        where me.user_id = $1 and w.enabled and w.host is not null and w.lease_until > now()
        order by w.id, lower(p.name)`, [userId]);
      return rows;
    },

    acquire(worldId, owner) {
      return transaction(async db => {
        const { rows } = await db.query(`
          update emberwake.worlds set host = $2, lease_until = clock_timestamp() + interval '30 seconds'
          where id = $1 and enabled and (host is null or lease_until <= clock_timestamp())
          returning capacity, (select seed from emberwake.settings) as seed`, [worldId, owner]);
        if (!rows.length) throw failure(409, 'World is offline or already hosted.');
        await db.query('delete from emberwake.sessions where world_id = $1', [worldId]);
        const snapshot = await db.query('select state from emberwake.snapshots where world_id = $1', [worldId]);
        const roster = await db.query(`
          select p.id, p.name from emberwake.scores s
          join emberwake.pilots p on p.id = s.pilot_id where s.world_id = $1`, [worldId]);
        return { ...rows[0], state: snapshot.rows[0]?.state ?? null, records: roster.rows };
      });
    },

    heartbeat(worldId, owner, sessions) {
      return transaction(async db => {
        const lease = await db.query(`
          update emberwake.worlds set lease_until = clock_timestamp() + interval '30 seconds'
          where id = $1 and host = $2 and enabled and lease_until > clock_timestamp()`, [worldId, owner]);
        if (!lease.rowCount) throw lostLease();
        const { rows } = await db.query(`
          update emberwake.sessions set expires_at = (select lease_until from emberwake.worlds where id = $1)
          where world_id = $1 and session_id = any($2::uuid[]) and expires_at > clock_timestamp()
          returning session_id`, [worldId, sessions]);
        await db.query('delete from emberwake.sessions where world_id = $1 and expires_at <= clock_timestamp()', [worldId]);
        return rows.map(row => row.session_id);
      });
    },

    join(worldId, owner, session, userId, name) {
      return transaction(async db => {
        const capacity = await lockWorld(db, worldId, owner);
        const profile = await db.query('select id, name, not renamed as "canRename" from emberwake.pilots where user_id = $1', [userId]);
        const pilot = profile.rows[0] ?? await insertPilot(db, userId, name);
        // Also reap this pilot's old session on a different (possibly dead)
        // host. Unique constraints arbitrate simultaneous cross-world joins.
        await db.query(`
          delete from emberwake.sessions where (world_id = $1 or pilot_id = $2)
            and expires_at <= clock_timestamp()`, [worldId, pilot.id]);
        const seat = await db.query(`
          insert into emberwake.sessions (world_id, pilot_id, session_id, seat, expires_at)
          select w.id, $2, $3, n, w.lease_until from emberwake.worlds w, generate_series(1, $4::int) n
          where w.id = $1 and w.lease_until > clock_timestamp()
            and not exists (select from emberwake.sessions s where s.world_id = w.id and s.seat = n)
          order by n limit 1`, [worldId, pilot.id, session, capacity]);
        if (!seat.rowCount) throw failure(409, 'No seat available. Choose another world.');
        if (pilot.campaign) return pilot;
        // Load returning pilots only after securing the seat, so an old
        // session cannot commit a later save between our read and claim.
        const save = await db.query('select data from emberwake.campaigns where pilot_id = $1', [pilot.id]);
        if (!save.rowCount) throw failure(409, 'Campaign missing. Contact support to restore your pilot.');
        return { ...pilot, campaign: save.rows[0].data };
      });
    },

    async links() {
      const { rows } = await pool.query(`
        select l.source, a.name as sender, l.target, b.name as recipient, l.kind
        from emberwake.links l join emberwake.pilots a on a.id=l.source join emberwake.pilots b on b.id=l.target`);
      return rows;
    },

    rename(session, name) {
      return transaction(async db => {
        const result = await db.query(`
          update emberwake.pilots p set name=$2, renamed=true
          from emberwake.sessions s join emberwake.worlds w on w.id=s.world_id
          where p.id=s.pilot_id and s.session_id=$1 and s.expires_at>clock_timestamp()
            and w.enabled and w.lease_until>clock_timestamp() and not p.renamed`, [session, name]);
        if (!result.rowCount) throw failure(409, 'Your name change is no longer available.');
      });
    },

    relate(session, target, forward, reverse) {
      return transaction(async db => {
        const { rows } = await db.query(`
          select s.pilot_id from emberwake.sessions s join emberwake.worlds w on w.id=s.world_id
          where s.session_id=$1 and s.expires_at>clock_timestamp() and w.enabled and w.lease_until>clock_timestamp()
          for update of s`, [session]);
        if (!rows.length) throw failure(409, 'This session has ended.');
        const source = rows[0].pilot_id;
        await db.query('delete from emberwake.links where (source=$1 and target=$2) or (source=$2 and target=$1)', [source, target]);
        const insert = (a, b, kind) => db.query('insert into emberwake.links(source,target,kind) values ($1,$2,$3)', [a,b,kind]);
        if (forward) await insert(source, target, forward);
        if (reverse) await insert(target, source, reverse);
      });
    },

    async score(worldId, id) {
      const {rows} = await pool.query(`
        select xp::float8, wins, clears, depth, level, rank from (
          select *, rank() over (order by xp desc)::int as rank
          from emberwake.scores where world_id=$1
        ) scores where pilot_id=$2`, [worldId,id]);
      return rows[0];
    },

    async saveCampaign(session, campaign) {
      // Lock the session so a disconnect/reconnect cannot race an old write.
      const result = await pool.query(`
        update emberwake.campaigns set data = $2::jsonb, updated_at = now()
        where pilot_id = (
          select s.pilot_id from emberwake.sessions s join emberwake.worlds w on w.id = s.world_id
          where s.session_id = $1 and s.expires_at > clock_timestamp() and w.enabled and w.lease_until > clock_timestamp()
          for update of s
        )`,
      [session, JSON.stringify(campaign)]).catch(error => { throw databaseError(error); });
      if (!result.rowCount) throw failure(409, 'This session has ended.');
    },

    async leave(session) {
      await pool.query('delete from emberwake.sessions where session_id = $1', [session]);
    },

    release(worldId, owner) {
      return transaction(async db => {
        const lease = await db.query(`
          update emberwake.worlds set host = null, lease_until = null
          where id = $1 and host = $2`, [worldId, owner]);
        if (lease.rowCount) await db.query('delete from emberwake.sessions where world_id = $1', [worldId]);
      });
    },

    checkpoint(worldId, owner, state, scores, transfers = []) {
      // Only server-computed Frontier totals enter this transaction. Ignore
      // orphaned historical pilots if an auth account has been deleted.
      return transaction(async db => {
        await lockWorld(db, worldId, owner);
        // A consignment moves goods between two saved inventories. Include
        // the pilot's debit/credit and the exchange ledger in one commit.
        for (const [key, campaign] of transfers) {
          const updated = await db.query(`
            update emberwake.campaigns set data = $3::jsonb, updated_at = now()
            where pilot_id = (
              select pilot_id from emberwake.sessions
              where world_id = $1 and session_id = $2 and expires_at > clock_timestamp()
              for update
            )`, [worldId, key, JSON.stringify(campaign)]);
          if (!updated.rowCount) throw failure(409, 'Exchange session expired.');
        }
        await db.query(`
          insert into emberwake.snapshots (world_id, state) values ($1, $2::jsonb)
          on conflict (world_id) do update set state = excluded.state, updated_at = now()`,
        [worldId, JSON.stringify(state)]);
        await db.query(`
          insert into emberwake.scores as s (world_id, pilot_id, xp, wins, clears, depth, level)
          select $1, r.id, r.xp, r.wins, r.clears, r.depth, r.level
          from jsonb_to_recordset($2::jsonb) as r(id text, xp bigint, wins integer, clears integer, depth integer, level integer)
          join emberwake.pilots p on p.id = r.id
          on conflict (world_id, pilot_id) do update
          set xp = excluded.xp, wins = excluded.wins, clears = excluded.clears, depth = excluded.depth, level = excluded.level
          where (s.xp, s.wins, s.clears, s.depth, s.level) is distinct from
                (excluded.xp, excluded.wins, excluded.clears, excluded.depth, excluded.level)`,
        [worldId, JSON.stringify(scores)]);
      });
    },

    rankedPilot: profiles.rankedPilot,
    async highscores(metric, worldId = null, limit = 50, offset = 0) {
      const adventure = scoreMetric(metric);
      if ((!adventure && !['xp', 'wins', 'clears', 'depth', 'duels'].includes(metric)) ||
          (worldId !== null && (!Number.isInteger(worldId) || worldId < 1 || worldId > 10)) ||
          !Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0) {
        throw failure(400, 'Invalid leaderboard query.');
      }
      if (adventure) return profiles.highscores(metric, worldId, limit, offset);
      if (metric === 'duels') {
        // Only the simulation writes these counters. Never use campaign
        // JSON for ranks or return opponent IDs or practice cooldowns.
        const { rows } = await pool.query(`
          with totals as (
            select p.name, sum((d.value->>'duels')::int)::int as duels,
                   sum((d.value->>'losses')::int)::int as losses,
                   sum((d.value->>'draws')::int)::int as draws
            from emberwake.snapshots s join emberwake.worlds w on w.id=s.world_id and w.enabled
            cross join lateral jsonb_each(s.state->'duels') d
            join emberwake.pilots p on p.id=d.key
            where ($1::smallint is null or s.world_id=$1) group by p.id
          )
          select rank() over (order by duels desc)::int as rank, *
          from totals order by duels desc, lower(name) limit $2 offset $3`, [worldId, limit, offset]);
        return rows;
      }
      const { rows } = await pool.query(`
        with totals as (
          select p.name, sum(s.xp) as xp, sum(s.wins) as wins, sum(s.clears) as clears,
                 max(s.depth) as depth, max(s.level) as level
          from emberwake.scores s join emberwake.pilots p on p.id = s.pilot_id
          join emberwake.worlds w on w.id=s.world_id and w.enabled
          where ($1::smallint is null or s.world_id = $1) group by p.id
        )
        select rank() over (order by ${metric} desc)::int as rank, *
        from totals order by ${metric} desc, lower(name) limit $2 offset $3`, [worldId, limit, offset]);
      // PostgreSQL returns sums of integers as bigint/numeric strings.
      return rows.map(r => ({ ...r, xp: Number(r.xp), wins: Number(r.wins), clears: Number(r.clears) }));
    },

    privateRooms: privateDatabase(pool, transaction),
    close: () => pool.end()
  };
}
