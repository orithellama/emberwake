import XCTest

final class EmberwakeUITests: XCTestCase {
    let app = XCUIApplication()

    override func setUpWithError() throws {
        continueAfterFailure = false
        XCUIDevice.shared.orientation = .landscapeLeft
    }

    private func local(_ port: String) {
        app.launchEnvironment["EMBER_TEST_PORT"] = port
        app.launch()
    }

    func testUnavailableWorldCanBeRetried() {
        local("49188")
        let retry = app.buttons["Try again"]
        XCTAssertTrue(retry.waitForExistence(timeout: 35))
        retry.tap()
        XCTAssertTrue(app.buttons["Main menu"].waitForExistence(timeout: 35))
    }

    // Local demo only. Never creates a real account or sends email.
    @MainActor func testLocalWorld() async throws {
        let port = "4498"
        var request = URLRequest(url:URL(string:"http://127.0.0.1:\(port)/api/worlds")!)
        request.timeoutInterval = 2
        guard let (data, _) = try? await URLSession.shared.data(for:request),
              let json = try? JSONSerialization.jsonObject(with:data) as? [String:Any],
              let auth = json["auth"] as? [String:String], auth["mode"] == "local" else {
            throw XCTSkip("Start the disposable online server on port 4498")
        }
        local(port)
        let web = app.webViews.firstMatch
        XCTAssertTrue(web.waitForExistence(timeout:20))
        let settings = web.buttons["Settings"].firstMatch
        XCTAssertTrue(settings.waitForExistence(timeout:15))
        XCTAssertFalse(web.buttons["Download"].firstMatch.exists, "Downloads belong on the website only")
        XCTAssertGreaterThan(app.frame.width, app.frame.height)
        // WebKit exposes the full clip-path overflow as part of the button's
        // AX frame. Tap inside its visible face on the landscape iPhone.
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.27, dy: 0.76)).tap()
        let controls = web.buttons["Controls"].firstMatch
        XCTAssertTrue(controls.waitForExistence(timeout:15))
        if !controls.isHittable { web.swipeUp() }
        controls.tap()
        let bar = app.navigationBars["iPhone controls"]
        XCTAssertTrue(bar.waitForExistence(timeout:15))
        app.segmentedControls.buttons["Large"].tap()
        XCTAssertTrue(app.segmentedControls.buttons["Large"].isSelected)
        app.segmentedControls.buttons["Normal"].tap()
        bar.buttons["Done"].tap()
        let close = web.buttons["Close"].firstMatch
        close.tap()
        guard close.waitForNonExistence(timeout: 8) else { return XCTFail("Settings stayed open") }
        let play = web.buttons.matching(NSPredicate(format:"label BEGINSWITH 'Play '")).firstMatch
        XCTAssertTrue(play.waitForExistence(timeout:15))
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.27, dy: 0.32)).tap()
        let name = web.textFields.firstMatch
        guard name.waitForExistence(timeout:25) else {
            return XCTFail("Character creation did not open. \(web.debugDescription.prefix(2400))")
        }
        name.tap()
        name.typeText("IosPilot")
        web.buttons["Continue"].firstMatch.tap()
        let enter = web.buttons.matching(NSPredicate(format:"label CONTAINS 'World 1'")).firstMatch
        guard enter.waitForExistence(timeout:20) else { return XCTFail("Local world unavailable") }
        enter.tap()
        XCTAssertTrue(web.buttons["Attack"].firstMatch.waitForExistence(timeout:45))
        XCUIDevice.shared.orientation = .landscapeRight
        XCTAssertTrue(web.buttons["Interact"].firstMatch.waitForExistence(timeout:10))
        XCTAssertGreaterThan(app.frame.width, app.frame.height)
    }
}
