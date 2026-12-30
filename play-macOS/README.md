# Emberwake for macOS

Emberwake runs on Intel and Apple silicon Macs with macOS 13 or later. The AppKit client uses WebKit to play on [emberwake.world](https://emberwake.world/). An internet connection is required. Sign in with your existing account and select a world to continue your character. Sign out on shared computers using the world selector.

## Play on Mac

| Shortcut | Action |
| --- | --- |
| ⌘0 | Return to the game window |
| ⌘1 / ⌘2 / ⌘3 | Main menu, world selector or My Servers |
| ⌘4 / ⌘5 | Open Highscores or Wiki in a separate window |
| ⌘, | Show controls and adjust controller stick sensitivity |
| ⌃⌘F | Enter or exit full screen |
| ⌘R | Retry or refresh outside the world |

Use **Settings → Leave world** before changing worlds. The app protects an open play session from reloads and menu shortcuts and asks before closing the game window. Highscores and the Wiki can stay open while you play. Game and Highscores share the app's WebKit session. The Wiki uses temporary storage.

Move with WASD or arrow keys. Use E to interact, Space to attack, Shift to dodge, R to guard and Q to switch weapons. Press Enter for chat or right-click another player for player actions.

Connect a compatible gamepad before or during play. Use the stick or D-pad to move, A to interact, B to dodge, X or RT to attack, LT to guard, Y for your special, LB to switch weapons and RB for mobility. Click the left stick to sneak or the right stick for your backpack. Menu opens settings and Options opens the map. After changing windows, release held buttons and center the stick to resume. If your character drifts, select a larger dead zone in **Emberwake → Controls**.

## Build

Open `Emberwake.xcodeproj` in Xcode 16 or later. Select **Emberwake → My Mac**, then Run. Keep the sibling `play-apple` and `play-mobile-iOS` directories alongside this project. They provide the shared site policy, controller support, artwork and privacy manifest. No packages, backend keys or server credentials are required.

Build a universal binary in `play-macOS` with this command.

```sh
xcodebuild -project Emberwake.xcodeproj -scheme Emberwake \
  -configuration Release -destination generic/platform=macOS \
  -derivedDataPath /tmp/ew-mac-client build
```

The app is in `/tmp/ew-mac-client/Build/Products/Release/Emberwake.app`. The project signs locally by default. This build has no Developer ID signature or notarization. For public distribution, configure a signing team and unique bundle identifier, archive in Xcode and sign and notarize with your Developer ID.

## Test

Run the routing and recovery policy tests from `play-macOS`.

```sh
xcodebuild -project Emberwake.xcodeproj -scheme Emberwake \
  -destination platform=macOS test -only-testing:EmberwakeTests
```

The UI tests exercise a failed connection, retry and native controls. For the additional online flow, start a fresh local demo from `play-web` in the full repository after installing web dependencies and building the game.

```sh
PORT=4501 node server.js --online-local --dist
```

In Xcode, run the tests with ⌘U. The online test skips if the demo is absent. For manual testing, add `EMBER_TEST_PORT=4501` under **Edit Scheme → Run → Arguments → Environment Variables**. Only Debug builds accept the loopback override. Release builds always use the configured HTTPS site in `../play-apple/GameSite.swift`.
