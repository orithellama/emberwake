# Emberwake · The Lost Letters

[Download v2.2.2](https://github.com/orithellama/emberwake/releases/tag/v2.2.2) · [Play locally](PLAY.md) · [Hosting](DEPLOYMENT.md) · [Contribute](CONTRIBUTING.md) · [Security](SECURITY.md)

![A courier in the rose meadows of Bloomreach](docs/images/bloomreach.png)

A local-first adventure built with Three.js, native-resolution pixel art and Web Audio. You play a courier following the trail of your missing sister Nell. The old mailship has returned without her. Somewhere inside its broken bell, you hear two knocks.

## Play

Use Node.js 22 or newer and npm. From a source checkout run

```sh
npm ci
npm start
```

Open [the local game](http://127.0.0.1:4281/). The server binds to this computer by default. If you have the portable ZIP with the runtime files included, unzip it and run `node server.js` directly. No build, third-party account or API key is required. All game assets are served locally.

Select **Wiki** on the title screen, or open [the local illustrated guide](http://127.0.0.1:4281/wiki.html). Search by item name, material or effect. Filter equipment by slot or rarity, bookmark favorites, and reveal puzzle answers only when you want them.

For a phone, join the same trusted Wi-Fi and select **Move to mobile → Create link** on the host computer. Scan the QR code and play in landscape. You can include a single-use copy of your solo save. Claim it within five minutes. Keep the computer running. The original and copy progress separately. Close access with **Stop sharing**.

**On iPhone**, open the link in Safari and tap **Share → Add to Home Screen**. Leave **Open as Web App** on if shown, then tap **Add**. Use the Emberwake icon to launch without the Safari toolbar. If you included a save, tap **Copy for app** before installing and use **Bring a save** in the app. See [the phone guide](PLAY.md#move-to-mobile) for offline play and backups.

To serve solo play on all network adapters manually, stop the default server and run

```sh
npm start -- --lan
```

Open the LAN address printed in the terminal. The phone layout is landscape, with a rotated view if the device remains portrait. Fullscreen and orientation lock depend on browser support. You can also use a different port, for example `PORT=4282 npm start -- --lan` on macOS or Linux. LAN mode serves the game to devices that can reach that port. It does not share save files.

## New in [v2.2.2 · The Book of Magic](docs/releases/v2.2.2.md)

Press **Y** or tap the jeweled book to preview and equip 11 spells and nine weapons. Compare damage, speed, reach and specials at your current gravity. A shot takes longer to land on Vesper than in the capital.

| Book of Magic | Town market |
| --- | --- |
| ![Firewave and its special, Heat surge](docs/images/grimoire.png) | ![Buying supplies at Petalport Market](docs/images/market-counter.png) |

Conversations open at the bottom with animated portraits. Choose a numbered reply or tap it. At a shop, pick a listing to inspect it before you pay. Town stalls show stock, owned items and the exact price for a batch.

Roads now follow dry ground between rivers and meet both ends of a bridge. The farm rows block movement, ledges have solid faces, and fewer resources crowd the wilderness. See the [world generation audit](docs/world-audit.md) for the visual checks, measurements and save behavior.

| Silver Ruins | East Farmlands |
| --- | --- |
| ![A desert trail leads to the ruins](docs/images/silver-ruins.png) | ![Farm beds and fences line the path to the village](docs/images/farm-rows.png) |

## [v2.2.1 · The Living World](docs/releases/v2.2.1.md)

Follow a stream into a broad river. Sandy banks and public roads stay clear of tree trunks, logs and ore. Pale shallows slow your steps. Dark currents stop you, even during a dodge. Tap the far bank to look for a route over a raised bridge, or cross on a sky drake. Zoom in on the map to spot the gold planks.

| At the crossing | Evening in the capital |
| --- | --- |
| ![A wooden bridge above a river in the forest](docs/images/crossing.png) | ![The first lamps light up around the fountain](docs/images/evening.png) |

Watch the market close at dusk and villagers take shelter when it rains. A fire dims over 18 seconds in rain. Its coals still shelter you and recover over 12 dry seconds. The Professions panel tracks your next level. Bow hits now train Archery. Your courier plants their feet to cast a line, braces to parry, and can chain three distinct sword swings. [Watch the silent gameplay preview](https://github.com/orithellama/emberwake/releases/download/v2.2.1/Emberwake-v2.2.1-preview.webm).

Before upgrading, use **Settings → Export**. Older camps and characters may move to nearby safe ground where the riverbanks changed. Keep the same browser and address to continue.

## [v2.1.0 · Pocket Atlas](docs/releases/v2.1.0.md)

Open the map and start moving it while the land fills in around your position. The game also prepares nearby terrain as you walk. Pets give you more room when you turn. The quest tracker and wiki have lost their colored left stripes.

## [v2.0.0 · The Living Frontier](docs/releases/v2.0.0.md)

**Click or tap to play.** Select ground to walk there, a tree to keep chopping, an enemy to pursue and attack, or a door to go inside. Steer manually to stop. Tap water or press E by the shore up to three times. You can leave your rods, explore, then return to collect the fish.

| Camp placement on a phone | Free flight |
| --- | --- |
| ![Positioning a trail tent on clear ground](docs/images/building.png) | ![Moth at Copper Ring](docs/images/orbit.png) |

Open **Realm** with the crown button or **L**.

- **Dispatch** marks a timed encounter on your map. Follow the mint diamond to the marker. An unresolved breach can disrupt markets, and the Orchard Reaver can destroy a settlement.
- **Council** tracks trade, wars and truces. Watch prices change as local stocks run down. Merchants transport cargo between settlements. Send relief or dispatch your own army.
- **Domain** takes a house through village, town, city, kingdom and civilization. Grow crops, tend livestock, hire workers, collect taxes and build a spaceport. Town plots appear on the ground. Civic projects appear in the domain skyline and ledger.
- **Professions** tracks 24 skills up to level 99. Field work and paid lessons earn XP. Level 2 opens a workshop recipe for each skill.
- **Companions** lets you train a fox, ride a crown elk, hunt with a lynx, call a spirit, hatch a sky drake or assemble a mechanical beetle. Ask residents about their families. They remember favors and theft. Earn their trust to recruit them.
- **Survival** shows your needs, protection, weapons and spells. Bring light into the depths and watch for blood moons. Time a parry to weaken a guardian. Chain fire and frost to break armor.

Nearby residents follow daily routines. Distant populations, industry, supplies and conflicts update in batches every three game hours across four realms. Rest moves the calendar forward. Business deliveries, payroll and fishing require active play. Time stops when you quit.

**Free flight** opens a separate outer system from Realm, the hangar or the helm. Mine seams, refuel, hire crew, furnish your cabin, hunt bounties, run contraband and search derelicts. Survey three smaller planets and build colonies, a station and an escort fleet. The original Galaxy chart still carries you between the four campaign worlds.

## First trip

1. Walk north from the ship to visit the nearest town. Talk to the person behind the inn counter, check the guild board and light the waystone. Look for a mug over the inn door.
2. Follow the gold arrow to the village. Take Nell's letter, solve the two seals in order and fight the guardian. The journal tracks the next step.
3. Tap a tree and let the courier finish four or five chops. Mine an ore vein in three strikes and craft your warp drive after recovering the first sigil. Board with **E**, walk north to the helm and choose a destination on the Galaxy chart.
4. Venture off the main route to find the eight fieldbook encounters and optional five-floor expeditions in quarries and ruins.

Each world seed places the four story landmarks at different bearings and distances. Crossing a region streams more terrain. Towns, their roads, encounters, interiors and the story are assembled from designed layouts and scripts. Each planet has continuous land, with space travel between planets. The terrain is traversable, including shallow rivers. Watch for a bite in **Backpack → Fish → Lines**. Cook at a campfire and rest to set your checkpoint.

## Life between voyages

| World | Gravity | Local currency | Capital |
| --- | ---: | --- | --- |
| Bloomreach | 1.00 g | Dewmarks | Petalport |
| Cinderdeep | 1.45 g | Hellfire | Furnace Row |
| Highmere | 0.62 g | Skychimes | Aureole |
| The Hush | 0.82 g | Dark Gold | Last Watch |
| Vesper, the moon | 0.22 g | Dark Matter | Vesper |

Lower gravity lengthens dodges and increases walking speed. Crowns work across worlds. Find regional money in chests, from every fourth timber or ore harvest, and from kills. Ordinary monsters pay two crowns. Amberheart resin, Starhearts and Eclipse pearls are reserved for high-tier projects. Each rare component has a guaranteed drop after a dry spell. Check **Wallet** for exchange rates, trader seals and material crates. Distill Dark Matter at the Vesper still or earn it from guardian and vault rewards.

- **Make a home.** Head into open country with 6 heartwood, 2 star ore and 10 crowns. Use **Backpack → Town** to place a house, set a return point and expand up to ten buildings on each planet. Collect production from the ledger.
- **Survive the night.** Dusk starts at 18:00. From 20:00 until 05:00, twelve seconds outside shelter draws a night demon. More arrive every fourteen seconds, up to three. Stay within 72 pixels of fire, enter a settlement or reach the landing site to banish them. Slot 6 makes a campfire for 2 heartwood. Ordinary enemies remain dangerous.
- **Investigate The Black Post.** Pin the capital from the journal, meet King Orren and trace a suspicious ledger to the east shuttle. Your decisions determine the ending and its daily reward.
- **Explore the ship.** Visit the hold, sleep in your bunk to set a checkpoint, or install three tiers of blink engine, medbay, salvage scanner and warp core improvements. Installed modules carry across hulls.
- **Intercept pirates.** Between planets, steer around comets and shoot the pirate escorts and flagship. Board the disabled ship, find both deck relays and reach the treasury. You can skip the encounter and land without the bounty.

| The capital | Inside the mailship |
| --- | --- |
| ![Petalport](docs/images/petalport.png) | ![Moth's crew deck](docs/images/cabin.png) |
| **Vesper** | **The illustrated wiki** |
| ![The lunar skyline](docs/images/vesper.png) | ![The wiki and gear catalogue](docs/images/wiki.png) |

| Pirate interception | Treasury deck |
| --- | --- |
| ![Dogfight above Cinderdeep](docs/images/dogfight.png) | ![Boarding the flagship](docs/images/raid.png) |

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Walk | Click ground, WASD or arrows | Tap ground or left thumbstick |
| Interact, fish or gather | Click a target or E | Tap a target or context prompt |
| Attack | Click an enemy or hold Space | Tap an enemy or hold attack |
| Book of Magic and weapons | Y | Jeweled book |
| Guard and parry | R | Shield |
| Survival and stealth | X and V | Realm → Survival |
| Events and professions | L | Crown |
| Build a camp | Z | Realm → Build mode |
| Change fighting style | Q | Weapon icon |
| Special attack | F | Star |
| Dodge or blink | Shift or T | Boots or portal |
| Select tools and use supplies | 1–7 | Quick slots |
| Inventory, gear and crafting | B, G, C | Backpack tabs |
| Skills, quest and fieldbook | K, J | Portrait or journal |
| World map and galaxy | M | Minimap |
| Town and return points | U | Backpack → Town |
| Friends and chat | P | Friends icon |
| Settings and pause | Esc | Cog |

A mint pin takes priority over the story arrow and clears when you arrive. Light waystones in person to unlock fast travel from the map. Recall returns you to the ship. Leave combat before travelling.

The [wiki](http://127.0.0.1:4281/wiki.html) has 3,787 illustrated entries. The game generates 3,360 named equipment designs from 12 local materials, seven equipment types, eight engravings and five rarities. Gear bonuses affect combat and harvesting. Look up a spell or weapon to compare its attack timing across all four realms and Vesper. Ship designs share your fleet upgrades.

| Guardian | Permanent trophy |
| --- | --- |
| Briar Stag | Briarheart restores up to 4 health per kill |
| Iron Maw | Cinder Coil adds 3 damage per hit |
| Gilded Heron | Heron Plume cuts Blink cooldown to 2 seconds |
| Lantern Eater | Lowbell Chime prevents one lethal blow per game day |

## Play with friends

Start `npm run friends` and open [the private server](http://127.0.0.1:4283/). Select **Friends**, choose a pilot name and use the invitation from the host terminal. Try two browser profiles for a local test. For friends on other devices follow the [HTTPS setup](DEPLOYMENT.md). No public servers are bundled.

Up to 16 connected pilots can explore the same seed, see one another, add or block friends, send online messages and heal nearby friends. On the campaign map each pilot keeps separate combat, quests, loot, construction and saves.

Select **Friends → Enter frontier** to play together in a host-managed world. Gather in Lantern Quay, pool materials for shared buildings, trade with other pilots, list wares, form guilds and alliances, and fight a cooperative boss. PvP is opt-in. The host tracks settlement and pilot progress per seed. The frontier uses separate inventories and characters. The host can read messages. This is experimental private co-op. See [security and privacy](SECURITY.md) for identity and hosting details.

<details>
<summary>Inside an inn and a guardian vault</summary>

| The Drowsy Fox | The Briar Stag |
| --- | --- |
| ![Inside the inn](docs/images/inn.png) | ![The first guardian fight](docs/images/guardian.png) |

</details>

## Saves and settings

The solo slot is `emberwake:slot:1` in browser local storage. Autosave runs on important actions and every four seconds during play. Different browsers, devices, hosts and ports use separate storage. Use **Settings → Export** and **Import** to copy or back up a voyage. Clearing browser data removes local progress.

The first island-format save encountered is backed up as `emberwake:backup:islands` before conversion. Its pilot, inventory, levels, story, ship and matching major-site progress carry forward. Old wilderness camps and positions stay in the backup. The converted player returns to port. Use **Export backup** to retrieve the original JSON.

There is no active cloud sync. An optional, unapplied Supabase schema lives in `supabase/migrations/001_emberwake_saves.sql`. It defines one JSON save per authenticated user and slot, with row-level policies. A later cloud client will need authentication, sync and conflict handling.

Low uses crisp pixels and caps rendering at 30 FPS. High uses a 2× edge filter. Ultra uses a 3× output with additional glow. High and Ultra use adaptive graphics by default. Choose **Fixed** in Settings to keep the selected detail level or use Low for slower devices. On browsers without WebGL2 the game can draw sprites with Canvas 2D and omit the GPU filters.

## Development

- `public/path.js`, `public/build.js` and `public/fishing.js` handle click routes, camps and lines.
- `public/realms.js`, `public/professions.js`, `public/companions.js` and `public/adventure.js` manage towns, training, followers and survival.
- `public/space.js` runs the outer system. `frontier.js` is the shared simulation served by `party.js`.
- `public/world.js`, `public/districts.js` and `public/art/continents.js` generate and populate the world.
- `public/game.js`, `public/enemies.js` and `public/bosses.js` run simulation, combat and progression.
- `public/town.js`, `public/services.js`, `public/wilds.js`, `public/contracts.js` and `public/lore.js` hold dialogue, quests and town services.
- `public/view.js`, `public/art/`, `public/maps.js` and `public/sound.js` render the game, map and soundscape.

Run `npm test` for the Node tests. For browser tests, install dev dependencies with `npm ci`, run `npx playwright install chromium`, start the local server and run `npm run test:browser` in a second terminal. The runner accepts a `CHROMIUM` executable path and a `GAME_URL` override. It uses isolated test profiles and writes screenshots under `test-results/`.

Run `npm run test:graphics` for fixed river crossings, lighting, weather, animation, touch layouts and the Canvas fallback. Set `WEBKIT` to a Playwright WebKit executable to repeat in that engine.

Run `npm run test:app` for the Home Screen interface and offline launch. Run `npm run test:atlas` for map timing, gestures, pinning and the fallback for browsers without workers. Set `BASELINE_URL` to a second running build to compare opening times.

Run `npm run test:expansion` for click and touch actions, `npm run test:space` for free flight and `npm run test:frontier` for shared raids and trade. Run `npm run test:wiki` for the illustrated guide, `npm run test:flight` for pirate boarding, `npm run test:mobile` for same-network save transfer over a loopback fixture and `npm run test:friends` for an isolated two-player server. Run `npm run build` for static files or `npm run package` for the portable ZIP and checksum. See [deployment and release instructions](DEPLOYMENT.md).

## License and assets

The project code uses the [MIT license](LICENSE). Three.js, qrcode-generator and the Noble libraries use MIT. Jersey 10 uses the SIL Open Font License. Their license files are in the corresponding npm packages. Original code draws the world and sprites. The title illustration and soundtrack were generated for this game. The environmental audio and action effects are synthesized during play.
