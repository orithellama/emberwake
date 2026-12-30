# Emberwake for iPhone

Play the full [online game](https://emberwake.world/) on iPhone in either landscape orientation. This Xcode project uses Swift, UIKit and WKWebView. The app loads the live game, so web updates apply to iPhone too. Your existing account, courier, friends, private servers and progress carry over. An internet connection is required.

To sign in with your phone or tablet camera, tap **Scan QR code** in the app. On a device already signed in by email, open [Worlds](https://emberwake.world/worlds) and choose **Pair device**. Scan the code, enter the four digits on the original device and confirm the pilot name in the app. Camera access is optional. The system Camera app opens a separate browser session.

## Run the app

1. Keep the Apple source folders together. Open [Emberwake.xcodeproj](Emberwake.xcodeproj) on a Mac with a compatible Xcode and iOS SDK.
2. Select **Emberwake**, choose an iPhone simulator running iOS 16 or newer and press **Run**. For a physical iPhone, choose your team under **Signing & Capabilities**. Forks should use their own unique bundle identifier.
3. Choose **Play online** and enter your emailed code in the app. Safari and the app have separate sessions. Create a courier if prompted, then tap a world.

The app uses the server's normal session cookie in a persistent WebKit data store. Keep database passwords, API keys, Apple signing files and server environment files out of the app. To run your own service, follow the [hosting guide](../play-web/online/README.md) and change the HTTPS origin in `GameSite` in [GameSite.swift](../play-apple/GameSite.swift).

## Controls

Move with your left thumb while tapping the hotbar or an action with your right. Hold a hotbar slot to edit it. The action button changes according to what's nearby. Use **Settings → Controls** on the main menu to view the gamepad bindings, toggle haptic feedback or increase the stick dead zone if your character drifts, or **Share** to send the game link. Press and hold the app icon for shortcuts to online play, servers and highscores.

| Controller | In game |
| --- | --- |
| Left stick or D-pad | Move |
| A / B | Interact / dodge |
| X or right trigger | Attack |
| Y | Special attack |
| Left trigger | Guard |
| Left / right shoulder | Switch weapon / teleport |
| Options / Menu | Map / game menu |

Use the touchscreen for forms, menus and chat. If the connection fails, try again or return to the main menu. Rejoining a world restores your server save.

## Test against a temporary world

Start the disposable local demo from the repository root with Node.js 22 or newer.

```sh
cd play-web
npm ci
npm run build:online
PORT=4498 node server.js --online-local --dist
```

In Xcode, choose an iPhone 16 Pro simulator and press **Test**. The UI tests cover native retry, title settings, rotation, local character creation and world entry. The world test skips if the demo is unavailable. Restart the demo to reset its players between runs.

For manual local play, set the scheme's Run environment variable `EMBER_TEST_PORT` to `4498`. Only Debug simulator builds accept this option, which always uses loopback. Remove it to use the live site.

GitHub Actions builds an unsigned device app, compiles the UI tests and packages an iPhone Simulator build. To run the simulator build from the workflow artifacts, unzip it and drag Emberwake.app onto a running iPhone simulator. Distribution requires your own signing and release process. The source is available under the [MIT license](../LICENSE).
