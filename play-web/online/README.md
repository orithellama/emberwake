# Launch World 1

**[Play World 1](https://emberwake.world/) · [Highscores](https://emberwake.world/highscores) · [Wiki](https://wiki.emberwake.world/)**

World 1 uses seed **413** and accepts up to **100** simultaneous pilots. The official site runs online only. The title screen loads independently of the game engine. Choose **Play online**, sign in or register with your email, then create a courier if your account has none. The directory shows where your online friends are playing. Choose a world to load the game and claim a seat.

**One Supabase account owns one permanent courier.** Authenticated `POST /api/pilot` creates the pilot and a new campaign in the same transaction. Returning players skip this step. Players keep their own story, levels, equipment, inventory and settlements as they move between official worlds. They cannot restart, upload a save or occupy two worlds at once. If a campaign is missing or corrupt, the join fails. Restore it from a backup. Deleting an Auth user also deletes their pilot and campaign.

| Where | What goes there |
| --- | --- |
| Supabase | Paste [002_emberwake_online.sql](../supabase/migrations/002_emberwake_online.sql) once. Enable email login and connect an SMTP sender. |
| Fly.io | Run one always-on Node.js 24 Machine in Tokyo. Fly Proxy handles HTTPS and WSS. |
| Vercel | Keep the domain registration and [wiki](https://wiki.emberwake.world) on the existing `emberwake-wiki` project. Only publish the standalone wiki build there. |
| Cloudflare | Host DNS. Keep the game and wiki records DNS-only so Fly and Vercel handle traffic directly. |
| Player browser | Open the HTTPS title, sign in and choose World 1. The browser connects to `wss://emberwake.world/ws/1` and sends controls. |

### Current deployment

The [Fly app](https://fly.io/apps/emberwake-world1) runs in `nrt` near [Supabase in Tokyo](https://supabase.com/docs/guides/platform/regions) (`ap-northeast-1`). Supabase handles login and storage. The Node process owns the running world, keeps the WebSockets open and renews the world lease. Only the game service uses the database login.

The [Fly configuration](../fly.toml) sets 4 GB RAM and [eight shared vCPUs](https://fly.io/docs/machines/cpu-performance/). Saves live in PostgreSQL so the Machine uses no persistent volume. Track CPU throttling, memory and outbound transfer in Fly. The [calculator](https://fly.io/calculator/?a=no_none&b=nrt.0&f=s&g=8_shared_720_1_4096_nrt_0_0&m=0_0_0_0_0&r=shared_0_1_nrt&t=0_0_0&u=0_1_0) estimates compute and memory. [Traffic is metered separately](https://fly.io/docs/about/pricing/). The 100-seat setting is a connection limit. Test sustained load before inviting 100 simultaneous players.

One VM is a single point of failure. Keep the existing Supabase project when resizing or replacing the server. Only one process may hold the world lease. During a planned release, the outgoing host can still display the waiting screen after giving up that lease.

## Play on this computer

Use a source checkout with Node 22.9 or later. Run `npm ci`, then `npm run online:local`. Open [World 1](http://127.0.0.1:4360/) in two browser profiles with different names. Use [Highscores](http://127.0.0.1:4360/highscores) to see the results. This demo trusts names, holds data in memory and resets on exit. Never publish it. Production refuses to boot without its own configuration.

### What players share

- **Enter** opens local chat within 140 game pixels. Planets, interiors and activity zones have separate audiences.
- **P → Messages** lists your friends, recent private conversations and unread counts. You can whisper anywhere in the same world once both pilots agree to be friends. Removing or blocking a friend ends the conversation. Message history stays in the current session and clears on disconnect.
- **P** opens friends and social actions. Right-click or long-press a pilot to **Inspect** their name, equipped gear, skill levels, total level and highscore summary. Personal gear and levels reflect the last checkpoint. **Settings → Profile** allows one rename.

Open the map with **M** or press **E** at a waystone. Choose **Teleports** for these destinations.

- **Trade & raids** takes you to Lantern Quay. Each pilot has a separate activity level, combat kit, supply inventory and vault in each world. Town projects, guilds, territory, raids and expedition waves are shared. Choose **PvP** to contest Beacon Hill with your guild without a skull. Posted trades reserve the seller’s supplies. Acceptance exchanges both sides together. Cancellation, decline, blocking a direct offer or expiry releases the reserved goods. Story gear and campaign bank contents stay personal.
- **Wilderness** opens a PvP warning. Confirm to enter. Target a rival and attack outside the mint bank ring. A successful hit marks the attacker for one real hour from the latest hit. The skull persists across reconnects. Level-scaled guards attack marked pilots at Lantern Quay and in campaign towns and ports. Watch the dotted shot lines and step out of red circles. Take shelter in a bank or inside its mint ring. Wilderness kills grant no ranked wins.
- **Duel Arena** opens Sunscar Pit for one-on-one duels with equal health, no stakes and a five-minute practice window for rematches after a scored fight. Duels give no skull.

**Highscores** combines group XP and verified campaign XP on one online board. Earlier personal saves receive no retroactive online XP. Raid XP advances the main courier and counts once. Separate rankings cover territory wins, expedition clears, depth and Sunscar Pit wins. Solo, private servers and the loopback demo never contribute to official rankings.

Select a pilot to see all 27 skill levels and XP, total level, current story chapter, quest progress, hunts and kill counts. The dropdown ranks pilots by each skill, total level, completed quests, monsters or bosses. These boards use the latest persisted official campaign for each ranked pilot. Older saves retain existing skill and quest progress. The boss counter starts when the Lodge update begins recording kills. Each player appears once across worlds. Public profiles omit IDs, locations, inventory, bank contents, contacts and story decisions.

### How the game stays responsive

The browser predicts controls immediately. The Node service validates ordered `play` batches and runs the same campaign logic at 30 fixed steps per simulated second. The server computes positions and progression and periodically compares prediction fingerprints. It can return its own state when the views diverge. `sync` reads other pilots and messages. `save` asks the server for a checkpoint without sending a campaign. The game loop runs in memory between database writes. See the [wire protocol](protocol.md).

## 1. Supabase

1. Create one project. In **SQL Editor → New query**, paste the entire [installation SQL](../supabase/migrations/002_emberwake_online.sql) and click **Run** as `postgres`. It creates the private `emberwake` schema with eight tables and eight inspection views, and reports its status. On a fresh install expect World 1, seed 413, capacity 100, status offline, eight tables with RLS and `browser_access = false`. It comes online when Node claims the world. Re-running preserves players, passwords, world settings and active leases. Leave the schema out of the exposed Data API.
   Then run [003 for hosted rooms](../supabase/migrations/003_private_servers.sql) and [004 for logins and moderation](../supabase/migrations/004_sessions_and_safety.sql). If 002 is already installed, start at 003. The upgraded schema has 13 tables. Existing characters stay in place.
2. **Leave the SQL Editor for this step.** Set the game password once from a terminal in the project directory. The backslash command runs inside the [psql client](https://supabase.com/docs/guides/database/psql). Pasting it into the SQL Editor produces error `42601`. If the dedicated login is already configured, skip this step.

   From **Connect**, choose the matching connection type. Use the actual host shown by Supabase. Run **one** of these commands, entering the project administrator password when prompted.

   ```sh
   # Direct connection (normally requires IPv6)
   psql -X -W "host=db.PROJECT_REF.supabase.co port=5432 dbname=postgres user=postgres sslmode=verify-full sslrootcert=online/deploy/supabase-ca.crt"

   # Session pooler (IPv4)
   psql -X -W "host=POOLER_HOST port=5432 dbname=postgres user=postgres.PROJECT_REF sslmode=verify-full sslrootcert=online/deploy/supabase-ca.crt"
   ```

   At the `postgres=>` prompt, type the first line below, enter a **new game password** twice, then type the second line to exit. Keep passwords out of SQL history.

   ```text
   \password emberwake_server
   \q
   ```

   In `EMBER_DATABASE_URL`, use the new game password with the user `emberwake_server` for direct connections or `emberwake_server.PROJECT_REF` for the [session pooler](https://supabase.com/docs/guides/database/connecting-to-postgres). Port 5432 works for both. The package includes the [public database CA from Supabase](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt) at `online/deploy/supabase-ca.crt`. If the issuer changes, get the replacement from Supabase Database Settings and update `EMBER_DB_CA`. Keep TLS verification enabled.
3. Keep [email sign-in](https://supabase.com/docs/guides/auth/auth-email-passwordless) and signups enabled. Require confirmed email addresses. Set Site URL to `https://emberwake.world` and allow the exact redirect `https://emberwake.world/worlds`. When upgrading, add this path before deploying the server and keep `https://emberwake.world/worlds.html` during the transition. Update the email templates after deployment. The current sign-in flow uses both the confirmation and magic link templates described below.
4. Copy your project's URL and **publishable** key starting with `sb_publishable_`. The server verifies each login with Supabase Auth. It needs no service-role key, JWT signing secret or database admin password. Supabase Realtime is unnecessary here.

### Email and sessions

The [sign-in page](https://emberwake.world/worlds) accepts an eight-digit code or a link from the same email. Both expire after ten minutes. Using either consumes the other. The link opens a confirmation screen so opening the page alone does not spend the code. The game accepts one request per address per minute and limits verification attempts by IP and email. Check the project’s email rate limits in Supabase before opening registration.

- [Resend SMTP](https://resend.com/docs/send-with-supabase-smtp) uses `smtp.resend.com`, port 465, user `resend`, and a send-only credential restricted to `emberwake.world`. Supabase stores the SMTP password. The sender is **Emberwake** at `login@emberwake.world`. Leave tracking off and keep the DKIM, SPF and return-path records in Cloudflare.
- [Sign-in template](email/signin.html) and [other Auth templates](../scripts/auth-templates.js) share the banner at `/emberwake-mail.png`. Regenerate it with `node scripts/mail-banner.js` using Playwright. Deploy the public image and the code form before enabling the templates. To update the templates only, supply a temporary `SUPABASE_ACCESS_TOKEN` locally and run `npm run auth:templates`. Revoke that management token after setup. Never upload the management token or Resend key to Fly, Vercel or the game client.
- The game server stores Supabase credentials in memory, renews active logins and checks identity on join. The browser's secure session cookie lasts at most 24 hours. Signing out closes the session in all tabs of that browser. Encrypted browser sessions allow refresh and restart recovery within that lifetime. Signing out deletes the record. A deployment from the older memory-only version requires one final login.

### Operations

From a source checkout, run the read-only dashboard against a local online server or specify the public origin. It needs no login, database connection or environment file.

```sh
npm run ops:health
npm run ops:health -- http://127.0.0.1:4360 --watch
npm run ops:health -- https://emberwake.world
```

The default origin is `http://127.0.0.1:4360`. Use a bare HTTP or HTTPS origin. The dashboard rejects credentials, paths and query parameters. Watch mode refreshes every 15 seconds until Ctrl+C and retries failed reads. A single run exits with code 1 for unavailable endpoints, invalid samples or offline worlds, and 2 for invalid arguments.

Each cell gives the sample count, p95 milliseconds and p99 milliseconds. The Live column covers the server process. Up to five completed active minutes appear separately in UTC. A dash means there were no samples. The world directory shows occupied seats and availability per world. Compare `bossActivity`, `bossReset` and `bossCorrection` counts with `simulation` and `heartbeat` latency to investigate a fight. `inputRejected` counts gameplay requests the server rate-limited. These are aggregate observations across sessions.

Check [live timing samples](https://emberwake.world/api/performance) for p50, p95 and p99 over the last five minutes, up to 4,096 samples per category. [Performance history](https://emberwake.world/api/performance/history) covers every sample in completed active minutes during the last hour on this process. Each row includes its UTC start in epoch milliseconds and a sample count per category. A restart clears the in-memory timeline. Production logs also receive one `gameLatency` summary per active minute and a partial row on graceful shutdown. They contain no pilot identities, positions, messages or credentials.

The in-game meter separates the total sync round trip from time spent on the server, including queueing. Its network estimate includes browser scheduling and socket delivery. In the server reports, `heartbeat` measures a WebSocket control round trip independently of ordered game actions. `sync` includes queue time, `syncWork` measures the sync handler and `queue` covers waiting across all operations. Check `loopDelay` for pauses affecting all players, and `save` for explicit checkpoints. Each category has its own population, so compare patterns across minutes instead of subtracting percentiles.

Run `npm run package:online` followed by `npm run test:online:load` to exercise 100 local WebSocket clients. This checks mass joins, movement, simultaneous combat and roster traffic, saves and a raid. The delivery interval measures time between updates received by a pilot. The other request timings are local round trips. Run `npm run test:online:timing` with Playwright Chromium to test the browser with 130 ms of added delay and a jitter burst. Use `npm run test:online:lag` to exercise stalls and recovery. These tests use local storage and simulated connections. Compare with live metrics when evaluating a hosting region.

Run `npm run test:online:load -- --soak` to keep all 100 clients fighting for four minutes, with 1,500 saves. This crosses the 15:00 caravan departure and checks the minute history. The test reports how many delivery intervals exceeded 200 ms and when the longest ended. The server reuses fixed bridge and road geometry across campaigns. Wagons, player-built routes and market stock stay private to each campaign.

For combat lag, compare the HUD ping and FPS with `play` (total server time), `simulation` (input replay after pacing) and `inputWait` (deliberate pacing of early or bunched inputs). The counts for `predictionMismatch` and `predictionCheck` show how often the server found a difference and sent a correction. A retry can count twice. Categories with no recent samples are omitted.

### Private moderation review

After migration 004, run the [read-only moderation report](../scripts/moderation-report.sql) in a restricted SQL Editor session with administrator access. Keep the output private. The query groups the last seven days of reports, distinct reporter counts, reasons, validation incidents and pending reviews by subject pilot ID. It includes all active mutes, even when the original report is older. One validation incident already represents several invalid or excessive actions. Check the underlying `emberwake.safety_events` rows before taking action. A report is an allegation, and a network backlog can contribute to rate limits.

Set a mute by inserting or updating `pilot_id` and `until_at` in `emberwake.chat_mutes`. Mutes are checked within 15 seconds of the next message. Restore access by deleting the row. The game role cannot grant or remove mutes.

### Where player data lives

Supabase already provides `auth.users`. All eight game tables below are in schema `emberwake`. Choose that schema in the dashboard or query it in SQL Editor. Players and saves are created automatically.

| Table | Contents |
| --- | --- |
| `settings` | One terrain seed. Keep it fixed after launch. |
| `worlds` | World number, capacity, availability and temporary exclusive server lease. |
| `pilots` | Public pilot ID, private Auth user mapping, unique name, rename flag. |
| `links` | Friend requests, friendships and blocks. |
| `sessions` | Active seats and expiry. A pilot can occupy one seat. |
| `campaigns` | One JSONB save per pilot, including story, backpack, equipped gear, bank, skills, pets, flight, farming, personal settlements and world changes. |
| `snapshots` | Lantern Quay supplies, vaults, skull timers, group levels, guilds, orders, territory, projects, raids, expeditions, ranked XP counters and Sunscar Pit standings. |
| `scores` | Combined ranked XP per world, courier level, territory wins, expedition clears and deepest floor. Sunscar Pit results come from snapshots. |

Admin views let you browse those saves without editing JSON. The campaign views are `campaign_inventory`, `campaign_gear`, `campaign_skills` and `campaign_quests`. The Lantern Quay views are `frontier_pilots`, `frontier_inventory`, `frontier_guilds` and `frontier_market`. A read-only example is `select * from emberwake.campaign_skills where name = 'Piper';`

The VM serves the item catalogue, recipes, graphics, maps, monsters and quest definitions from the game build. The seed generates terrain. There is no asset or map import. The live server keeps movement, sockets and recent chat in RAM. Chat history disappears on disconnect and is never written to Postgres.

## 2. Updating the Fly game server

Run these commands from the source checkout with Docker running and the Fly CLI signed in. The [Fly release hook](https://fly.io/docs/reference/configuration/#the-deploy-section) starts a ten-minute warning **after** the new image builds. Keep automatic sleep disabled. Use the checked-in Fly configuration for every planned update.

```sh
npm ci
npm run online:check
npm run package:online
npm run test:online
fly config validate
fly deploy --local-only --ha=false -a emberwake-world1
fly status -a emberwake-world1
curl --fail https://emberwake.world/api/worlds
```

The warning applies to official and hosted private worlds. The game remains playable until the deadline. The server then blocks joins, finishes accepted actions and saves characters and shared progress. Only after successful saves does it release the seats and database leases, disconnect clients and confirm maintenance. Players keep their account sessions. The five-minute wait is an estimate. The client checks for the replacement and reopens as soon as it is ready.

The [bluegreen deployment](https://fly.io/docs/launch/deploy/#deployment-strategy) keeps the waiting screen available while the replacement starts. Fly temporarily runs the release task and later a replacement Machine. A raw restart, crash or forced replacement cannot provide advance notice. Do not skip the hook for normal updates.

**One-time setup for a new installation**. Generate a dedicated 32-byte random key once. The game and its release hook read the same Fly secret. Keep this key out of client builds, logs and Git. For a first installation with no prior hook-capable game, confirm nobody is playing, then bootstrap once with the two flags below. An existing configured installation already has this key.

```sh
node -e "console.log('EMBER_UPDATE_KEY='+require('node:crypto').randomBytes(32).toString('hex'))" | fly secrets import --stage -a emberwake-world1
fly deploy --local-only --ha=false --skip-release-command --strategy immediate -a emberwake-world1
```

**Verification and recovery**. Read `/api/update` for public status. Use `fly ssh console -a emberwake-world1 -C "node /app/online/release.js verify"` to check operator access without starting an update. Substitute `cancel` for `verify` during the warning to cancel the release. If the release task stops contacting the server for 90 seconds during the countdown, the warning is cancelled automatically. Once saving starts, keep the old host running. Check the database and Fly logs if saves are delayed. The host retries interrupted saves and the release command fails closed without confirmation. If replacement fails after the saves finish, redeploy a tested image with the normal command. A host already in maintenance confirms immediately. The new host must obtain the world leases before it can serve the game.

**Standalone VM**. Set the same private `EMBER_UPDATE_KEY` in the service and operator environments. With the old game still serving, run `node --env-file=/etc/emberwake/online.env online/release.js` with read access to that file. Replace the service only after this command succeeds. On a single VM without a second frontend, new visitors may briefly lose access while the process restarts.

The [Dockerfile](../Dockerfile) unpacks the server release. Browser builds, deployment archives and Docker contexts exclude private environment files. Fly stores `EMBER_UPDATE_KEY` alongside `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `EMBER_DATABASE_URL` as secrets. They persist across deployments. If you rotate the three Supabase values, verify the local `.env` with `npm run online:check`, then stage only those three keys over stdin before deploying.

```sh
node --env-file=.env -e 'for(const k of ["SUPABASE_URL","SUPABASE_PUBLISHABLE_KEY","EMBER_DATABASE_URL"]) console.log(k+"="+process.env[k])' | fly secrets import --stage -a emberwake-world1
```

For domain recovery, check `fly ips list` and `fly certs setup emberwake.world` for current [Fly DNS values](https://fly.io/docs/networking/custom-domain/). Point the apex A and AAAA directly at Fly. Keep the ACME challenge CNAME and preserve the separate Vercel wiki CNAME. Run `fly certs check emberwake.world` to verify HTTPS. The server uses [Fly-Client-IP](https://fly.io/docs/networking/request-headers/) to rate-limit clients. Adding another proxy would change that address. The HTTPS check at `/healthz` indicates the listener is up. Confirm the world is accepting players separately at [the world directory](https://emberwake.world/api/worlds).

## Alternative deployment on a standalone VM

Skip this section and the following NGINX instructions on Fly.

The portable solo ZIP omits the official service. Use the source checkout or the dedicated VM archive. Install Node 24 LTS with npm, NGINX, Certbot and a PostgreSQL client. Use an unprivileged deployment user. Put the game at `/srv/emberwake`, readable by the service account. Ensure `/usr/bin/node` points to your installed Node or update the unit.

**VM archive**. Run `npm run package:online` on the build machine after `npm ci`. Transfer `release/Emberwake-World1.tar.gz` to the VM. Extract into an empty `/srv/emberwake` with `tar -xzf /path/to/Emberwake-World1.tar.gz` and run `npm ci --omit=dev` there. The archive includes the hosted client and its matching `release/engine.mjs` but excludes credentials and player data. Prepare a separate runtime environment file using [the example](deploy/example.env). Keep management and mail credentials off the game host. Skip the two npm commands in the source instructions below.

```sh
cd /srv/emberwake
npm ci
npm run build:online
sudo useradd --system --user-group --no-create-home --shell /usr/sbin/nologin emberwake
sudo install -d -m 0755 /etc/emberwake
sudo install -m 0600 .env /etc/emberwake/online.env
```

The install command assumes a **runtime-only** `.env` on the VM. On a fresh checkout you can instead install [the blank template](deploy/example.env) to that same destination and run `sudoedit /etc/emberwake/online.env`. Keep `EMBER_ORIGIN=https://emberwake.world` and `EMBER_WORLDS=1`. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `EMBER_DATABASE_URL`. Use a percent-encoded password in the connection URI. Leave off query parameters so TLS settings come only from the verified configuration.

Run `npm run online:check` with the project `.env` before starting the game. It reads Auth settings and checks the game login, database grants, world directory and rankings. It sends no email, creates no characters and never claims a world. An offline status means the game process has yet to claim that world.

`npm run online` reads the project's ignored `.env` for manual startup. The systemd service reads only `/etc/emberwake/online.env`. Run one of them at a time. Keep credentials outside the deployed checkout and out of Git, Vercel and Cloudflare. Keep the service user and configuration when updating. The demo, solo server and wiki build never load this file.

```sh
sudo install -m 0644 online/deploy/emberwake.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now emberwake
curl --fail http://127.0.0.1:4360/api/worlds
```

Expect one world with `available: true` and `capacity: 100`. Inspect startup errors with `sudo journalctl -u emberwake -n 50`. Only one process can own World 1 at a time. A crashed server's lease expires in 30 seconds. Keep TCP 4360 private. Allow public ports 80 and 443 and restrict SSH to your administration network.

### Standalone VM domain and HTTPS

The Cloudflare zone for `emberwake.world` is active. Only follow these steps when migrating away from Fly to a self-managed VM. Do not re-import DNS into a populated zone.

1. Export the current DNS records privately before changing them. Preserve all email and verification records needed by other services. Keep the `wiki` CNAME supplied by Vercel **DNS only**.
2. Confirm no DS record remains for the previous DNS provider and check the new zone. Use [Vercel Domains → Nameservers](https://vercel.com/docs/domains/managing-nameservers) to enter **both nameservers Cloudflare assigns to this zone**. Leave registration at Vercel. Wait for Active, then verify `dig +short NS emberwake.world` and the wiki over HTTPS.
3. When the VM is ready, replace the Fly apex records with one DNS-only A record for the VM's public IPv4. Add AAAA only if you configured IPv6 listeners and firewall rules. Wait for the apex to resolve to the VM. On a fresh Ubuntu VM with the NGINX default HTTP site serving `/var/www/html`, issue the certificate before enabling [the NGINX site](deploy/nginx.conf).

```sh
sudo certbot certonly --webroot -w /var/www/html -d emberwake.world
sudo install -m 0644 online/deploy/nginx.conf /etc/nginx/conf.d/emberwake.conf
sudo nginx -t && sudo systemctl reload nginx
sudo certbot renew --dry-run
curl --fail https://emberwake.world/api/worlds
```

Configure a Certbot deploy hook to reload NGINX after renewal. [NGINX forwards WebSocket upgrades](https://nginx.org/en/docs/http/websocket.html) to the same Node process as the game. Compare the trusted [Cloudflare ranges](https://www.cloudflare.com/ips/) in the site config at deployment and after changes. These let NGINX restore the visitor IP for per-player request limits.

Once HTTPS works at the origin, select [Full (strict)](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/full-strict/), verify [WebSockets](https://developers.cloudflare.com/network/websockets/) and proxy the game apex. Allow HTML to revalidate and bypass caching for `/api/*` and `/ws/*`. The online build bundles the client and stylesheets and gives content-hashed scripts and CSS a one-year cache lifetime. Never apply a blanket cache rule. Test a real email login, a second player, a trade, a reconnect and a burst of simultaneous logins from player regions before launch. Avoid sharing the official origin with a previously installed solo service worker.

## Adding worlds later

Leave World 1 alone for launch. When demand justifies a second world, run `insert into emberwake.worlds(id) values (2) on conflict (id) do update set enabled = true;` in the **same** database. Set `EMBER_WORLDS=1,2` in the service environment and restart the worker after draining players. Check `/api/worlds` and reconnect the same account. The supplied proxy routes IDs 1–10 to this one worker. Keep the additional world in the same process for now. Login sessions, chat and social caches live in process memory. Before using separate VMs, implement shared or transferable authentication, route each socket to the owning process, coordinate social updates and use disjoint ID lists. Routing WebSockets alone cannot transfer the cookie session. Keep a single public origin and database.

The seed is stored once in `emberwake.settings`. Deploy matching world generation code on every host. The character and quest log follow the account. Live populations, activity supplies, trade orders, raids, territory and results are scoped to each world. The default highscores page combines results. Test capacity before adding worlds to a host.

## Operations and limits

- Build the hosted browser and server engine together with `npm run build:online`. Deploy the matched artifacts. A plain `npm run build` replaces `dist/` with the offline edition. A mismatched client can address different controls during replay.
- Dirty personal campaigns checkpoint during play at roughly 15-second intervals, on explicit save and on leave. The server checks for pending town and ranking changes every three seconds. The world snapshot and scores commit together. Personal campaigns commit separately. An abrupt crash can lose changes or leave the records at different checkpoints. Back up PostgreSQL and test restoration.
- Test full journeys under real latency. Check touch and keyboard movement, combat and loot, inventory actions, crafting, building, flight, dialogue, transitions to group play and reconnects. Look for position jumps and differences after reload. Short socket tests cannot establish smooth gameplay at 100 simultaneous players.
- Monitor simulation time, event-loop delay, memory, prediction corrections, database latency, egress, socket counts and disconnects. Add sustained mixed-activity tests before increasing capacity. Server replay and rate limits cannot rule out automation, collusion or harassment. Keep a moderation and incident response plan.
- Follow the [planned update process](#2-updating-the-fly-game-server) and keep a rollback image. Check a returning character, friend list and world join after the update.
- See the [API and test reference](protocol.md) and [private co-op hosting](../DEPLOYMENT.md#private-co-op).
