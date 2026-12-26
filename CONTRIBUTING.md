# Contributing to Emberwake

A reproducible bug report, a small fix, or a test of a tricky world seed all help. For a larger change, describe the player experience in an issue so others can weigh in early.

## Run a local voyage

Use Node.js 22 or newer with npm. From the repository root, run

```sh
npm ci
npm start
```

Open [Emberwake](http://127.0.0.1:4281/). The server serves the game directly from `public/`. Keep play and saves local by default. The Supabase migration is optional and unused by the game. Local development needs no credentials.

Each browser, host and port has its own save. Use **Settings → Export** before replacing a voyage. For a world bug, record the **World** number in Settings, the realm, the nearest landmark and the steps that trigger it.

## Test a change

- Run `npm test`. For a gameplay fix, add a focused case under `test/` with a fixed seed and the relevant starting state.
- For rendering, input or menu changes, leave the server running. In another terminal, run `npx playwright install chromium` once, then `npm run test:browser`. Screenshots go to `test-results/`.
- Check keyboard and touch controls where relevant. For a phone on trusted Wi-Fi, restart with `npm start -- --lan` and open the printed LAN address. Try rotating the phone while a menu is open.
- For input, fishing, camps and Realm menus run `npm run test:expansion`. Run `npm run test:space` for orbital travel, crew and planet landings. Both use the local game server. For shared gameplay run `npm run test:frontier` with loopback port 4291 free. It starts a disposable host and two browser profiles.
- For Home Screen changes, run `npm run test:app` on loopback. Set `WEBKIT` to a Playwright WebKit executable to repeat with that engine. Test installation and relaunch on an iPhone when possible. To redraw icons after a courier art change, run `node scripts/app-icons.js` while the local server is running.
- For visual changes, run `npm run test:graphics` and inspect `test-results/living/`. The optional `FFMPEG` executable path records a silent WebM preview using the MJPEG decoder and VP9 encoder. Its clock and fishing bite are accelerated. Keep seeded geography, navigation, map colors and shoreline artwork in sync.
- For map changes, run `npm run test:atlas`. Compare the median delay to the next frame separately from the time until all terrain has loaded.
- For guide and network features, run `npm run test:wiki`, `npm run test:mobile` and `npm run test:friends`. The latter two use temporary loopback ports 4289 and 4287.
- For save changes, load an older voyage, perform the affected action, reload and verify that progress survives.

## Open a pull request

Keep the change focused. Explain what players will notice, include the checks you ran, and mention anything you could not verify. Keep personal saves, credentials and generated test output out of the patch.

Project code uses the [MIT license](LICENSE). Contribute code you can share under those terms. For new art, audio, fonts or dependencies, include the source, license and any required attribution.
