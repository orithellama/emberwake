# Security and privacy

Emberwake supports solo play, private co-op and an official online service. Its multiplayer implementation has not received an independent security audit. Never expose a development server or a private invite in a public post.

## Official server

Follow [the production setup](online/README.md). Only `--online` verifies Supabase identities. The loopback demo accepts arbitrary names and must stay private. Keep the server login, database certificates and environment files outside public assets. Serve the game over HTTPS on its own origin and keep the private database schema outside the Data API.

Supabase delivers a one-time email code through Resend. A confirmation link carries the alternative verifier in a fragment, removed from history before confirmation. The server keeps active Supabase credentials in memory. PostgreSQL stores a sealed copy for up to 24 hours, encrypted with the random browser cookie. The database holds only its fingerprint and sealed credentials. The browser gets a random, host-only, Secure, HttpOnly, SameSite=Lax cookie. Sign-out closes the associated sockets. Sessions last up to 24 hours and can resume after a server restart. Game progress persists in Postgres. Never share a sign-in code, link or cookie.

### What the server accepts

- A verified account can create one character with an authenticated `POST /api/pilot`. The client chooses a valid name, mask, dye and eyes. The server initializes the campaign from the official seed in the same transaction. A unique account mapping and active seat prevent duplicate characters and simultaneous joins.
- The server accepts sequenced `play` batches and checks input type, bounds, order, action rate and elapsed time. It replays the controls at 30 simulation steps per second. It computes positions, progression and XP. A `sync` with a claimed position or a `save` carrying a campaign is rejected. Explicit saves checkpoint the server’s own state. The browser’s prediction check detects drift and grants no trust.
- **P** opens social controls. Open the map with **M** or use **E** at a waystone for **Teleports**. The server controls **Trade & raids** supplies, escrow, guilds, bank transfers, territory and raids in Lantern Quay. **Wilderness** hits require an eligible target within range outside bank protection. A successful attack renews a one-hour skull. Town guards target marked pilots outside protected areas. **Duel Arena** resolves simultaneous moves in Sunscar Pit separately and limits ranked rematches.
- Online XP combines newly earned campaign XP and server-recorded group XP. Raid XP also advances the courier and counts once toward rank. Local saves, solo exports, private worlds and loopback tests cannot submit official scores.

### Visibility and residual risks

The service processes account IDs, controls, positions, campaign saves and chat. The host can read messages. Chat is queued in memory. Public chat is local to nearby pilots in the same area. Friends can whisper across a world. The world directory shows the name and current world of connected mutual friends. Inspection exposes name, equipped gear, skill levels, total level and a highscore summary. Gear and levels reflect the last personal checkpoint. Blocking filters contact and direct trade. Public rankings remain visible. Names, links and blocks persist in PostgreSQL.

On a hosted server, select a player and choose Report. A report records pilot IDs, time and a predefined category. Repeated invalid inputs produce a review event. Database administrators can review `emberwake.safety_events` and set time-limited chat mutes in `emberwake.chat_mutes`. Private rooms store their own pilot IDs and salted scrypt password hashes. Choose a unique room password.

Server replay reduces the trust placed in clients. It cannot guarantee that every legal input came from a human or that two players acted independently. Check menu interactions, timing, prediction corrections, reconnects and simultaneous trade or combat under realistic latency and load. Run an independent review and plan for reports, abuse and moderation before a broad launch. Treat the runtime database login, session cookies, SMTP key and management credentials as secrets. Only the runtime keys listed in the [hosting guide](online/README.md) belong on the game server.

## Local saves and private identities

- The game stores solo saves and separate co-op saves in browser local storage. JSON exports contain game progress. They exclude player signing keys and session tokens. Back up your game before clearing site data.
- The Friends screen stores a display name and bookmarked server addresses locally. A new browser profile or server origin gets a different identity. The browser keeps a random signing seed in IndexedDB. Clearing it loses that identity, including access to the associated friends list. There is no account recovery service.
- Any script served from the same origin can read browser storage. Only visit hosts you trust. Use a dedicated origin for the game. Keep other applications and user-uploaded content off that origin.

## Move to mobile

The desktop on loopback can explicitly start sharing the solo game on a selected private IPv4 address. The game is visible to other devices that can reach it. HTTP on a LAN is unencrypted. Use only a trusted Wi-Fi network. Avoid public Wi-Fi. The optional save copy is kept in server memory for up to five minutes. The first browser to present the random token in the QR link can retrieve it once. Keep the code private and close access from **Stop sharing**. Starting the server manually with `--lan` keeps the LAN listener open until you stop the server. Phone transfers are separate from the HTTPS co-op service.

## Private servers

Run `npm run friends` or `node server.js --friends`. Keep the automatically generated invite private. Restarting generates a new invite and ends all sessions unless you configured a fixed `EMBER_INVITE`. Rotate a disclosed invite and restart. For network access use a trusted certificate and the exact HTTPS origin described in [the hosting guide](DEPLOYMENT.md). Keep keys, local data and environment files outside the public directory.

The host and other connected players can see a pilot's name, player ID, position, movement and selected weapon. Names are chosen by players and can repeat. Compare IDs when accepting requests. **The host can read messages.** Only mutually accepted friends can chat or send a healing pulse. Blocking removes friendship and hides each player from the other. The server queues up to 50 events per player in memory and discards acknowledged events. It persists IDs, names, friendships and blocks in `.friends/roster-SEED.json` relative to the server's working directory. Protect that directory and its backups.

Authentication uses [ML-DSA-65](https://csrc.nist.gov/pubs/fips/204/final) signatures through [@noble/post-quantum](https://github.com/paulmillr/noble-post-quantum). An invited browser signs a 30-second single-use challenge bound to the server origin, player ID and name. The host verifies the signature and issues a random session token held in memory. Idle sessions expire after 60 seconds. Keep HTTPS enabled to protect messages and tokens in transit. The post-quantum signature covers the login only. There is no end-to-end message encryption or guarantee of post-quantum transport security.

The host checks origin and host, limits requests and body sizes, validates inputs, checks friend and block lists, and enforces a proximity check and cooldown for healing. These limits suit small private games. On the campaign map, movement and progression come from each client. A modified client can misreport them.

In **Lantern Quay**, the private host handles movement, combat, inventory, guilds, trading and settlement actions. The host saves shared state in `.friends/frontier-SEED.json`. Treat this file as private alongside the roster. Campaign exports exclude it. The host controls the files and can change the world. Joining a guild or listing goods makes some activity visible to other pilots. Keep valuable assets and competitive play off these servers.

## Reporting an issue

Please use [GitHub private vulnerability reporting](https://github.com/orithellama/emberwake/security/advisories/new) if available. If unavailable, open a public issue requesting a private contact channel without including details. Include the affected version, platform, impact and a minimal reproduction privately. Omit real invites, credentials, signing seeds and personal saves.
