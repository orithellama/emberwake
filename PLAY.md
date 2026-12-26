# Play Emberwake v2.2.2

You need Node.js 22 or newer. This download contains the game, Three.js and the font, illustrated wiki and player identity modules. There is no dependency installation step.

1. Extract the entire ZIP.
2. Open a terminal in the extracted `Emberwake` folder, next to `server.js`.
3. Run `node server.js`. Keep that terminal open.
4. Visit [http://127.0.0.1:4281](http://127.0.0.1:4281/) and choose **New Game**.

Click or tap the ground to walk. Select a person, door, chest, tree, ore vein or enemy to approach and act automatically. Move manually to stop. Walk north from the ship to visit town. Use **WASD** or the arrow keys to move. Press **E** to interact, **Space** to attack, **J** for the journal and **M** for the map. **H** opens the full field guide.

## Learn a spell or weapon

Press **Y** or tap the jeweled book. Pick a chapter, inspect an entry and choose **Equip**. The first page always opens to Magic. You can try Air dart immediately. Land hits to train mastery. Locked entries show the level you need.

| Chapter | Unlocks |
| --- | --- |
| Magic | Arc staff and Air dart at level 1, then Water lash, Earth spike, Spark, Fire bolt, Ice lance, Firewave, Death toll, Hellfire and Heaven’s light at levels 2–10 |
| Melee | Courier blade, Tide saber and Thorn dagger at Swordsmanship levels 1, 3 and 6 |
| Ranging | Comet bow, Kite longbow and Iron crossbow at Archery levels 1, 3 and 6. Craft a Comet bow first |
| Shooting | Pulse pistol, Rail rifle and Scattergun at Archery levels 1, 3 and 6 |

Press **Q** to cycle your selected melee weapon, firearm and spell. Slot **7** draws your bow. Each has a different **F** special. The book shows timing at your current gravity and base damage before enemy resistance, armor and temporary combat effects. Projectiles deal damage when they arrive. Low gravity slows them down. Check **Wiki** to compare worlds.

## Talk and trade

Tap a reply or press its number. Long conversations scroll above the choices. Press **Esc** to leave. **Friends → Chat** opens a private conversation with an online friend. The host can read messages.

At Honeyloaf and other specialty shops, select an item or service to see its cost and effect. At striped stalls, caravans and the lunar broker, choose **Buy** or **Sell**. Adjust quantity with **−**, **+** or **Max**. Watch the total because each unit changes local stock and can change the next price.

## Roads, rivers and campfires

- Follow the main trails between river valleys. Tap below a cliff to go around it. You can stand on a flat ledge and use the steps where a trail crosses a steep face.
- Pick a gap between fences and walk down the center aisle of a farm. You can still gather a plant or log by tapping it. Forests have more timber, quarries have more ore, and deserts have fewer supplies.
- Wade through pale streams. Deep channels stop walking and dodging. Tap dry ground across the water to find a nearby crossing. If the bridge is far away, zoom in on the map and follow the gold planks. A sky drake can fly across and land on the other bank.
- Tap the water itself to fish. You can leave three rods working while you explore.
- Pick dry ground for a camp. Rain makes the flame shrink, shortens its light and quiets the crackle over 18 seconds. You still have shelter and a checkpoint. The fire recovers after 12 seconds of dry weather.
- In **Settings**, High and Ultra let the game adjust detail to your frame rate. Tap **Auto** to switch to **Fixed**. Low caps drawing at 30 frames per second.

Before upgrading an existing world, use **Settings → Export** for a backup. When you load a save, the game looks for safe footing if a cliff, obstacle or deep water covers your old position. Check nearby ground for any camp that used to stand in the path of a road or river.

## Explore the world

1. Tap water or press **E** on the bank to set a line. Repeat up to three times. The rods stay behind. A bite waits for you, even across a save. Check **Backpack → Fish → Lines** and click a ready rod to collect it.
2. Open **Realm** with **L** or the crown. Select **Build mode** or press **Z**. Choose a structure, aim over dry ground and use **Place**. On a phone you can tap the spot twice. Turn or dismantle from the same toolbar.
3. Choose **Dispatch** and pin an event. Visit **Council** for trade and conflict, **Domain** to improve a settlement, **Professions** for workshops or **Companions** to tame, recruit, train and ride.
4. Use **X** for Survival, **R** for a timed guard and **V** to sneak. Choose a staff element in Spells. Hit with another element within four seconds to trigger a reaction.
5. Choose **Free flight** outdoors in safety. Use **Chart** for autopilot, **Ship** for crew, decor and fleet orders, and **E** to dock. Watch your fuel and engine. Choose **Return** to resume the campaign.

## Move to mobile

1. Connect the phone and computer to the same trusted Wi-Fi.
2. On the computer, choose **Move to mobile**. Optionally select your current solo save, then **Create link**.
3. Scan the QR code. On iPhone, open it in Safari. If the link includes a save, tap **Copy for app**. Choose **Load here** only if you want to keep playing in Safari.
4. In Safari, tap **Share → Add to Home Screen**. Leave **Open as Web App** on if shown. Tap **Add** and open the Emberwake icon. [Apple’s instructions](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios) cover the menu location.
5. For a copied save, tap **Bring a save**, paste the link, then select **Check link → Load copy**. Check link uses the single claim. The link expires after five minutes. Create another if necessary.

Keep your computer and sharing on to reopen a local HTTP game. Sharing closes after 30 minutes without requests. Choose **Create link** again to reopen access at the same address. Use **Stop sharing** when finished. To serve solo play manually on a trusted network use `node server.js --lan`.

**Saves** stay separate on the computer, in Safari and in the Home Screen app. To move an existing Safari game, use **Settings → Export** and choose **Bring a save → Import file** in the app. Back up your game before deleting the icon or changing the host address.

**Offline play** requires an installed web app served over trusted HTTPS on your phone. On first launch, stay connected until **Bring a save** says the solo game and wiki are ready offline. Friends and one-time transfers need a connection. Local Wi-Fi links use HTTP and require the host.

## On the ground and in orbit

Use **B** for the backpack, **U** for town building and **6** to light a fire for two wood. Stay near fire or inside a settlement between 20:00 and 05:00 to avoid night demons. Pin the capital from the journal to visit King Orren and take the shuttle to Vesper.

Approach the ship and press **E** to enter. Walk north to the helm. After the first guardian, craft the warp drive to unlock travel. Steer with WASD, hold Space to shoot and use Shift to dodge during flight. Disable the pirates for a chance to board their flagship and raid the hold.

Open **Wiki** for equipment, potions, special powers, monster tactics and planets. Use **Friends** on a private host to join a shared seed. To host one on this computer, run `node server.js --friends` and open the printed address. Read [the setup guide](DEPLOYMENT.md) for HTTPS on other devices.

Choose **Friends → Enter frontier** for a host-saved pilot, shared building, raids, shops, trading, guilds and optional PvP. That pilot stays on the host. Return with the same browser identity on the same origin and seed.

Campaign progress stays in that browser at that address. Use **Settings → Export** before clearing browser data or changing devices. Import your JSON save from Settings. Nothing syncs automatically.

[Source and controls](https://github.com/orithellama/emberwake) · [Report a problem](https://github.com/orithellama/emberwake/issues/new/choose)

The game code is MIT licensed. The bundled license texts are in `dist/licenses/`.
