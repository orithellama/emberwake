import UIKit
import WebKit

extension GameViewController {
    func installTabletControls(web: WKWebView) {
        web.scrollView.keyboardDismissMode = .interactive
        let commands = [
            ("1", "Play online"), ("2", "My servers"), ("3", "Highscores"),
            ("g", "Toggle wiki"), ("/", "Controls"), ("s", "Share Emberwake")
        ]
        for (key, title) in commands {
            let flags: UIKeyModifierFlags = key == "s" ? [.command, .shift] : .command
            let command = UIKeyCommand(input: key, modifierFlags: flags, action: #selector(tabletShortcut(_:)))
            command.discoverabilityTitle = title
            addKeyCommand(command)
        }
    }

    private var tabletGuide: TabletGuide? {
        view.subviews.compactMap { $0 as? TabletGuide }.first
    }

    func openTabletGuide(_ url: URL) {
        guard TabletGuide.trusted(url) else { return }
        let panel = tabletGuide ?? TabletGuide()
        if panel.superview == nil { panel.install(in: view) }
        panel.open(url)
    }

    @objc private func tabletShortcut(_ sender: UIKeyCommand) {
        guard presentedViewController == nil, let key = sender.input?.lowercased(),
              let game = view.subviews.compactMap({ $0 as? WKWebView }).first else { return }
        // The guide can be open while the player types in chat. Check both documents.
        let panel = tabletGuide
        Task { [weak self] in
            for document in [game, panel?.web].compactMap({ $0 }) {
                let allowed = try? await document.evaluateJavaScript("""
                    !document.querySelector('#updateGate[open]') &&
                    !(document.hasFocus() && document.activeElement?.matches('input,textarea,select,[contenteditable]'))
                    """)
                guard allowed as? Bool == true else { return }
            }
            guard let self, self.tabletGuide === panel, self.presentedViewController == nil else { return }
            switch key {
            case "g":
                if let guide = self.tabletGuide { guide.close() }
                else { self.openTabletGuide(TabletGuide.home) }
            case "/": self.receive("controls")
            case "s": self.receive("share")
            default:
                guard let destination: Destination = ["1": .play, "2": .servers, "3": .scores][key] else { return }
                self.tabletGuide?.close()
                self.openShortcut(destination)
            }
        }
    }
}
