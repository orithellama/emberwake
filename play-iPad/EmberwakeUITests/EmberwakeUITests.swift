import XCTest

final class EmberwakeUITests: XCTestCase {
    private let app = XCUIApplication()

    override func setUpWithError() throws {
        continueAfterFailure = false
        XCUIDevice.shared.orientation = .landscapeLeft
    }

    private func launch(port: String) {
        app.launchEnvironment["EMBER_TEST_PORT"] = port
        app.launch()
    }

    func testOfflineRecovery() {
        launch(port: "49189")
        let retry = app.buttons["Try again"]
        XCTAssertTrue(retry.waitForExistence(timeout: 35))
        XCTAssertGreaterThan(app.frame.width, app.frame.height)
        retry.tap()
        XCTAssertTrue(app.buttons["Main menu"].waitForExistence(timeout: 35))
    }

    @MainActor func testGuideAndLocalWorld() async throws {
        var request = URLRequest(url: URL(string: "http://127.0.0.1:4499/api/worlds")!)
        request.timeoutInterval = 2
        guard let (data, _) = try? await URLSession.shared.data(for: request),
              let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let auth = json["auth"] as? [String: String], auth["mode"] == "local" else {
            throw XCTSkip("Start the local demo on port 4499")
        }
        launch(port: "4499")
        let web = app.webViews.firstMatch
        let settings = web.buttons["Settings"].firstMatch
        XCTAssertTrue(settings.waitForExistence(timeout: 18))
        XCTAssertFalse(web.buttons["Download"].firstMatch.exists, "Downloads belong on the website only")
        XCTAssertGreaterThan(app.frame.width, app.frame.height)
        // WebKit's clip-path buttons include the transparent overflow in their AX
        // frames. Tap the painted area of each button on the tablet title screen.
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.23, dy: 0.71)).tap()
        let controls = web.buttons["Controls"].firstMatch
        guard controls.waitForExistence(timeout: 5) else {
            XCTFail("Missing native controls in Settings. \(web.debugDescription.prefix(2200))")
            return
        }
        controls.tap()
        let nav = app.navigationBars["iPad controls"]
        XCTAssertTrue(nav.waitForExistence(timeout: 5))
        nav.buttons["Done"].tap()

        let guide = web.buttons["Guide"].firstMatch
        XCTAssertTrue(guide.waitForExistence(timeout: 5))
        guide.tap()
        let close = app.buttons["Close wiki"]
        guard close.waitForExistence(timeout: 5) else { return XCTFail("Wiki failed to open") }
        XCTAssertGreaterThan(close.frame.midX, app.frame.midX)
        app.buttons["Move wiki to other side"].tap()
        let narrowX = close.frame.midX
        XCTAssertLessThan(narrowX, app.frame.midX)
        app.buttons["Resize wiki"].tap()
        XCTAssertGreaterThan(close.frame.midX, narrowX)
        close.tap()
        XCTAssertTrue(guide.exists)
        web.buttons["Close"].firstMatch.tap()

        let play = web.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Play '")).firstMatch
        XCTAssertTrue(play.waitForExistence(timeout: 5))
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.23, dy: 0.40)).tap()
        let name = web.textFields.firstMatch
        guard name.waitForExistence(timeout: 25) else {
            return XCTFail("Character creation did not open. \(web.debugDescription.prefix(2200))")
        }
        name.tap()
        name.typeText("TabletPilot")
        web.buttons["Continue"].firstMatch.tap()
        let world = web.buttons.matching(NSPredicate(format: "label CONTAINS 'World 1'")).firstMatch
        guard world.waitForExistence(timeout: 20) else { return XCTFail("Local world unavailable") }
        world.tap()
        XCTAssertTrue(web.buttons["Attack"].firstMatch.waitForExistence(timeout: 30))
        XCUIDevice.shared.orientation = .landscapeRight
        XCTAssertTrue(web.buttons["Interact"].firstMatch.exists)
        XCTAssertGreaterThan(app.frame.width, app.frame.height)
    }
}
