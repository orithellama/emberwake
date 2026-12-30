import AppKit

final class ConnectionView: NSView {
    static let night = NSColor(srgbRed: 0.10, green: 0.06, blue: 0.17, alpha: 1)
    private let spinner = NSProgressIndicator()
    private let heading = NSTextField(labelWithString: "")
    private let message = NSTextField(wrappingLabelWithString: "")
    let retry = NSButton(title: "Try Again", target: nil, action: nil)
    let home = NSButton(title: "Main Menu", target: nil, action: nil)
    private lazy var actions = NSStackView(views: [retry, home])

    override init(frame: NSRect) {
        super.init(frame: frame)
        wantsLayer = true
        layer?.backgroundColor = Self.night.cgColor
        let scene = NSView(frame: bounds)
        scene.autoresizingMask = [.width, .height]
        scene.wantsLayer = true
        scene.layer?.contents = NSImage(named: "Title")
        scene.layer?.contentsGravity = .resizeAspectFill
        scene.layer?.opacity = 0.72
        addSubview(scene)

        let group = NSStackView(views: [heading, message, spinner, actions])
        group.orientation = .vertical
        group.alignment = .centerX
        group.spacing = 14
        group.edgeInsets = NSEdgeInsets(top: 24, left: 32, bottom: 24, right: 32)
        group.wantsLayer = true
        group.layer?.backgroundColor = Self.night.withAlphaComponent(0.96).cgColor
        group.layer?.cornerRadius = 12
        group.layer?.borderWidth = 2
        let gold = NSColor(srgbRed: 1, green: 0.80, blue: 0.43, alpha: 1)
        group.layer?.borderColor = gold.cgColor
        heading.font = .boldSystemFont(ofSize: 23)
        heading.textColor = gold
        message.font = .systemFont(ofSize: 15)
        message.textColor = .white
        message.alignment = .center
        message.preferredMaxLayoutWidth = 324
        spinner.style = .spinning
        spinner.controlSize = .small
        spinner.isDisplayedWhenStopped = false
        actions.spacing = 12
        retry.keyEquivalent = "\r"
        group.translatesAutoresizingMaskIntoConstraints = false
        addSubview(group)
        NSLayoutConstraint.activate([
            group.centerXAnchor.constraint(equalTo: centerXAnchor),
            group.centerYAnchor.constraint(equalTo: centerYAnchor),
            group.widthAnchor.constraint(greaterThanOrEqualToConstant: 340),
            message.widthAnchor.constraint(lessThanOrEqualToConstant: 324)
        ])
    }

    required init?(coder: NSCoder) { fatalError("Use init(frame:)") }

    func connecting(_ page: Page) {
        heading.stringValue = page.rawValue
        message.stringValue = page == .game ? "Connecting to Emberwake…" : "Loading…"
        actions.isHidden = true
        spinner.startAnimation(nil)
        isHidden = false
    }

    func failed(_ reason: String) {
        spinner.stopAnimation(nil)
        heading.stringValue = "Connection interrupted"
        message.stringValue = reason
        actions.isHidden = false
        isHidden = false
    }

    func ready() {
        spinner.stopAnimation(nil)
        isHidden = true
    }
}
