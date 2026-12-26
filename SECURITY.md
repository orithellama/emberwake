# Security and privacy

Emberwake is a local game with optional, experimental co-op for trusted groups. Its multiplayer implementation has not received an independent security audit. Never expose a development server or a private invite in a public post.

## What stays on the device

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

In **Shared Frontier**, the host handles movement, combat, inventory, guilds, trading and settlement actions. The host saves shared state in `.friends/frontier-SEED.json`. Treat this file as private alongside the roster. Campaign exports exclude it. The host controls the files and can change the world. Joining a guild or listing goods makes some activity visible to other pilots. Keep valuable assets and competitive play off these servers.

## Reporting an issue

Please use [GitHub private vulnerability reporting](https://github.com/orithellama/emberwake/security/advisories/new) if available. If unavailable, open a public issue requesting a private contact channel without including details. Include the affected version, platform, impact and a minimal reproduction privately. Omit real invites, credentials, signing seeds and personal saves.
