import XCTest

final class PageTests: XCTestCase {
    func testWorldStaysInPrimaryWindow() throws {
        let root = GameSite.root.absoluteString
        for path in ["", "worlds", "my-servers", "?world=1", "?world=3&server=test"] {
            let url = try XCTUnwrap(URL(string: root + path))
            XCTAssertEqual(Page.destination(for: url), .game)
            XCTAssertEqual(Page.scores.retry(url), Page.scores.home)
            XCTAssertEqual(Page.wiki.retry(url), Page.wiki.home)
        }
    }

    func testReferenceWindowsAndGuideAnchors() throws {
        let wiki = try XCTUnwrap(URL(string: GameSite.root.absoluteString + "wiki.html#guide-quests"))
        XCTAssertEqual(Page.destination(for: wiki), .wiki)
        XCTAssertEqual(Page.wiki.retry(wiki).absoluteString, "https://wiki.emberwake.world/#guide-quests")
        XCTAssertEqual(Page.destination(for: Page.scores.home), .scores)
        let profile = try XCTUnwrap(URL(string: Page.scores.home.absoluteString + "?metric=xp"))
        XCTAssertEqual(Page.scores.retry(profile), profile)
    }

    func testUntrustedPagesCannotBecomeGameOrCompanionWindows() throws {
        for value in ["https://emberwake.world.evil.example/worlds", "http://wiki.emberwake.world/",
                      "https://wiki.emberwake.world@evil.example", "https://github.com/other",
                      "https://wiki.emberwake.world:8443/", "data:text/plain,game", "file:///index.html"] {
            let url = try XCTUnwrap(URL(string: value))
            XCTAssertNil(Page.destination(for: url))
            XCTAssertEqual(Page.game.retry(url), Page.game.home)
        }
    }

    func testRetryDoesNotReplayLoginLinks() throws {
        let url = try XCTUnwrap(URL(string: GameSite.root.absoluteString + "worlds?next=servers&code=drop#confirm=drop"))
        XCTAssertEqual(Page.game.retry(url).absoluteString, GameSite.root.absoluteString + "worlds?next=servers")
        XCTAssertFalse(GameSite.playing(Page.game.retry(url)))
    }
}
