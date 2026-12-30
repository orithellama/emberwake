import Foundation

/// Both native clients stay on the same game origin. Only debug simulator
/// and desktop builds can use the disposable loopback world.
enum GameSite {
    static let root: URL = {
        #if DEBUG && (targetEnvironment(simulator) || os(macOS))
        if let value = ProcessInfo.processInfo.environment["EMBER_TEST_PORT"],
           let port = UInt16(value), port > 1023 {
            return URL(string: "http://127.0.0.1:\(port)/")!
        }
        #endif
        return URL(string: "https://emberwake.world/")!
    }()

    static func owns(_ url: URL) -> Bool {
        url.scheme?.lowercased() == root.scheme && url.host?.lowercased() == root.host &&
        url.port == root.port && url.user == nil && url.password == nil
    }

    static func playing(_ url: URL?) -> Bool {
        guard let url, owns(url), ["/", "/index.html"].contains(url.path),
              let components = URLComponents(url: url, resolvingAgainstBaseURL: false),
              let world = components.queryItems?.first(where: { $0.name == "world" })?.value,
              let number = Int(world) else { return false }
        return (1...10).contains(number) && String(number) == world
    }

    /// Discard single-use confirmation fragments and arbitrary query data
    /// before retrying navigation. Keep the selected world and server.
    static func safeRetry(_ url: URL) -> URL {
        guard owns(url), var parts = URLComponents(url: url, resolvingAgainstBaseURL: false)
        else { return root }
        parts.fragment = nil
        let keep = parts.queryItems?.filter { ["world", "server", "next", "metric"].contains($0.name) } ?? []
        parts.queryItems = keep.isEmpty ? nil : keep
        return parts.url ?? root
    }

    static func external(_ url: URL) -> URL? {
        if owns(url), ["/wiki", "/wiki/", "/wiki.html"].contains(url.path),
           var parts = URLComponents(url: url, resolvingAgainstBaseURL: false) {
            parts.scheme = "https"
            parts.host = "wiki.emberwake.world"
            parts.port = nil
            parts.path = "/"
            return parts.url
        }
        guard url.scheme?.lowercased() == "https", url.user == nil,
              url.password == nil, url.port == nil || url.port == 443,
              let host = url.host?.lowercased(),
              ["github.com", "wiki.emberwake.world"].contains(host) else { return nil }
        return url
    }
}
