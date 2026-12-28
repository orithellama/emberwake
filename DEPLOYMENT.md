# Running and hosting Emberwake

This release runs locally. The repository workflow tests and packages the game. It performs no deployment.

## Local development

Use Node.js 22 or newer and npm. From a source checkout, run `npm ci`, then `npm start`. Visit [the game](http://127.0.0.1:4281/) or [the illustrated wiki](http://127.0.0.1:4281/wiki.html). Stop with Ctrl+C. A release ZIP already bundles the runtime files, so run `node server.js` from its extracted folder.

For single-player on another device, use `node server.js --lan` on a trusted network and open the LAN address printed in the terminal. The phone and computer have independent saves. Use Settings to export and import a voyage between them.

## Private co-op

From the checkout after installation, or from the extracted release, run

```sh
npm run friends
```

Open [the friends server](http://127.0.0.1:4283/) and choose **Friends**. Enter a name and the invite printed in the terminal. Test with two different browser profiles or one regular and one private window. **P** opens the roster. A second tab with the same identity replaces its previous login.

Choose **Friends → Enter frontier** on each client to join the same host-managed village. Each pilot starts with a separate frontier inventory. Campaign saves and solo exports remain local. The host stores shared pilot inventories, guilds, listings, projects, territory owners and raid state in `.friends/frontier-SEED.json` alongside the roster. Keep one server process per data directory and use the same seed and origin when resuming.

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

The server reads process environment variables directly. Keep the working directory writable for `.friends/`. Restrict access to roster and frontier files. No database or external identity provider is required. See [security and privacy](SECURITY.md).

## Static build for future hosting

1. Run `npm ci`, `npm test` and `npm run build`.
2. Run `npm run preview` to serve the new `dist/` locally on [port 4282](http://127.0.0.1:4282/).
3. When you choose to deploy solo play, publish only the contents of `dist/` to a static HTTPS host. Keep `index.html`, `wiki.html`, `licenses/`, modules, audio and fonts together. Serve JavaScript as `text/javascript`, the manifest as `application/manifest+json` and audio as `audio/wav`. Keep `sw.js` and `manifest.webmanifest` beside `index.html`. Allow revalidation of these files and avoid redirects for game assets. Use the security headers in `server.js` as a reference. Refresh cached modules together after upgrades.
4. Check New Game, the wiki, save and reload, a touch screen and audio after a user gesture. A new origin starts with fresh browser storage.

Installed apps on a secure origin cache the solo game and wiki after the initial load. The worker only serves known static assets. It ignores POST requests, save transfers and party data. A new build changes the worker revision. Close open sessions and reopen the app to activate a downloaded update. On iPhone, [add the game to the Home Screen](PLAY.md#move-to-mobile), then verify the **Bring a save** status and reopen offline. An ordinary HTTP LAN address requires the host to be reachable each time you open it.

A static host serves solo play and the wiki. Friends requires the Node server and its same-origin POST endpoint at `/party`. For a built checkout you can run `node server.js --dist --friends` and use the printed address. The Supabase migration is an optional design for future work and stays unapplied.

## Release packaging

Run `npm run package` on a system with the `zip` command. It rebuilds the game and writes a portable ZIP and SHA-256 checksum under `release/`. Check with `shasum -a 256 -c Emberwake-v3.0.0.zip.sha256` in that directory. Extract to a clean directory, launch `node server.js`, verify the wiki and check two private co-op profiles before distributing. Keep release notes in `docs/releases/`.
