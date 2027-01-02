# World 1 transport

The production client and game service share `https://emberwake.world`. The online title at `/` loads a small menu. Hosted pages use extensionless URLs. Old `.html` links redirect to their matching pages and keep query strings and fragments. **Play now** for a returning account or **Play online** for guests opens `/worlds`. The lobby checks the session, signs the player in if needed and asks new accounts to create a courier. Selecting a world loads `/?world=1` and opens `wss://emberwake.world/ws/1`. Returning players keep their campaign. The public rankings are at `/highscores`. Hosted private rooms are separate from official play. Self-hosted co-op and solo use separate installations.

## Gullwake Isle

The server reserves an official seat for each new courier and includes their personal `island` checkpoint in the join reply. Students stay outside the shared world, trade, duels and rankings. Start island input before mainland prediction. Version 2 replaces the retired quiz protocol. A returning student with an old checkpoint starts at the beginning of their current stop with supplies rebuilt from earlier stops. Graduates continue on the mainland.

Send `leave` or an `island` operation with `station`, `step`, `seq` (previous confirmed sequence plus one) and `frames`. Each of up to 100 frames is a 50 ms input sample `[horizontal, vertical, buttons, action, amount]`. Axes range from −100 to 100. The bitmask uses 1 for interact, 2 for attack, 4 for dodge and 8 for guard. Action is empty, a slot digit, `q`, `v` or a menu operation such as `menu:smelt`. Amount is used for bank transfers. Omit idle samples only when the simulation is at rest.

The browser predicts locally. The host checks time and sequence, replays movement, swings, fights and inventory changes, and returns authoritative `progress`. End a batch at each completed objective. Partial batches stay in memory. A completed objective returns `checkpoint: true` after a durable save. The final write sets `island.complete`, the level floors and the starting purse together. The reply includes the mainland campaign and shared area on the same connection. Rejoining after a lost reply is safe. Graduated characters cannot repeat the grant.

Run `npm run online:local` for the complete route. Transport fixtures use the raw `--online-local` harness without `--tutorial` to start at the mainland. Production always enables the island for official characters. Private servers retain their own progression.

## Scheduled updates

`GET /api/update` returns `phase`, server time `now`, cutoff `shutdownAt` and estimated completion `readyAt` in Unix milliseconds. Both deadlines are null while `online`. The world directory, title session status and private server directory include an `update` object during a planned release. An unsolicited WebSocket message `{"update":…}` announces each phase change and informs players joining mid-countdown. It has no RPC request ID.

| Phase | Client behavior |
| --- | --- |
| `online` | Normal play. Clear cancelled warnings. After maintenance return to world selection. |
| `countdown` | Keep playing. Use the server clock for the ten-minute timer. |
| `saving` | Freeze input. The server finishes accepted work and checkpoints official and private players. |
| `delayed` | Keep waiting. Saving needs more time. |
| `maintenance` | Saves and world release completed. Poll for the replacement. |

From the cutoff, sign-in and game APIs return HTTP 503 with `update` and `Retry-After`. The world list stays readable with entry disabled. New WebSockets receive the current phase and close with code 4412. Active gameplay sockets close with that code after saving. Account cookies survive. Keep the waiting screen if a poll fails or the five-minute estimate expires. Only an explicit `online` response reopens play.

## HTTP

Send same-origin JSON POSTs with `Content-Type: application/json` and the matching Origin. Request bodies are limited to 1,024 bytes. Production uses a host-only session cookie. Only the temporary loopback demo uses a name as a test token. Responses are marked `no-store`.

| HTTP | Request and result |
| --- | --- |
| GET /api/worlds | Public. Returns the shared seed, `auth.mode` and worlds with `id`, `capacity`, `online` and `available`. Check capacity separately from host availability. |
| POST /api/auth/otp | Send `{"email":"pilot@example.org"}`. Supabase emails a one-time code and confirmation link through Resend. |
| POST /api/auth/verify | Send `email` and `code` as strings or `hash` from the confirmation fragment after explicit confirmation. The production template uses eight digits. A successful response sets the session cookie. |
| POST /api/auth/pair | Pair a signed-out device with a verified browser login. See below. |
| GET /api/auth/session | Returns `{"authenticated":false}` or `authenticated: true` with `name: null` for a new account or the saved name and appearance. |
| GET /api/auth/status | Checks the title button state without loading a character. |
| GET /api/performance | Recent server durations and WebSocket heartbeat round trips in milliseconds. Aggregates up to 4,096 samples per category over five minutes. |
| GET /api/performance/history | Completed active UTC minutes for the last hour of this server process. The `minutes` array contains `startMs` and a `milliseconds` map with count, p50, p95 and p99 per category. |
| POST /api/auth/logout | Send `{}`. Ends that browser session, expires its cookie and closes its live sockets. |
| GET /api/pilot | Authenticated. Returns `{"name":null}` when uncreated or `{name,hero}`. |
| POST /api/pilot | Authenticated. Send `{"name":"Piper","hero":{"mask":2,"dye":4,"eyes":1}}`. Use integers 0–4 for mask and 0–5 for dye and eyes. Creates a pilot and campaign together, without occupying a seat. Returns the profile. A taken name or a second creation returns 409. |
| GET /api/friends/online | Authenticated. Returns `{"friends":[{"name":"Wren","world":1}]}`. Requires mutual friendship, an unexpired seat and a live enabled world. |
| GET /api/highscores | Public. Choose `metric=xp` (default), `wins`, `clears`, `depth`, `duels`, `total`, `quests`, `bosses`, `kills` or `skill-<id>`, e.g. `skill-mining`. See [skill IDs](../public/score-skills.js). Optional `world` (1–10), `limit` (1–100) and zero-based `offset` (up to 1,000,000). Returns `rows`. Ties share rank. |
| GET /api/highscores?pilot=Piper | Public summary of one ranked pilot. Returns `profile` with name, skill levels and XP, total level, quest counts, current chapter, commissions, hunts and kill totals. Unranked pilots return 404. |

### Pair an additional device

Use the same-origin JSON endpoint above with an `action` field. A signed-in pilot uses `start` to issue a random ticket with a two-minute lifetime. Render `/worlds#pair=<ticket>` at the public origin. Never place tickets in a query string, logs or persistent browser storage. A new ticket invalidates the previous one for that login.

The new device sends `claim` with the ticket. It receives the pilot name, a private claim identifier, a four-digit confirmation number and the remaining lifetime in milliseconds. Both clients call `watch` every two seconds with the ticket. The new device also sends the claim identifier. The issuing browser must send `approve` with the ticket and the number shown on the new device. A mismatch cancels the request. Either participant can send `cancel`. After approval, the new device confirms the pilot name and sends `finish` with the ticket and claim identifier to receive its own HttpOnly cookie.

Only the original email login can pair devices. Paired sessions return `paired: true` from the session endpoint and cannot outlive the parent login. They use the existing sealed session table and the original login's provider renewal. Signing out on a paired device affects only that device. Signing out of the original session invalidates its paired devices too. A host restart discards unfinished requests.

## Hosted private servers

The [server directory](https://emberwake.world/my-servers) requires a session and a pilot. Apply [003_private_servers.sql](../supabase/migrations/003_private_servers.sql) after 002. Private worlds use separate PostgreSQL tables for membership, campaigns, social links and activity snapshots. The World 1 process starts a private simulation when the first player enters and saves it when the last player leaves. Up to eight private simulations and 16 concurrent private players share the host.

Use `GET /api/my-servers?q=Moon&page=0` for the user's `servers` and searchable `directory`. Search and page are optional. The response includes up to 20 directory entries and a `more` flag. Only the owner sees guest IDs and access settings. Joinable listings include the host name, server name, seed, mode, capacity, online count and server UUID. Send writes as JSON to `POST /api/my-servers` with at most 512 bytes.

| Operation | Fields and behavior |
| --- | --- |
| `create` | `name`, `password`, `seed` (defaults to 413), `capacity` (2–8), `mode` (`pve` or `pvp`). One server per owner, names unique ignoring case. |
| `join` | `id`, `password`. Verifies the credential and grants the current account access. The response identifies the selected server in `selected`. A separate WebSocket join claims a seat. |
| `password` | Owner only. `id`, `password`. Disconnects guests and requires a new password check on their next visit. |
| `access` | Owner only. `id`, `member` (private player ID), `allow` (boolean). A blocked guest loses their seat and cannot rejoin even with the current password. |

Use a unique server password of 8–80 characters. The service stores a salted scrypt hash. Responses exclude passwords and hashes. The game checks at most six join password attempts per account per minute. Server URLs, browser storage and WebSocket frames do not carry the password.

For private play, load `/?world=1&server=<uuid>` and include `server` in the first join frame to `/ws/1`. The service checks membership and capacity, then returns `mode` and `serverName` with the private campaign. A public UUID alone grants no access. Each room uses its own player IDs and server-side simulation. Private progress never enters the public rankings.

## WebSocket

Only IDs hosted by this process in `EMBER_WORLDS` accept upgrades at `/ws/{id}`. Host and Origin must match. Production checks the cookie on join. Supabase tokens remain on the server. Send UTF-8 JSON text with a positive integer `requestId` for each message. The first join must complete within ten seconds. Replies include the request ID and either `result`, or `error` with `status`.

The following example performs one step and requests a checkpoint. Each line is a separate frame.

```jsonl
{"op":"join","requestId":1,"world":1,"name":"Piper","delta":true}
{"op":"play","requestId":2,"seq":1,"inputs":[["step",1,0,false]]}
{"op":"sync","requestId":3}
{"op":"chat","requestId":4,"text":"Anyone heading to the quay?"}
{"op":"save","requestId":5}
{"op":"leave","requestId":6}
```

| Operation | Meaning |
| --- | --- |
| `join` | Send the selected world. Production resolves the existing pilot from the login cookie. A local demo also sends its name and test token. The server loads the saved identity, seed and campaign after securing one seat. The reply includes public ID, name and `canRename`. A missing or invalid campaign fails the join. |
| `play` | Send the next `seq` and a batch of control inputs. The server replays the inputs and acknowledges that sequence. |
| `sync` | Poll for nearby players, online count, revision and queued chat or notices. The server computes positions and rejects a supplied `pos`. With `delta:true` on join, maintain independent maps for `sync` and `frontier`. Remove IDs in `gone` and replace rows in `updates`. |
| `social` | Get the online roster, contacts, requests and the caller’s block list. |
| `chat` | Send up to 240 printable characters in `text`. Omit `target` for local chat. Supply a friend’s public ID to whisper in the same world. |
| `request`, `accept`, `decline`, `remove`, `block`, `unblock` | Send the other pilot’s public ID in `target`. Blocking breaks friendship and cancels outstanding direct offers between the two. |
| `rename` | Send `name` once after creation. Names use 2–20 ASCII letters, digits, spaces, periods, underscores or hyphens, with no surrounding whitespace. Unique ignoring case. |
| `inspect` | Send `target` for a visible online pilot. Returns name, equipped gear, skill levels, total level and that world’s highscore summary. |
| `tradeInvite` | Invite the target to meet in Lantern Quay. No items change hands until a trade is accepted. |
| `frontier` | Enter, update or leave Lantern Quay activities. Commands have their own sequence described below. |
| `duel` | Poll or act in Sunscar Pit. Each match has its own token and rounds. |
| `save` | Request a checkpoint of dirty server state. Send only `op` and `requestId`. Supplying a `campaign` is rejected. |
| `leave` | Finish pending writes and release the seat. The client should wait for acknowledgement before navigating away. |

### Roster and timing

With `delta:true` at join, the client can send `motion:true` on each `sync`. After processing `gone` and `updates`, apply each optional `motion` tuple `[id,x,y,dir,flags]` to an existing pilot. The low bit means walking and the next bit means swinging. A new pilot, room change, appearance change or friendship change sends a complete record. Discard both roster maps on reconnect.

Successful `sync` replies include a top-level `timing` pair in milliseconds. The first value is time waiting in the connection queue. The second is handler time before serialization. The browser subtracts their sum from its measured round trip to estimate network and client overhead. Keep one sync in flight. Target start intervals are 140 ms during movement and combat and 180 ms while idle. Slow connections never trigger catch-up polls.

### Campaign replay

The browser predicts locally and sends ordered batches roughly every 80–100 ms. Fresh attacks and changes of direction can advance the deadline within a bounded burst budget. Under pressure the client coalesces inputs for longer. Start `seq` at 1 on each join and increment once per `play` batch. A batch holds 1–60 inputs with at most 30 simulation steps. The server validates each input. The game advances in fixed 1/30-second steps regardless of display refresh. Idle wall time cannot accumulate more than a second of simulation credit.

The server gives each player 350 ms of initial simulation credit and 60 other actions. The action budget refills at 55 per second up to 90. When delayed packets arrive together, that player's queue waits for sufficient real time before executing them in order. Other players continue immediately. The performance report tracks waits as `inputWait` and rejected gameplay rate limits as `inputRejected`.

The browser sends at most eight requests awaiting replies and 24 frames per rolling second across the socket. It pauses prediction after 30 unacknowledged steps or 16 pending requests. Once replies arrive, it resumes without simulating the outage. A reconnect restores the server checkpoint and discards unconfirmed requests from the old socket.

- `["step",x,y,attacking]` uses joystick axes from −1 to 1 plus a held-attack flag. Keyboard presses arrive separately.
- `["atlas",action,reference,name]` carries travel, save, rename or remove from the open map. A reference is `[]` for Save here, `[realm,i,j]` for a region or `[realm,i,j,x,y]` for a map selection. The server checks visited terrain, saved points, the ship, unlocks, combat, cooldown and safe landing. A map selection never assigns the player’s position directly.
- `["pilot","stick",x,y]` steers with a unit joystick vector. `["pilot","aim",dx,dy]` aims relative to the ship in game pixels. `["pilot","chart",action,id]` selects a course, warp, kit or close action while the chart is open. Flight uses the same fixed steps as walking. The host checks the selected destination and decides when and where the ship can land.
- `key`, `point` and `control` carry keyboard, map targeting and menu actions. `viewport` supplies logical screen dimensions for aiming building blueprints. `release` clears held controls and `dismiss` closes a panel. Use the paired [browser recorder](../public/campaign-input.js) and [server replay handler](campaign.js) from one build. The control indices depend on that build.
- Every twentieth batch can carry the client’s `check`. This covers the campaign and active bosses, including their HP, armor, seals and attack stage. If the server detects a mismatch it can return `state`. If newer inputs are already pending, the client can check once more on the next batch and pause prediction until it receives a current snapshot. Minute reports count both `predictionCheck` and `predictionMismatch`. The fingerprint grants no permissions or rewards.
- The server can include an `encounter` in the saved campaign or a correction. Restore it once after generating the map, matching the area and spawn IDs before applying HP, summons, attacks and timers. Only the server writes checkpoints. Ordinary shared monsters appear in corrections but their respawns remain under world control.
- The socket accepts at most 12,000 bytes per inbound message and 36 frames per second. Chat allows five messages per five seconds. Additional limits apply to social, activity, save and duel actions. A rejected sequence, disconnection or expired session may require a fresh join.

### Shared activities and results

**P** opens social controls. For activities, players open the map with **M** or press **E** at a waystone and choose **Teleports**. **Trade & raids** opens Lantern Quay and **Wilderness** opens its PvP warning. **Duel Arena** opens Sunscar Pit.

Send `{"op":"frontier","requestId":7}` while connected to open Lantern Quay. Send `move` as a waypoint or `stop:true` to cancel movement. Use `command.sequence = me.sequence + 1` from the latest activity response. A `travel` command accepts `village`, `raid`, `expedition`, `eclipse`, `arena` or `wilderness`. Both PvP destinations require `optIn:true`. Send `exit:true` before resuming the personal campaign.

- Official `sync` replies include `area` when public state changes, with a periodic full refresh. It identifies the map, depleted spawn IDs, live monster positions and HP, and the Starfall flag. The server replays hits and gathers in order. Assists may include a corrected campaign for that pilot alone. Live monster motion and party rooms are transient. Public depletion timers survive a host restart.
- The official client receives an initial `area` during join and another on area changes. Apply this before drawing the map. `area.depleted` contains public absence across every planet in this world. If `full` is true, replace the entire set with `areas`. Otherwise replace only the named areas. An empty array clears that tile. The server sends no player identities, private progress or movement with these changes.
- Outdoors, `area.nearby` supplies visible enemy motion and HP in the eight surrounding tiles. An omitted field means unchanged. The center and world identity come from the server packet, even if the player has moved again.
- A shared enemy belongs to its spawn tile. It stays there when a player crosses the boundary, keeping its damage and respawn timer. Story instances, private plots and solo saves remain separate.
- Keep a local snapshot of public spawns at the last submitted `play` batch before each `sync`. On receipt, compare the area with that snapshot so updates cannot rewind subsequent movement, attacks or harvesting. A `play` correction can include a fresh `area` beside `state`. Apply both together when accepting a correction and discard both if a newer batch is already underway.
- A trade view can include `trade:true` to read the pilot’s eligible backpack stacks. Official village commands `consign` and `collect` move `item` and `qty` between the backpack and the exchange, with a signed quantity in `exchangeDelta`. A single database transaction commits both inventories. Guild vault actions are `guildDeposit` and leader-only `guildGrant` with recipient `to`.
- Eclipse requires an Expedition clear. The server uses the authenticated party membership for instance access. Solo players each get a private run. The three floor stamps are awarded on verified guardian damage within 30 seconds of the kill.
- In the Wilderness, `attack:true` also requires the chosen rival’s ID in `target`. The server checks visibility, range, cooldowns, allies and bank boundaries. Each successful hit renews a one-hour skull. The mint rings protect both sides of the boundary. Guard attacks scale with level.
- A `deposit` or `withdraw` command at the bank moves the entire stack of `item`. In town, `list` takes `item`, `qty`, `want`, `price` and `buyer` (null for a public listing). `take` and `cancel` identify the order. The [activity simulation](../frontier.js) controls supplies, levels, raid rewards, guilds and territory.
- Poll `duel` without an action for Sunscar Pit status. Use `action:"challenge"` with `target`. Answer with `accept` or `decline` and the match token. A `move` action requires `token`, `round` and a choice of `strike`, `guard` or `feint`. `yield` forfeits and `dismiss` closes the result. See [duel rules](duel.js).
- XP combines verified campaign gains since server replay was introduced with group activity XP. Raid XP also advances the courier and counts once. Territory wins, expedition clears and depth have separate metrics. Sunscar Pit standings return wins as `duels`, plus `losses` and `draws`. Local and private progress never enters the official board.
- Skill boards rank by lifetime skill XP. Total level sums all 27 levels. The quest count includes completed chapters, guild quests, village errands, The Black Post and Lodge stories. Skill and adventure boards read the latest saved campaign once per pilot across official worlds. Filtering by world limits eligibility to pilots ranked there. The server reuses public summaries for up to five seconds.

## Verification

Run `node test/private-browser.js` after `npm run build:online` for a two-player hosted server test on loopback. `PG_BIN=/path/to/postgresql/bin node --test test/private-servers.test.js` also checks isolation, password changes, reconnects and stale writes against a disposable PostgreSQL cluster.

Run `npm ci` and `npm run build:online` before the socket and browser tests. The ordinary `npm run build` command restores the offline distribution.

- `npm test` runs the game unit tests. The isolated database suite requires `PG_BIN`.
- `npm run test:online` covers admission, origin checks, privacy, channel boundaries, combat, scores and reconnect.
- `npm run test:online:lag` delays outgoing gameplay packets for 600 ms, 1.5 seconds and 4 seconds in Chromium. It checks the original socket, movement, weapon changes and the next login.
- `npm run test:online:load` fills 100 loopback sockets, rejects the next pilot, exercises activity updates and checks cleanup. It uses memory storage. This short benchmark does not measure production capacity.
- `npm run test:online:browser`, `npm run test:online:social`, `npm run test:online:campaign` and `npm run test:online:duel` exercise the full browser routes using Playwright Chromium.
- `npm run test:phone-landscape` and `npm run test:phone-landscape -- --webkit` check both orientations with simulated iPhone 16 Pro safe areas. Run them separately. Physical device checks are still valuable for Safari toolbars, the keyboard and cutouts.
- `PG_BIN=/path/to/postgresql/bin node --test test/online-db.test.js` creates an isolated PostgreSQL 15+ cluster as a non-root user. It tests schema setup, access controls, campaigns, views, links, renaming, rankings, stale hosts and admission races.
- `PG_BIN=/path/to/postgresql/bin node test/online-proxy.js` also requires NGINX and OpenSSL. It uses temporary TLS certificates, real HTTPS/WSS, a mock Auth response and the production server with a disposable database. No cloud credentials are read.
