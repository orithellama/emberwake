# Emberwake · The Lost Letters

[![Emberwake · The Lost Letters](play-web/public/emberwake-share.png)](https://emberwake.world/)

[Play online](https://emberwake.world/) · [My servers](https://emberwake.world/my-servers) · [Highscores](https://emberwake.world/highscores) · [Wiki](https://wiki.emberwake.world/) · [Player guide](play-web/PLAY.md)

Your sister Nell vanished seven years ago. Her mailship **Moth** just landed in a meadow on Bloomreach. The child in the hold says it’s been nine days.

Explore planets, develop 36 skills, uncover hidden letters and build a settlement. Play through your own story alongside other couriers. Form parties, join a guild, trade at the Quay Exchange or enter the duel arena. [Explore all the game features and skills](play-web/README.md).

**Playing on a second device?** Open [Worlds](https://emberwake.world/worlds) where you signed in by email, then choose **Pair device**. Use **Scan QR code** on the new device and confirm the four digits on the first one.

## World v1.0

All World 1 testers start at level 1 with a fresh pack and a new story. Keep your pilot name and appearance. [Read the launch notes](play-web/docs/releases/world-v1.0.md).

## Things to try in World 1

- Find the landing’s Slayer master, hunt undead packs and raid the pirate village for a chart to the lighthouse.
- Set one return point in **Map → Places → Explored**. Open **My settlement → Respawn** for regions on other planets.

- Hunt a roaming monster together. Each contributor earns their own loot roll. Trees and ore disappear for everyone and grow back in place.
- Take a warrant from Master Fen in **Quests → Guild quests → Hunter lodge**. Follow treasure maps, hatch guardian pets and complete planetary diaries.
- Move backpack supplies to the Quay Exchange or share them through a guild bank. Form a party and clear an Expedition to unlock the three-floor Eclipse vault.
- Select a name on [Highscores](https://emberwake.world/highscores) to see the pilot’s skills, completed quest count and story chapter.

## Choose a platform

| Project | What’s here |
| --- | --- |
| [play-web](play-web/) | Browser game, online server, local play, Supabase migrations, wiki and deployment tools |
| [play-mobile-iOS](play-mobile-iOS/) | iPhone app source for Xcode. Landscape gameplay, controller support, haptics, sharing and connection recovery |
| [play-iPad](play-iPad/) | Landscape iPad app with multitouch, keyboard shortcuts and a movable wiki window |
| [play-macOS](play-macOS/) | Mac app for Apple silicon and Intel with gamepad support, full screen, and separate Wiki and Highscores windows |

All four clients use the same official account, courier and World 1. Its seed is 413 and it has 100 seats. Password-protected PvE and PvP servers have separate saves and do not affect official highscores.

Planned updates show a ten-minute countdown in the game. The server saves everyone’s progress before ending play. The login screen shows an estimated wait and reopens automatically when the new server is ready.

## Build with Emberwake

We encourage you to build your own games, run servers and share improvements. The game and server code use the [MIT license](LICENSE). See [licenses and assets](play-web/README.md#license-and-assets) for dependency credits.

To play locally, install Node.js 22 or newer and run these commands from the repository root.

```sh
cd play-web
npm ci
npm start
```

Open [the local game](http://127.0.0.1:4281/). For a temporary multiplayer world on the same computer, use `npm run online:local` from `play-web` and open [port 4360](http://127.0.0.1:4360/). The demo accepts local names without email and discards its world when it stops.

## Apple apps

The iPhone, iPad and Mac apps are in development. Public downloads will be available after Apple’s review. **Download** on the [website](https://emberwake.world/) shows each platform’s status. The native apps omit that button. On iPhone and iPad, you can already play in Safari and use **Share → Add to Home Screen**.

For a local developer build, open the relevant Xcode project.

- [iPhone](play-mobile-iOS/README.md) and [iPad](play-iPad/README.md) share game navigation, session recovery, touch feedback and controller settings.
- [Mac](play-macOS/README.md) uses native AppKit windows and menus.
- Keep all the folders together when extracting an Xcode source archive. All three apps use [shared Swift code](play-apple/) and load the hosted game in WebKit. Each app keeps its own sign-in session.

Run `./play-apple/package-source.sh` from a Git checkout to package the Apple sources at the current commit.

[Hosting](play-web/DEPLOYMENT.md) · [Server and database setup](play-web/online/README.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)
