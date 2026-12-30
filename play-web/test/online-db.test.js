import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from 'pg';
import { postgresStore } from '../online/postgres.js';
import { memoryStore } from '../online/memory.js';
import { hostWorlds } from '../online/worlds.js';
import { startOnline, visitorIP } from '../online/server.js';
import { Game, newGame } from '../public/game.js';
import { adjustStack } from '../public/pack.js';
import { equip } from '../public/gear.js';

test('visitor limits use the trusted header for the active proxy only', () => {
  const req = { socket: { remoteAddress: '127.0.0.1' }, headers: {
    'fly-client-ip': '2001:db8::1', 'x-forwarded-for': '192.0.2.3', 'cf-connecting-ip': '192.0.2.8'
  } };
  assert.equal(visitorIP(req, { local: true }), '127.0.0.1');
  assert.equal(visitorIP(req, { fly: true }), '2001:db8::1');
  assert.equal(visitorIP(req, {}), '192.0.2.3');
  req.headers['fly-client-ip'] = 'client, 192.0.2.3';
  assert.equal(visitorIP(req, { fly: true }), '127.0.0.1');
  delete req.headers['fly-client-ip'];
  assert.equal(visitorIP(req, { fly: true }), '127.0.0.1');
});

test('world ID configuration rejects typos and duplicate hosts before acquiring any lease', async () => {
  for (const value of ['', '0', '11', '1, 1', '1,', '1-10', '1.0']) {
    await assert.rejects(startOnline({ local: true, env: { EMBER_WORLDS: value } }), /EMBER_WORLDS/);
  }
});

test('official database rejects remote plaintext and URI TLS overrides', () => {
  const connectionString = 'postgresql://emberwake_server@example.com/postgres';
  assert.throws(() => postgresStore({ connectionString, ssl: false }), /TLS/);
  assert.throws(() => postgresStore({ connectionString, ssl: 'no-verify' }), /TLS/);
  assert.throws(() => postgresStore({ connectionString, ssl: { rejectUnauthorized: false } }), /TLS/);
  assert.throws(() => postgresStore({ connectionString: connectionString + '?sslmode=disable' }), /URI/);
  assert.throws(() => postgresStore({ connectionString: 'bad credentials' }), /EMBER_DATABASE_URL/);
});

async function exerciseLobby(store, user, other) {
  const hero = { dye: 5, mask: 4, eyes: 5 };
  assert.equal(await store.lobbyPilot(user), null);
  for (const bad of [{ dye: 6 }, { mask: 5 }, { eyes: 6 }, { dye: -1 }, { mask: 0.5 }, { eyes: '1' }]) {
    await assert.rejects(store.createPilot(user, 'Juniper', { ...hero, ...bad }), { status: 400 });
  }
  await assert.rejects(store.createPilot(user, '<bad>', hero), { status: 400 });
  const attempts = await Promise.allSettled(['Juniper', 'Laurel'].map(name =>
    store.createPilot(user, name, { ...hero, level: 99, path: 3, title: 1, bag: { coin: 9999 } })));
  assert.equal(attempts.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(attempts.find(r => r.status === 'rejected').reason.status, 409);
  const profile = attempts.find(r => r.status === 'fulfilled').value;
  assert.deepEqual(profile, { name: profile.name, hero });
  assert.deepEqual(await store.lobbyPilot(user), profile);
  await assert.rejects(store.createPilot(other, profile.name.toLowerCase(), hero), { status: 409 });
  assert.equal(await store.lobbyPilot(other), null);
  await store.createPilot(other, 'Willow', hero);

  const host = randomUUID(), host2 = randomUUID(), a = randomUUID(), b = randomUUID();
  await store.acquire(1, host);
  await store.acquire(2, host2);
  try {
    assert.deepEqual((await store.worlds()).map(w => w.online), [0, 0]);
    const me = await store.join(1, host, a, user);
    const friend = await store.join(2, host2, b, other);
    assert.deepEqual(me.campaign, { ...newGame(413), hero: { ...hero, name: profile.name, title: 0, path: 0, cape: 0 } });
    await store.relate(a, friend.id, 'request', null);
    assert.deepEqual(await store.onlineFriends(user), []);
    await store.relate(a, friend.id, 'friend', null);
    assert.deepEqual(await store.onlineFriends(user), []);
    await store.relate(b, me.id, 'friend', 'friend');
    assert.deepEqual(await store.onlineFriends(user), [{ name: 'Willow', world: 2 }]);
    await store.relate(b, me.id, 'block', null);
    assert.deepEqual(await store.onlineFriends(user), []);
    assert.deepEqual(await store.onlineFriends(other), []);
    await store.relate(b, me.id, 'friend', 'friend');
    await store.rename(b, 'Willow Two');
    me.campaign.hero.dye = 2;
    me.campaign.bag.coin = 31;
    await store.saveCampaign(a, me.campaign);
    await store.leave(a);
    assert.deepEqual(await store.onlineFriends(other), []);
    assert.deepEqual(await store.onlineFriends(user), [{ name: 'Willow Two', world: 2 }]);
    assert.deepEqual(await store.lobbyPilot(user), { name: profile.name, hero: { ...hero, dye: 2 } });
    await assert.rejects(store.createPilot(user, 'Reset', hero), { status: 409 });
    const returning = await store.join(2, host2, randomUUID(), user);
    assert.equal(returning.id, me.id);
    assert.deepEqual(returning.campaign, me.campaign);
    await store.leave(b);
    assert.deepEqual(await store.onlineFriends(user), []);
  } finally {
    await store.release(1, host);
    await store.release(2, host2);
  }
}

test('loopback lobby keeps a single character and shows mutual friends in active worlds', async () => {
  await exerciseLobby(memoryStore([1, 2]), randomUUID(), randomUUID());
});

// Run with PG_BIN=/path/to/postgresql/bin node --test test/online-db.test.js.
// No existing DB or environment connection URI is ever used. trust is only
// enabled on a private Unix socket owned by this test. TCP is disabled.
const bin = process.env.PG_BIN;
test('official worlds on disposable PostgreSQL', { skip: !bin && 'Set PG_BIN to run PostgreSQL integration tests' }, async t => {
  const dir = mkdtempSync('/tmp/emberwake-db-');
  const data = join(dir, 'data');
  const run = (name, ...args) => execFileSync(join(bin, name), ['-D', data, ...args], { stdio: 'pipe' });
  const uri = user => 'postgresql://' + user + '@' + encodeURIComponent(dir) + ':5432/postgres';
  const db = new Client({ connectionString: uri('postgres'), ssl: false });
  const store = postgresStore({ connectionString: uri('emberwake_server'), ssl: false });
  let started = false;
  t.after(async () => {
    try {
      await Promise.all([db.end(), store.close()]);
    } finally {
      if (started) run('pg_ctl', '-m', 'fast', '-w', 'stop');
      rmSync(dir, { recursive: true });
    }
  });
  run('initdb', '--auth-local=trust', '--auth-host=reject', '--no-locale', '--encoding=UTF8', '-U', 'postgres');
  run('pg_ctl', '-o', "-h '' -k " + dir + ' -p 5432 -F', '-l', join(dir, 'log'), '-w', 'start');
  started = true;
  await db.connect();
  await db.query(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users select gen_random_uuid() from generate_series(1, 105)`);
  const users = (await db.query('select id from auth.users')).rows.map(r => r.id);
  const sql = readFileSync(new URL('../supabase/migrations/002_emberwake_online.sql', import.meta.url), 'utf8');
  const installed = (await db.query(sql)).at(-1).rows;
  const host = randomUUID(), host2 = randomUUID(), session = randomUUID();
  let pilot;

  await t.test('installation provisions World 1 alone and reports its status and permissions', async () => {
    assert.deepEqual(installed, [{
      world: 1, seed: 413, capacity: 100, status: 'offline', active_players: '0',
      ranked_pilots: '0', last_frontier_save: null, total_pilots: '0', total_campaigns: '0',
      game_tables: '8', tables_with_rls: '8', admin_views: '8', browser_access: false
    }]);
    await store.acquire(1, host);
    assert.deepEqual(await store.checkAccess(), {game_role:true,grants:true});
    assert.deepEqual(await store.worlds(), [{ id: 1, seed: 413, capacity: 100, online: 0, available: true }]);
    await assert.rejects(store.acquire(2, host2), { status: 409 });
    await store.release(1, host);
  });

  // Expansion is opt-in. A schema rerun must keep any live extra worlds.
  await db.query('insert into emberwake.worlds(id) values (2)');
  await t.test('lobby creation is atomic without an active host and follows the account across worlds', async () => {
    const user = randomUUID(), other = randomUUID();
    await db.query('insert into auth.users values ($1), ($2)', [user, other]);
    try {
      await exerciseLobby(store, user, other);
      await store.acquire(2, host2);
      await store.join(2, host2, session, other);
      assert.deepEqual(await store.onlineFriends(user), [{ name: 'Willow Two', world: 2 }]);
      await db.query('update emberwake.worlds set enabled=false where id=2');
      assert.deepEqual(await store.onlineFriends(user), []);
      await db.query('update emberwake.worlds set enabled=true where id=2');
      await db.query('update emberwake.sessions set expires_at=now() where session_id=$1', [session]);
      assert.deepEqual(await store.onlineFriends(user), []);
      await store.join(2, host2, randomUUID(), other);
      await db.query('update emberwake.worlds set lease_until=now() where id=2');
      assert.deepEqual(await store.onlineFriends(user), []);
    } finally {
      await store.release(2, host2);
      await db.query('delete from auth.users where id in ($1,$2)', [user, other]);
    }
  });
  await t.test('first join commits the campaign before play and broken saves are never replaced', async () => {
    const user = randomUUID();
    await db.query('insert into auth.users values ($1)', [user]);
    const hosted = await hostWorlds({ store, ids: [1, 2], onFault: (_id, error) => assert.fail(error) });
    try {
      const join = id => hosted.worlds.get(id).join(user, 'Blue', () => {});
      const first = await join(2);
      const { id, campaign } = first.welcome;
      assert.deepEqual(campaign, newGame(413));
      await db.query(sql);
      assert.equal((await store.worlds())[1].online, 1);
      await assert.rejects(join(1), { status: 409 });
      await first.leave();
      const back = await join(1);
      assert.equal(back.welcome.id, id);
      assert.deepEqual(back.welcome.campaign, campaign);
      await back.leave();
      const broken = { ...campaign, journey: undefined, level: 10 };
      await db.query('update emberwake.campaigns set data = $1 where pilot_id = $2', [broken, id]);
      await assert.rejects(join(2), { status: 409 });
      assert.equal((await store.worlds())[1].online, 0);
      const result = await db.query('delete from emberwake.campaigns where pilot_id = $1 returning data', [id]);
      assert.deepEqual(result.rows[0].data, JSON.parse(JSON.stringify(broken)));
      await assert.rejects(join(1), { status: 409 });
      assert.equal((await store.worlds())[0].online, 0);
      assert.equal((await db.query('select * from emberwake.campaigns where pilot_id = $1', [id])).rowCount, 0);
    } finally {
      await hosted.close();
      await db.query('delete from auth.users where id = $1', [user]);
    }
  });
  await t.test('world hosts restore town activity after restart and carry the named campaign across worlds', async () => {
    const account = randomUUID();
    await db.query('insert into auth.users values ($1)', [account]);
    const start = () => hostWorlds({ store, ids: [1, 2], onFault: (_id, error) => assert.fail(error) });
    const game = new Game(newGame(413));
    const s = game.s;
    for (const item of ['gear:0', 'gear:4', 'fish:2', 'metal:0', 'meal:0', 'resin', 'cowhide']) {
      assert.equal(adjustStack(s, item, 3), true);
    }
    assert.equal(equip(game, 0), true);
    s.drops.resinDry = 4;
    s.money.bloom = 127;
    s.pack.locker['gear:2'] = 5;
    s.skill.wood = 192;
    s.fishing.xp = 48;
    s.mastery.staff = 48 * 98 ** 2;
    s.guild.hide = { step: 1, count: 2, done: false };
    s.journey.orders.active = 0;
    s.journey.orders.done = 1;
    s.journey.step = 3;
    s.court.records[2].step = 1;
    const campaign = JSON.parse(JSON.stringify(s));
    let hosted = await start();
    try {
      const play = await hosted.worlds.get(1).join(account, 'Piper', () => {});
      assert.equal(play.welcome.seed, 413);
      await assert.rejects(play.rpc({ op: 'save', campaign }), { status: 400 });
      // Seed an existing campaign via the trusted database fixture.
      await db.query('update emberwake.campaigns set data = $1 where pilot_id = $2', [campaign, play.welcome.id]);
      const initial = await play.rpc({ op: 'frontier' });
      assert.equal(initial.zone, 'village');
      await play.rpc({ op: 'frontier', command: { kind: 'found', name: 'River Birds', sequence: 1 } });
      const raid = await play.rpc({ op: 'frontier', command: { kind: 'travel', zone: 'raid', sequence: 2 } });
      assert.equal(raid.zone, 'raid');
      await play.leave();
    } finally {
      await hosted.close();
    }
    const inventory = (await db.query('select * from emberwake.campaign_inventory')).rows;
    const items = Object.fromEntries(inventory.map(r => [r.location + '/' + r.item, Number(r.quantity)]));
    assert.equal(items['bag/coin'], 24);
    assert.equal(items['bag/gear:0'], 2);
    assert.equal(items['bank/gear:2'], 5);
    assert.equal(items['wallet/bloom'], 127);
    assert.equal(items['drops/resinDry'], undefined);
    assert.equal(items['bag/ore'], undefined);
    for (const key of ['drops/resin', 'stock/metal:0', 'fish/fish:2', 'meal/meal:0', 'workshop/cowhide']) {
      assert.equal(items[key], 3);
    }
    assert.deepEqual((await db.query('select gear_id, owned, equipped_slot, spares from emberwake.campaign_gear order by gear_id')).rows,
      [{ gear_id: '0', owned: '3', equipped_slot: 'sword', spares: '2' },
       { gear_id: '4', owned: '3', equipped_slot: null, spares: '3' }]);
    const skills = (await db.query('select * from emberwake.campaign_skills')).rows;
    assert.equal(skills.find(row => row.skill === 'woodcutting').level, 3);
    assert.equal(skills.find(row => row.skill === 'magic').level, 99);
    assert.equal(skills.find(row => row.skill === 'fishing').level, 2);
    assert.equal(skills.find(row => row.skill === 'smithing').level, 1);
    const quests = (await db.query('select * from emberwake.campaign_quests order by quest_type')).rows;
    assert.deepEqual(quests.map(r => [r.quest_type, r.quest_id, Number(r.step), Number(r.progress)]), [
      ['court', '2', 1, 0], ['guild', 'hide', 1, 2], ['journey', 'main', 3, 0], ['order', '0', 0, 1]
    ]);
    assert.equal(quests[3].details.active, true);
    const guild = (await db.query('select * from emberwake.frontier_guilds')).rows[0];
    assert.equal(guild.name, 'River Birds');
    assert.equal(guild.leader_name, 'Piper');
    assert.equal(guild.member_count, 1);
    const ranked = (await db.query('select * from emberwake.frontier_pilots')).rows[0];
    assert.equal(ranked.guild_id, guild.guild_id);
    assert.equal(Number(ranked.hp), 80);
    assert.equal(Number(ranked.xp), 0);
    hosted = await start();
    try {
      const back = await hosted.worlds.get(1).join(account, null, () => {});
      assert.equal((await back.rpc({ op: 'frontier' })).me.sequence, 2);
      assert.equal((await store.highscores('xp', 1))[0].name, 'Piper');
      await back.leave();
      const next = await hosted.worlds.get(2).join(account, null, () => {});
      // Old saves may still have the offline default. The profile owns the name.
      assert.deepEqual(next.welcome.campaign, { ...campaign, hero: { ...campaign.hero, name: 'Piper' } });
      assert.equal(next.welcome.id, back.welcome.id);
      assert.equal(next.welcome.seed, 413);
      await assert.rejects(next.rpc({ op: 'save', campaign: { ...campaign, pack: {} } }), { status: 400 });
      await assert.rejects(next.rpc({ op: 'save', campaign: { ...campaign, armory: null } }), { status: 400 });
      await assert.rejects(next.rpc({ op: 'save', campaign: { ...campaign, journey: { step: 0 } } }), { status: 400 });
      await assert.rejects(next.rpc({ op: 'save', campaign: newGame(413) }), { status: 400 });
      assert.deepEqual((await db.query('select data from emberwake.campaigns where pilot_id = $1', [next.welcome.id])).rows[0].data, campaign);
      assert.equal((await next.rpc({ op: 'frontier' })).me.sequence, 0);
      await next.leave();
    } finally {
      await hosted.close();
      await db.query('delete from auth.users where id = $1', [account]);
      await db.query('delete from emberwake.snapshots');
    }
  });

  await t.test('private tables and administrator views block client access', async () => {
    const worlds = await store.worlds();
    assert.deepEqual(worlds, Array.from({ length: 2 }, (_, i) => ({
      id: i + 1, seed: 413, capacity: 100, online: 0, available: false
    })));
    assert.equal((await db.query("select count(*)::int as count from pg_class where relnamespace = 'emberwake'::regnamespace and relrowsecurity")).rows[0].count, 8);
    const views = (await db.query(`select relname, reloptions from pg_class
      where relnamespace = 'emberwake'::regnamespace and relkind = 'v'`)).rows;
    assert.equal(views.length, 8);
    for (const view of views) assert.ok(view.reloptions.includes('security_invoker=true'));
    for (const role of ['anon', 'authenticated', 'service_role', 'emberwake_server']) {
      await db.query('set role ' + role);
      for (const view of views) {
        await assert.rejects(db.query('select * from emberwake.' + view.relname), { code: '42501' });
      }
      if (role !== 'emberwake_server') {
        await assert.rejects(db.query('select * from emberwake.sessions'), { code: '42501' });
        await assert.rejects(db.query('delete from emberwake.scores'), { code: '42501' });
      }
      await assert.rejects(db.query('update emberwake.worlds set capacity = 1'), { code: '42501' });
      await assert.rejects(db.query('update emberwake.settings set seed = 1'), { code: '42501' });
      await db.query('reset role');
    }
    assert.deepEqual(await store.acquire(1, host), { seed: 413, capacity: 100, state: null, records: [] });
    await assert.rejects(store.acquire(1, host2), { status: 409 });
    await store.acquire(2, host2);
    await assert.rejects(store.join(1, host2, session, users[0], 'Nia'), { status: 409 });
  });

  await t.test('single active account, unique names and immediate cross-world transfer', async () => {
    assert.equal(await store.pilot(users[0]), null);
    await assert.rejects(store.join(1, host, session, users[0], '<bad>'), { status: 400 });
    await assert.rejects(store.join(1, host, session, randomUUID(), 'Nia'), { status: 401 });
    pilot = await store.join(1, host, session, users[0], ' Nia ');
    assert.match(pilot.id, /^[0-9a-f]{32}$/);
    assert.notEqual(pilot.id, users[0].replaceAll('-', ''));
    assert.deepEqual(pilot.campaign, newGame(413));
    assert.deepEqual(await store.pilot(users[0]), { name: 'Nia' });
    await assert.rejects(store.join(2, host2, randomUUID(), users[0]), { status: 409 });
    await assert.rejects(store.join(2, host2, randomUUID(), users[1], 'nIA'), { status: 409 });
    const save = { ...pilot.campaign, xp: 49 };
    // A failed exchange must roll back the pilot write as well as the world.
    await store.checkpoint(1, host, { stock: 1 }, [], [[session, save]]);
    await assert.rejects(store.checkpoint(1, host, { stock: 0 }, [], [
      [session, { ...save, xp: 200 }], [randomUUID(), save]
    ]), { status: 409 });
    const savedStock = await db.query('select state from emberwake.snapshots where world_id = 1');
    assert.deepEqual(savedStock.rows[0].state, { stock: 1 });
    assert.deepEqual(await store.highscores('xp'), []);
    assert.deepEqual(await store.heartbeat(1, host, [session]), [session]);
    await store.leave(session);
    assert.deepEqual(await store.heartbeat(1, host, [session]), []);
    await assert.rejects(store.saveCampaign(session, {}), { status: 409 });
    const second = randomUUID();
    const other = await store.join(2, host2, second, users[0]);
    assert.deepEqual(other, { ...pilot, campaign: save });
    await store.saveCampaign(second, { ...save, level: 2, xp: 7 });
    await store.leave(second);
    const race = await Promise.allSettled([
      store.join(1, host, randomUUID(), users[0]), store.join(2, host2, randomUUID(), users[0])
    ]);
    assert.equal(race.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal(race.find(r => r.status === 'rejected').reason.status, 409);
    await db.query("update emberwake.sessions set expires_at = now() - interval '1 second'");
  });

  await t.test('links persist, names change once and old sessions cannot mutate profiles', async () => {
    const a = randomUUID(), b = randomUUID();
    const alice = await store.join(1,host,a,users[101],'Alice');
    const bob = await store.join(1,host,b,users[102],'Bob');
    assert.ok(alice.canRename);
    await store.relate(a,bob.id,'request',null);
    await store.relate(b,alice.id,'friend','friend');
    assert.equal((await store.links()).length,2);
    await store.relate(a,bob.id,'block',null);
    await assert.rejects(store.rename(a,'Bob'),{status:409});
    await store.rename(a,'Alicia');
    await assert.rejects(store.rename(a,'Cora'),{status:409});
    await store.leave(a);
    await assert.rejects(store.relate(a,bob.id,null,null),{status:409});
    const rows=await store.links();
    assert.deepEqual(rows,[{source:alice.id,target:bob.id,kind:'block',sender:'Alicia',recipient:'Bob'}]);
    assert.equal((await store.join(1,host,a,users[101])).canRename,false);
    await store.leave(a);
    await store.leave(b);
  });

  await t.test('stale seats are reusable, the 101st concurrent login is rejected', async () => {
    const joins = await Promise.allSettled(users.slice(0, 101).map((user, i) =>
      store.join(1, host, randomUUID(), user, 'Player ' + i)));
    assert.equal(joins.filter(r => r.status === 'fulfilled').length, 100);
    assert.equal(joins.find(r => r.status === 'rejected').reason.status, 409);
    assert.deepEqual((await store.worlds())[0], { id: 1, seed: 413, capacity: 100, online: 100, available: true });
    const stale = await db.query("update emberwake.sessions set expires_at = now() where seat = 10 returning session_id");
    assert.deepEqual(await store.heartbeat(1, host, [stale.rows[0].session_id]), []);
    assert.equal((await store.worlds())[0].online, 99);
    await store.join(1, host, randomUUID(), users[103], 'Replacement');
    assert.equal((await store.worlds())[0].online, 100);
    await store.release(1, host);
    assert.equal((await store.worlds())[0].online, 0);
    await store.acquire(1, host);
  });

  await t.test('rankings aggregate trusted results and snapshot writes roll back on error', async () => {
    const seat = randomUUID();
    const guest = await store.join(1, host, seat, users[104], 'Zed');
    const record = guest.campaign;
    record.skill.ore = 432;
    record.kills = 57;
    record.ledger = {bossKills: 6, stories: {lighthouse: {done: true}}};
    record.journey.step = 2;
    record.progress[0].job = {done: true};
    await store.saveCampaign(seat, record);
    const first = { id: pilot.id, xp: 12, level: 2, wins: 1, clears: 3, depth: 5 };
    const next = { id: guest.id, xp: 24, level: 4, wins: 3, clears: 1, depth: 2 };
    const state = { version: 1, people: { [pilot.id]: { level: 2 } } };
    await store.checkpoint(1, host, state, [first, next]);
    await store.checkpoint(1, host, state, [first, next]);
    await store.checkpoint(2, host2, {}, [{ ...first, xp: 20, level: 3, depth: 4 }]);
    await assert.rejects(store.checkpoint(1, host, {}, [{ ...first, xp: -1 }]), { status: 400 });
    assert.deepEqual(await store.highscores('xp', null, 1, 0), [
      { rank: 1, name: 'Nia', xp: 32, level: 3, wins: 2, clears: 6, depth: 5 }
    ]);
    assert.equal((await store.highscores('xp', 1))[0].name, 'Zed');
    assert.equal((await store.highscores('wins', null, 1, 1))[0].rank, 2);
    assert.equal((await store.highscores('clears'))[0].name, 'Nia');
    assert.equal((await store.highscores('depth'))[0].depth, 5);
    const cold = await store.rankedPilot('Zed');
    assert.deepEqual([cold.quests, cold.kills, cold.bosses], [4, 57, 6]);
    assert.equal(await store.rankedPilot('Alicia'), null);
    const mining = await store.highscores('skill-mining');
    assert.deepEqual([mining[0].name, mining[0].level, mining[0]['skill-mining']], ['Zed', 4, 432]);
    assert.deepEqual(await store.rankedPilot('zed'), cold);
    assert.equal(mining.filter(row => row.name === 'Nia').length, 1);
    const ranked = await store.rankedPilot('NIA');
    assert.equal(ranked.skills.length, 27);
    assert.equal(mining.find(row => row.name === 'Nia')['skill-mining'], ranked.skills.find(s => s.id === 'mining').xp);
    assert.equal((await store.highscores('total', 2))[0].total, ranked.total);
    assert.equal(await store.rankedPilot('Alicia'), null);
    await assert.rejects(store.highscores('bad'), { status: 400 });
    await store.release(1, host);
    await db.query(sql); // idempotent re-install even after checkpoints
    const restored = await store.acquire(1, host);
    assert.deepEqual(restored.state, state);
    assert.ok(restored.records.some(r => r.id === pilot.id && r.name === 'Nia'));
  });

  await t.test('expired hosts cannot renew, save or evict a replacement', async () => {
    const stale = randomUUID();
    await store.join(1, host, stale, users[0]);
    await db.query("update emberwake.worlds set lease_until = now() where id = 1");
    assert.equal((await store.worlds())[0].available, false);
    await assert.rejects(store.saveCampaign(stale, {}), { status: 409 });
    await assert.rejects(store.heartbeat(1, host, [stale]), { status: 409 });
    await store.acquire(1, host2);
    const live = randomUUID();
    await store.join(1, host2, live, users[0]);
    await assert.rejects(store.checkpoint(1, host, {}, []), { status: 409 });
    await store.release(1, host);
    await store.leave(stale);
    assert.equal((await store.worlds())[0].online, 1);
    await db.query('delete from auth.users where id = $1', [users[0]]);
    assert.deepEqual(await store.heartbeat(1, host2, [live]), []);
    assert.equal((await store.worlds())[0].online, 0);
    assert.equal(await store.pilot(users[0]), null);
    assert.equal((await store.highscores('xp')).length, 1);
  });
});
