# Play Emberwake v1.3.0

You need Node.js 22 or newer. This download contains the game, Three.js and the font, illustrated wiki and player identity modules. There is no dependency installation step.

1. Extract the entire ZIP.
2. Open a terminal in the extracted `Emberwake` folder, next to `server.js`.
3. Run `node server.js`. Keep that terminal open.
4. Visit [http://127.0.0.1:4281](http://127.0.0.1:4281/) and choose **New Game**.

Walk north from the ship to visit town. Use **WASD** or the arrow keys to move. Press **E** to interact, **Space** to attack, **J** for the journal and **M** for the map. **H** opens the full field guide.

## Move to mobile

1. Connect the phone and computer to the same trusted Wi-Fi.
2. On the computer, choose **Move to mobile**. Optionally select your current solo save, then **Create link**.
3. Scan the QR code or copy the link. Claim a save within five minutes. Keep the host running, play in landscape, and use **Stop sharing** when finished.

Sharing serves the game over local HTTP. Use a private network you trust. To serve solo play manually use `node server.js --lan`.

## On the ground and in orbit

Use **B** for the backpack, **U** for town building and **6** to light a fire for two wood. Stay near fire or inside a settlement between 20:00 and 05:00 to avoid night demons. Pin the capital from the journal to visit King Orren and take the shuttle to Vesper.

Approach the ship and press **E** to enter. Walk north to the helm. After the first guardian, craft the warp drive to unlock travel. Steer with WASD, hold Space to shoot and use Shift to dodge during flight. Disable the pirates for a chance to board their flagship and raid the hold.

Open **Wiki** for equipment, potions, special powers, monster tactics and planets. Use **Friends** on a private host to join a shared seed. To host one on this computer, run `node server.js --friends` and open the printed address. Read [the setup guide](DEPLOYMENT.md) for HTTPS on other devices.

Progress stays in that browser at that address. Use **Settings → Export** before clearing browser data or changing devices. Import your JSON save from Settings. Nothing syncs automatically.

[Source and controls](https://github.com/orithellama/emberwake) · [Report a problem](https://github.com/orithellama/emberwake/issues/new/choose)

The game code is MIT licensed. The bundled license texts are in `dist/licenses/`.
