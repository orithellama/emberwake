import AppKit

@main
@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate {
    private var windows: [Page: GameWindow] = [:]
    private var game: GameWindow { window(.game) }

    static func main() {
        let app = NSApplication.shared
        let delegate = AppDelegate()
        app.setActivationPolicy(.regular)
        app.delegate = delegate
        withExtendedLifetime(delegate) { app.run() }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        installMenus()
        game.open(GameSite.root)
        NSApp.activate(ignoringOtherApps: true)
    }

    private func window(_ page: Page) -> GameWindow {
        if let existing = windows[page] { return existing }
        let created = GameWindow(page: page)
        created.follow = { [weak self] target, url in self?.window(target).open(url) }
        created.onClose = { [weak self] in self?.windows[page] = nil }
        windows[page] = created
        return created
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows: Bool) -> Bool {
        showGame()
        return true
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        windows[.game]?.canClose() == false ? .terminateCancel : .terminateNow
    }

    @objc private func showGame() { game.bringForward() }
    // WKWebView implements reload too. Route this explicitly through the
    // window controller so the web responder can't discard a live session.
    @objc private func reloadPage() {
        (NSApp.keyWindow?.windowController as? GameWindow)?.reload()
    }
    @objc private func mainMenu() { game.open(GameSite.root) }
    @objc private func worlds() { game.open(GameSite.root.appendingPathComponent("worlds")) }
    @objc private func servers() { game.open(GameSite.root.appendingPathComponent("my-servers")) }
    @objc private func scores() { window(.scores).bringForward() }
    @objc private func wiki() { window(.wiki).bringForward() }
    @objc private func copyLink() {
        let board = NSPasteboard.general
        board.clearContents()
        board.writeObjects([GameSite.root as NSURL])
    }

    @objc private func controls() {
        let alert = NSAlert()
        alert.messageText = "Emberwake controls"
        alert.informativeText = """
        WASD or arrows move. Click to approach a target or right-click to inspect. E interacts, Space attacks, Shift dodges and R guards. Q cycles weapons, F uses your special and T uses mobility.

        B opens the backpack, M the map, J the journal and Enter the chat. Use 1–8 for the hotbar.

        Controller
        Left stick or D-pad moves. A interacts, B dodges, X or RT attacks, Y uses your special and LT guards. LB switches weapons and RB uses mobility. Press the left stick to sneak or the right stick for your backpack.
        """
        alert.addButton(withTitle: "Done")
        let label = NSTextField(labelWithString: "Stick dead zone")
        let picker = NSPopUpButton(frame: .zero, pullsDown: false)
        let values: [Float] = [0.15, 0.25, 0.4]
        picker.addItems(withTitles: ["Small · 15%", "Standard · 25%", "Large · 40%"])
        picker.selectItem(at: values.firstIndex(of: game.deadZone) ?? 1)
        let row = NSStackView(views: [label, picker])
        row.frame = NSRect(x: 0, y: 0, width: 300, height: 30)
        alert.accessoryView = row
        alert.runModal()
        game.deadZone = values[picker.indexOfSelectedItem]
    }

    private func installMenus() {
        let bar = NSMenu()
        func menu(_ name: String) -> NSMenu {
            let section = NSMenu(title: name)
            bar.addItem(withTitle: name, action: nil, keyEquivalent: "").submenu = section
            return section
        }
        func command(_ menu: NSMenu, _ name: String, _ action: Selector, _ key: String = "") {
            menu.addItem(withTitle: name, action: action, keyEquivalent: key).target = self
        }
        let app = menu("Emberwake")
        app.addItem(withTitle: "About Emberwake", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        command(app, "Controls…", #selector(controls), ",")
        app.addItem(.separator())
        app.addItem(withTitle: "Hide Emberwake", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        app.addItem(withTitle: "Hide Others", action: #selector(NSApplication.hideOtherApplications(_:)), keyEquivalent: "h")
            .keyEquivalentModifierMask = [.command, .option]
        app.addItem(withTitle: "Show All", action: #selector(NSApplication.unhideAllApplications(_:)), keyEquivalent: "")
        app.addItem(.separator())
        app.addItem(withTitle: "Quit Emberwake", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")

        let play = menu("Game")
        command(play, "Show Game", #selector(showGame), "0")
        command(play, "Main Menu", #selector(mainMenu), "1")
        command(play, "Choose a World", #selector(worlds), "2")
        command(play, "My Servers", #selector(servers), "3")
        play.addItem(.separator())
        command(play, "Highscores", #selector(scores), "4")
        command(play, "Wiki", #selector(wiki), "5")
        play.addItem(.separator())
        command(play, "Copy Game Link", #selector(copyLink))

        let edit = menu("Edit")
        for (name, key) in [("Undo", "z"), ("Redo", "Z"), ("Cut", "x"), ("Copy", "c"), ("Paste", "v"), ("Select All", "a")] {
            let selector = name == "Select All" ? "selectAll:" : name.lowercased() + ":"
            edit.addItem(withTitle: name, action: NSSelectorFromString(selector), keyEquivalent: key)
        }

        let view = menu("View")
        view.addItem(withTitle: "Enter Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
            .keyEquivalentModifierMask = [.command, .control]
        command(view, "Reload", #selector(reloadPage), "r")

        let window = menu("Window")
        window.addItem(withTitle: "Close", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        window.addItem(withTitle: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        window.addItem(withTitle: "Zoom", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
        window.addItem(.separator())
        window.addItem(withTitle: "Bring All to Front", action: #selector(NSApplication.arrangeInFront(_:)), keyEquivalent: "")
        NSApp.windowsMenu = window
        NSApp.mainMenu = bar
    }
}
