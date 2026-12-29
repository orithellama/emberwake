import UIKit

final class ConnectionView: UIView {
    let retry = UIButton(type: .system)
    let home = UIButton(type: .system)
    private let message = UILabel()
    private let spinner = UIActivityIndicatorView(style: .medium)
    private let buttons = UIStackView()
    private let cover = UIImageView(image: UIImage(named: "Title"))
    private let shade = UIView()
    private let panel = UIStackView()
    static let night = UIColor(red: 18/255, green: 11/255, blue: 33/255, alpha: 1)

    init() {
        super.init(frame: .zero)
        backgroundColor = Self.night
        cover.contentMode = .scaleAspectFit
        cover.isAccessibilityElement = false
        shade.backgroundColor = Self.night.withAlphaComponent(0.78)
        for layer in [cover, shade] {
            layer.frame = bounds
            layer.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            addSubview(layer)
        }
        message.font = .preferredFont(forTextStyle: .headline)
        message.textColor = .white
        message.textAlignment = .center
        message.numberOfLines = 0
        message.accessibilityIdentifier = "connectionStatus"
        spinner.color = .white
        let status = UIStackView(arrangedSubviews: [spinner, message])
        status.spacing = 10
        status.alignment = .center
        buttons.spacing = 12
        buttons.distribution = .fillEqually
        for (button, title) in [(retry,"Try again"),(home,"Main menu")] {
            var config = UIButton.Configuration.filled()
            config.title = title
            config.baseBackgroundColor = button === retry ?
                UIColor(red: 1, green: 0.81, blue: 0.4, alpha: 1) :
                UIColor(red: 0.26, green: 0.19, blue: 0.36, alpha: 1)
            config.baseForegroundColor = button === retry ? Self.night : .white
            button.configuration = config
            button.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
            buttons.addArrangedSubview(button)
        }
        panel.axis = .vertical
        panel.spacing = 14
        panel.alignment = .center
        panel.isLayoutMarginsRelativeArrangement = true
        panel.directionalLayoutMargins = .init(top: 10, leading: 18, bottom: 10, trailing: 18)
        panel.backgroundColor = Self.night.withAlphaComponent(0.94)
        panel.layer.cornerRadius = 12
        panel.addArrangedSubview(status)
        panel.addArrangedSubview(buttons)
        addSubview(panel)
        panel.translatesAutoresizingMaskIntoConstraints = false
        bottom = panel.bottomAnchor.constraint(equalTo: safeAreaLayoutGuide.bottomAnchor, constant: -12)
        verticalCenter = panel.centerYAnchor.constraint(equalTo: safeAreaLayoutGuide.centerYAnchor)
        NSLayoutConstraint.activate([
            panel.centerXAnchor.constraint(equalTo: safeAreaLayoutGuide.centerXAnchor),
            panel.widthAnchor.constraint(lessThanOrEqualTo: safeAreaLayoutGuide.widthAnchor, constant: -32),
            bottom
        ])
        connecting()
    }

    private var bottom: NSLayoutConstraint!
    private var verticalCenter: NSLayoutConstraint!

    func connecting() {
        verticalCenter.isActive = false
        bottom.isActive = true
        message.text = "Connecting to Emberwake…"
        shade.isHidden = true
        buttons.isHidden = true
        spinner.isHidden = false
        spinner.startAnimating()
        isHidden = false
    }

    func failed(_ text: String) {
        bottom.isActive = false
        verticalCenter.isActive = true
        message.text = text
        shade.isHidden = false
        buttons.isHidden = false
        spinner.stopAnimating()
        isHidden = false
        UIAccessibility.post(notification: .screenChanged, argument: message)
    }

    required init?(coder: NSCoder) { fatalError("Programmatic view") }
}
