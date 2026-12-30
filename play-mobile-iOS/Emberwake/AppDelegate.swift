import UIKit
import AVFoundation

enum Destination: String {
    case play = "worlds"
    case servers = "my-servers"
    case scores = "highscores"

    init?(_ item: UIApplicationShortcutItem) {
        switch item.type {
        case "play": self = .play
        case "servers": self = .servers
        case "scores": self = .scores
        default: return nil
        }
    }

    var url: URL { GameSite.root.appendingPathComponent(rawValue) }
}

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        try? AVAudioSession.sharedInstance().setCategory(.ambient, mode: .default)
        return true
    }

    func application(_ application: UIApplication, configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: "Emberwake", sessionRole: session.role)
        config.delegateClass = GameScene.self
        return config
    }
}

final class GameScene: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private let game = GameViewController()

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession,
               options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        self.window = window
        game.startURL = options.shortcutItem.flatMap { Destination($0)?.url } ?? GameSite.root
        window.rootViewController = game
        window.makeKeyAndVisible()
    }

    func windowScene(_ windowScene: UIWindowScene, performActionFor shortcutItem: UIApplicationShortcutItem,
                     completionHandler: @escaping (Bool) -> Void) {
        guard let destination = Destination(shortcutItem) else { return completionHandler(false) }
        game.openShortcut(destination)
        completionHandler(true)
    }

    func sceneWillResignActive(_ scene: UIScene) { game.pauseInput() }
    func sceneDidBecomeActive(_ scene: UIScene) { game.resumeInput() }
}
