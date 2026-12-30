# Running and hosting Emberwake

Run the commands below from `play-web` in a source checkout. The Fly configuration, Docker build context and standalone wiki all live here.

[emberwake.world](https://emberwake.world/) runs the online game. The [illustrated wiki](https://wiki.emberwake.world/) has its own Vercel project. Solo and private co-op are separate, unranked installations.

## Official World 1

Use the [hosting guide](online/README.md) for the Fly process and run the [SQL files](supabase/migrations) in order, 002 through 004. Existing installations of 002 only need 003 and 004. Active sessions are cached in Node and restored from sealed database records. Campaigns, world snapshots, social links and rankings live in PostgreSQL. Supabase sends sign-in emails through Resend. The website and its WebSockets use one origin.

| Command from a source checkout | Purpose |
| --- | --- |
| `npm ci` | Install the locked build and runtime dependencies. |
| `npm run online:local` | Start a temporary online sandbox on [port 4360](http://127.0.0.1:4360/). It trusts names and loses progress at exit. Keep it on loopback. |
| `npm run online:check` | Read the production configuration and check Supabase access without taking a seat or a world lease. |
| `npm run build:online` | Generate the matched hosted client in `dist/` and server simulation in `release/engine.mjs`. |
| `npm run package:online` | Rebuild and package the VM release as `release/Emberwake-World1.tar.gz`. |

World 1 has 100 seats on seed 413. The hosted title opens **Play online → email sign-in → first-time character creation → world selection**. A single account keeps its character and campaign across future official worlds on that same seed. The server replays sequenced control batches in fixed 1/30-second steps. Clients predict locally and request checkpoints without uploading saves. Town supplies, combat kit and activity levels stay in their world. The online XP board adds newly earned campaign XP to group XP and counts raid XP once.

Deploy client and engine from the same commit. Follow the [scheduled release instructions](online/README.md#2-updating-the-fly-game-server) to warn players, save active worlds and wait for the replacement. Run `npm run test:update` after packaging to simulate the handoff locally. Check the [protocol and verification instructions](online/protocol.md) before rollout. Test new and returning accounts, world occupancy and mutual friend presence, movement and menu prediction under latency, reconnects and bank transfers. Check social controls with **P**. Open the map with **M** and with **E** at a waystone. Test all three **Teleports** destinations, **Trade & raids**, **Wilderness** and **Duel Arena**. Confirm that bank protection works during PvP. Run a sustained mixed workload before opening all 100 seats. The short loopback load test only checks part of that workload.

## Standalone wiki

The official Fly title loads three public files from the wiki's regional caches. These are the title artwork, the Jersey font and the site icon. Their URLs under `/media/` contain a content hash and cache for one year. Rebuild and publish the wiki **before** Fly when any of those files change. Verify the three URLs listed in `wiki-site/dist/media/` return HTTP 200 on `https://wiki.emberwake.world/media/` with the game origin allowed. If the CDN is unavailable, the menu can use Fly's copies. Private hosts and local tests use their own files. All game scripts, sign-in and account data stay on the game origin.

The project `orithellama/emberwake-wiki` serves a static build of the field guide. The standalone site reads the same catalogue, recipes and art as the in-game wiki. It has its own browser storage for saved entries and checklists. Shared links work at both `/` and `/wiki.html`, including [weather forecasts](https://wiki.emberwake.world/#guide-weather).

After `npm ci`, run `npm run build:wiki` to regenerate `wiki-site/dist/` from the current source. To preview, run `python3 -m http.server 4369 --bind 127.0.0.1 --directory wiki-site/dist` and open [the local wiki](http://127.0.0.1:4369/). With Chromium installed for Playwright, run `npm run test:wiki-site` in a second terminal.

The 82 chapter screenshots and their matching maps use World 1, seed 413. When changing the campaign or terrain, run `node scripts/wiki-scenes.js` from `play-web` and review the updated `public/wiki-scenes.js` and WebPs before rebuilding. Run `node scripts/wiki-banner.js` to refresh the illustrated header after artwork changes. Both scripts use Playwright Chromium and accept a `CHROMIUM` executable path. The capture scripts run only during asset maintenance. Visitors load pictures as they browse.

To publish, sign in to Vercel with access to the project and run these commands from the checkout. Check the dry run for only `vercel.json` and the contents of `wiki-site/dist/`.

```sh
npm run build:wiki
npx vercel@68.9.0 deploy --cwd wiki-site --scope orithellama --project emberwake-wiki --prod --dry
npx vercel@68.9.0 deploy --cwd wiki-site --scope orithellama --project emberwake-wiki --prod
WIKI_URL=https://wiki.emberwake.world npm run test:wiki-site
```

The wiki has no Git auto-deploy. Use the scoped command above after content or design changes. The game build at the repository root in `dist/`, the server, co-op services and player data stay outside the wiki upload.

## Local development

Use Node.js 22 or newer and npm. From a source checkout, run `npm ci`, then `npm start`. Visit [the game](http://127.0.0.1:4281/) or [the illustrated wiki](http://127.0.0.1:4281/wiki.html). Stop with Ctrl+C. A release ZIP already bundles the runtime files, so run `node server.js` from its extracted folder.

For single-player on another device, use `node server.js --lan` on a trusted network and open the LAN address printed in the terminal. The phone and computer have independent saves. Use Settings to export and import a voyage between them.

## Private co-op

From the checkout after installation, or from the extracted release, run

```sh
npm run friends
```

Open [the friends server](http://127.0.0.1:4283/) and choose **Friends**. Enter a name and the invite printed in the terminal. Test with two different browser profiles or one regular and one private window. **P** opens the roster. A second tab with the same identity replaces its previous login.

Choose **Friends → Enter Lantern Quay** on each client to join the same host-managed village. Each pilot has a separate town inventory, vault and activity level. Campaign saves and solo exports remain local. The host stores shared pilot inventories, guilds, listings, projects, territory owners and raid state in `.friends/frontier-SEED.json` alongside the roster. Keep one server process per data directory and use the same seed and origin when resuming.

The host also saves `.friends/roster-SEED.json` and `.friends/trials-SEED.json`. Each file has a private `.bak` copy of the previous distinct save. On first save the backup matches the primary. On startup the host checks each file separately and restores a missing or damaged file from its validated backup. It logs the recovery and keeps damaged contents in `.corrupt`. This can roll back the last change in that file. Unsupported versions or two unusable copies stop startup so you can restore your data.

Stop the host before copying or restoring the entire `.friends` directory. Keep an independent backup in case of disk loss or damage to both copies.

For other devices, use a dedicated HTTPS origin that all clients can resolve and a certificate they trust. Keep the service on a trusted private network, restrict inbound access, and run as an unprivileged user. Example for a POSIX shell with your own host name and TLS files

```sh
EMBER_CERT=/path/to/fullchain.pem EMBER_KEY=/path/to/private-key.pem \
EMBER_ORIGIN=https://game.example.org:4283 \
node server.js --friends --lan
```

Give friends the exact origin without a trailing slash and privately share the invite. They open that origin before joining. **Add server** saves a bookmark and **Open** visits the bookmarked origin. The game sends invites only to its own host. Network co-op requires both TLS files and an explicit origin. Do not send an invite over a plain network connection.

| Setting | Default | Meaning |
| --- | --- | --- |
| `PORT` | 4281, 4282 for preview, 4283 for friends | Listening port, also used in the origin |
| `EMBER_SEED` | 413 | Integer from 0 to 4294967295. Each seed has its own roster and co-op save |
| `EMBER_INVITE` | Random per start | Optional private 16–128 character invite. Supply via secure process environment |
| `EMBER_ORIGIN` | Loopback URL | Exact scheme, host and non-default port used by players |
| `EMBER_CERT`, `EMBER_KEY` | Unset | Paths to the certificate chain and matching private key |

The server reads process environment variables directly. Keep the working directory writable for `.friends/`. Restrict access to roster and town data files. No database or external identity provider is required. See [security and privacy](SECURITY.md).

## Standalone solo build

1. Run `npm ci`, `npm test` and `npm run build`.
2. Run `npm run preview` to serve the new `dist/` locally on [port 4282](http://127.0.0.1:4282/).
3. When you choose to deploy solo play, publish only the contents of `dist/` to a static HTTPS host. Keep `index.html`, `wiki.html`, `licenses/`, modules, audio and fonts together. Serve JavaScript as `text/javascript`, the manifest as `application/manifest+json` and audio as `audio/wav`. Keep `sw.js` and `manifest.webmanifest` beside `index.html`. Allow revalidation of these files and avoid redirects for game assets. Use the security headers in `server.js` as a reference. Refresh cached modules together after upgrades.
4. Check New Game, the wiki, save and reload, a touch screen and audio after a user gesture. A new origin starts with fresh browser storage.

Installed apps on a secure origin cache the solo game and wiki after the initial load. The worker only serves known static assets. It ignores POST requests, save transfers and party data. A new build changes the worker revision. Close open sessions and reopen the app to activate a downloaded update. On iPhone, [add the game to the Home Screen](PLAY.md#move-to-mobile), then verify the **Bring a save** status and reopen offline. An ordinary HTTP LAN address requires the host to be reachable each time you open it.

A static host serves solo play and the wiki. Friends requires the Node server and its same-origin POST endpoint at `/party`. For a built checkout you can run `node server.js --dist --friends` and use the printed address. Official play requires a separate long-running Node service.

## Release packaging

Run `npm run package` on a system with the `zip` command. It rebuilds the game and writes a portable ZIP and SHA-256 checksum under `release/`. Check with `shasum -a 256 -c Emberwake-v3.1.0.zip.sha256` in that directory. Extract to a clean directory, launch `node server.js`, verify the wiki and check two private co-op profiles before distributing. Keep release notes in `docs/releases/`.
