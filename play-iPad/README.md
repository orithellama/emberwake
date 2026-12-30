# Emberwake for iPad

Play the live [Emberwake game](https://emberwake.world/) in either landscape orientation on iPadOS 16 or later. Your character, worlds and progress use the same account as the website. Sign in once inside the app. WebKit keeps the session on this device. An internet connection is required.

To sign in with your phone or tablet camera, tap **Scan QR code** in the app. On a device already signed in by email, open [Worlds](https://emberwake.world/worlds) and choose **Pair device**. Scan the code, enter the four digits on the original device and confirm the pilot name in the app. Camera access is optional. The system Camera app opens a separate browser session.

## Build and play

1. Check out the repository and open `play-iPad/Emberwake.xcodeproj` in Xcode 16 or later. Keep `play-apple` and `play-mobile-iOS` alongside this folder. The app references the shared WebKit client, controller support, launch screen, icon and privacy manifest directly.
2. Choose **Emberwake** and an iPad simulator. For a physical iPad, select your team in **Signing & Capabilities** and use a bundle identifier registered to that team.
3. Run, tap **Play**, sign in and select your world. No server credentials belong in this project.

## Controls

Move with your left thumb while tapping a hotbar slot with your right. Open **Settings → iPad → Controls** to see controller bindings and adjust stick drift. A connected keyboard keeps the game's movement and combat keys.

| Shortcut | Action |
| --- | --- |
| ⌘1 | Play online |
| ⌘2 | My servers |
| ⌘3 | Highscores |
| ⌘G | Show or hide the floating wiki |
| ⌘/ | Open controls |
| ⇧⌘S | Share the game link |

Leave the world before switching screens with ⌘1–3. The shortcut handler checks for text entry in chat, sign-in fields and wiki search.

Tap **Wiki**, choose **Guide** in Settings or press ⌘G to keep a walkthrough beside your game. Use the toolbar with touch or a pointer to go back, return to the wiki home, move the panel to the other side, resize it or close it. The game keeps running, so find a safe place to read. The panel loads only the official wiki and has no access to the game's native bridge.

## Run the UI tests

Start a disposable online world from the repository root in a terminal.

```sh
cd play-web
npm ci
npm run build:online
PORT=4499 node server.js --online-local --dist
```

Choose **Product → Test** on an iPad simulator. The tests check connection recovery, the controls sheet, guide placement and sizing, landscape rotation and entering a local world. The gameplay test skips when the local server is unavailable. Only a debug simulator build accepts `EMBER_TEST_PORT` to override the game origin. Release builds always connect to Emberwake.
