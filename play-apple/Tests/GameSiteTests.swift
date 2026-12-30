// From the repository root on macOS:
// xcrun swiftc play-apple/GameSite.swift play-apple/Tests/GameSiteTests.swift -o /tmp/ew-site && /tmp/ew-site
import Foundation

@main
struct GameSiteTests {
    static func main() {
        func url(_ value: String) -> URL { URL(string: value)! }
        let root = GameSite.root.absoluteString
        #if !DEBUG
        precondition(root == "https://emberwake.world/")
        #endif
        precondition(GameSite.owns(GameSite.root))
        precondition(!GameSite.playing(nil))
        for path in ["?world=1", "index.html?world=10", "?world=4&server=private"] {
            precondition(GameSite.playing(url(root + path)), path)
        }
        for path in ["", "worlds?world=1", "?world=0", "?world=11", "?world=01", "?world", "?world=1.0"] {
            precondition(!GameSite.playing(url(root + path)), path)
        }

        for address in [
            "https://emberwake.world.example.org/?world=1", "https://example.org/?world=1",
            "https://emberwake.world:8443/", "https://user:pass@emberwake.world/",
            "https://emberwake.world@example.org/", "https://example.org@wiki.emberwake.world/",
            "http://emberwake.world/", "http://github.com/", "https://github.com.example.org/",
            "https://wiki.emberwake.world:9443/", "file:///index.html", "data:text/plain,game"
        ] {
            let target = url(address)
            precondition(!GameSite.owns(target) && !GameSite.playing(target), address)
            precondition(GameSite.external(target) == nil, address)
            precondition(GameSite.safeRetry(target) == GameSite.root, address)
        }
        for address in ["https://github.com/orithellama/emberwake", "https://wiki.emberwake.world/#guide-quests"] {
            let target = url(address)
            precondition(!GameSite.owns(target) && GameSite.external(target) == target)
        }
        for path in ["wiki", "wiki/", "wiki.html"] {
            let target = GameSite.external(url(root + path + "#guide-weather"))
            precondition(target == url("https://wiki.emberwake.world/#guide-weather"), path)
        }

        let login = url("https://emberwake.world/worlds")
        func camera(_ page: URL?, frame: URL? = nil, mainFrame: Bool = true, cameraOnly: Bool = true,
                    scheme: String = "https", host: String = "emberwake.world", port: Int = 0) -> Bool {
            GameSite.canPromptForQR(page: page, frame: frame ?? login, mainFrame: mainFrame,
                                    cameraOnly: cameraOnly, scheme: scheme, host: host, port: port)
        }
        let production = GameSite.root.scheme == "https"
        precondition(camera(login) == production)
        precondition(camera(url("https://emberwake.world/worlds?next=servers"), port: 443) == production)
        precondition(!camera(nil))
        precondition(!camera(login, mainFrame: false))
        precondition(!camera(login, cameraOnly: false))
        precondition(!camera(login, scheme: "http"))
        precondition(!camera(login, host: "wiki.emberwake.world"))
        precondition(!camera(login, port: 8443))
        for value in ["https://emberwake.world/", "https://emberwake.world/worlds.html",
                      "https://emberwake.world/worlds/", "https://emberwake.world/%77orlds",
                      "https://wiki.emberwake.world/worlds", "https://player@emberwake.world/worlds",
                      "https://emberwake.world:8443/worlds", "http://127.0.0.1:4499/worlds"] {
            let other = url(value)
            precondition(!camera(other) && !camera(login, frame: other), value)
        }

        let retries = [
            ("worlds#confirm=once", "worlds"),
            ("worlds?code=once&token_hash=once&next=servers#confirm=once", "worlds?next=servers"),
            ("?world=1&server=private&refresh_token=once#access_token=once", "?world=1&server=private"),
            ("highscores?email=pilot%40example.org&metric=xp&code=once", "highscores?metric=xp"),
            ("?redirect_to=https%3A%2F%2Fexample.org&%63ode=once#confirm=once", "")
        ]
        for (incoming, expected) in retries {
            let safe = GameSite.safeRetry(url(root + incoming))
            precondition(safe == url(root + expected) && safe.fragment == nil, incoming)
            precondition(GameSite.safeRetry(safe) == safe)
        }
        print("Game URL, QR camera, external navigation and retry privacy tests passed.")
    }
}
