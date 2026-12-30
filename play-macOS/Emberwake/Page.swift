import Foundation

// Reference windows never load a game, even after a redirect. A player can
// look up a quest or a pilot without taking another seat or losing input.
enum Page: String {
    case game = "Emberwake"
    case scores = "Highscores"
    case wiki = "Wiki"

    var home: URL {
        switch self {
        case .game: return GameSite.root
        case .scores: return GameSite.root.appendingPathComponent("highscores")
        case .wiki: return URL(string: "https://wiki.emberwake.world/")!
        }
    }

    static func destination(for url: URL) -> Page? {
        if let external = GameSite.external(url) {
            return external.host?.lowercased() == "wiki.emberwake.world" ? .wiki : nil
        }
        guard GameSite.owns(url) else { return nil }
        if ["/highscores", "/highscores.html"].contains(url.path) { return .scores }
        return .game
    }

    func retry(_ url: URL) -> URL {
        guard Self.destination(for: url) == self else { return home }
        if self == .wiki { return GameSite.external(url) ?? home }
        return GameSite.safeRetry(url)
    }
}
