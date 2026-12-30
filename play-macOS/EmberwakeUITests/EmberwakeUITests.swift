import XCTest

@MainActor
final class EmberwakeUITests: XCTestCase {
    private func launch(_ port: String) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchEnvironment["EMBER_TEST_PORT"] = port
        app.launch()
        return app
    }

    func testConnectionRecoveryAndControls() {
        let app = launch("49189")
        let retry = app.buttons["Try Again"]
        XCTAssertTrue(retry.waitForExistence(timeout: 35))
        retry.click()
        XCTAssertTrue(app.buttons["Main Menu"].waitForExistence(timeout: 35))
        app.typeKey(",", modifierFlags: .command)
        let done = app.buttons["Done"].firstMatch
        XCTAssertTrue(done.waitForExistence(timeout: 5))
        done.click()
    }

    func testWorldAndCompanionWindow() async throws {
        let port = "4501"
        let url = URL(string: "http://127.0.0.1:\(port)/api/worlds")!
        guard let (data, _) = try? await URLSession.shared.data(from: url),
              let world = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let auth = world["auth"] as? [String: String], auth["mode"] == "local" else {
            throw XCTSkip("Start the disposable online demo on port 4501")
        }
        let app = launch(port)
        let primary = app.windows["Emberwake"].firstMatch
        XCTAssertTrue(primary.webViews.buttons["Settings"].firstMatch.waitForExistence(timeout: 20))
        XCTAssertFalse(primary.webViews.buttons["Download"].firstMatch.exists, "Downloads belong on the website only")
        app.typeKey("2", modifierFlags: .command)
        let field = primary.webViews.textFields.firstMatch
        XCTAssertTrue(field.waitForExistence(timeout: 15))
        field.click()
        field.typeText("MacPilot")
        primary.webViews.buttons["Continue"].firstMatch.click()
        let enter = primary.webViews.buttons.matching(NSPredicate(format: "label CONTAINS 'World 1'")).firstMatch
        XCTAssertTrue(enter.waitForExistence(timeout: 15))
        enter.click()
        let pack = primary.webViews.buttons.matching(NSPredicate(format: "label CONTAINS 'Backpack'")).firstMatch
        XCTAssertTrue(pack.waitForExistence(timeout: 25))
        app.typeKey("4", modifierFlags: .command)
        let scores = app.windows["Highscores"].firstMatch
        XCTAssertTrue(scores.webViews.firstMatch.waitForExistence(timeout: 10))
        XCTAssertTrue(primary.exists)
        app.typeKey("w", modifierFlags: .command)
        app.typeKey("r", modifierFlags: .command)
        XCTAssertTrue(app.staticTexts["Game in progress"].firstMatch.waitForExistence(timeout: 5))
        app.buttons["OK"].firstMatch.click()
        XCTAssertTrue(pack.exists)
    }
}
