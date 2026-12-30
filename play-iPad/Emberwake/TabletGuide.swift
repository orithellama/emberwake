import UIKit
@preconcurrency import WebKit

// The wiki gets its own browser and no game bridge. The original game stays
// connected, with the same viewport, while the player looks up a location.
final class TabletGuide: UIView, WKNavigationDelegate, WKUIDelegate {
    static let home = URL(string: "https://wiki.emberwake.world/")!
    static func trusted(_ url: URL) -> Bool {
        url.scheme == "https" && url.host?.lowercased() == home.host &&
            url.user == nil && url.password == nil && url.port == nil
    }

    let web = WKWebView()
    private var leading: NSLayoutConstraint!
    private var trailing: NSLayoutConstraint!
    private var compact: NSLayoutConstraint!
    private var wide: NSLayoutConstraint!
    private let spinner = UIActivityIndicatorView(style: .medium)
    private let retry = UIButton(type: .system)
    private var lastURL = home

    init() {
        super.init(frame: .zero)
        overrideUserInterfaceStyle = .dark
        backgroundColor = ConnectionView.night
        tintColor = UIColor(red: 1, green: 0.8, blue: 0.4, alpha: 1)
        layer.cornerRadius = 12
        layer.borderWidth = 2
        layer.borderColor = tintColor.cgColor
        clipsToBounds = true
        let bar = UIStackView()
        bar.alignment = .center
        bar.distribution = .equalSpacing
        bar.backgroundColor = UIColor(red: 0.23, green: 0.16, blue: 0.3, alpha: 1)
        func control(_ icon: String, _ title: String, action: @escaping (TabletGuide) -> Void) {
            let button = UIButton(type: .system)
            button.setImage(UIImage(systemName: icon), for: .normal)
            button.accessibilityLabel = title
            button.isPointerInteractionEnabled = true
            button.addAction(UIAction { [weak self] _ in
                if let self { action(self) }
            }, for: .touchUpInside)
            button.widthAnchor.constraint(equalToConstant: 48).isActive = true
            button.heightAnchor.constraint(equalToConstant: 48).isActive = true
            bar.addArrangedSubview(button)
        }
        control("chevron.backward", "Back in wiki") { _ = $0.web.goBack() }
        control("book", "Wiki home") { $0.open(Self.home) }
        control("arrow.left.arrow.right", "Move wiki to other side") { panel in
            let left = panel.leading.isActive
            panel.leading.isActive = false
            panel.trailing.isActive = left
            panel.leading.isActive = !left
        }
        control("arrow.up.left.and.arrow.down.right", "Resize wiki") { panel in
            let small = panel.compact.isActive
            panel.compact.isActive = false
            panel.wide.isActive = small
            panel.compact.isActive = !small
        }
        control("xmark", "Close wiki") { $0.close() }
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = true
        web.scrollView.keyboardDismissMode = .interactive
        web.isOpaque = false
        web.underPageBackgroundColor = ConnectionView.night
        spinner.color = tintColor
        retry.setTitle("Wiki unavailable · Retry", for: .normal)
        retry.addAction(UIAction { [weak self] _ in
            if let self { self.open(self.lastURL) }
        }, for: .touchUpInside)
        retry.isHidden = true
        for item in [bar, web, spinner, retry] {
            item.translatesAutoresizingMaskIntoConstraints = false
            addSubview(item)
        }
        NSLayoutConstraint.activate([
            bar.topAnchor.constraint(equalTo: topAnchor, constant: 2),
            bar.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 2),
            bar.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -2),
            web.topAnchor.constraint(equalTo: bar.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: bar.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: bar.trailingAnchor),
            web.bottomAnchor.constraint(equalTo: bottomAnchor, constant: -2),
            spinner.centerXAnchor.constraint(equalTo: centerXAnchor),
            spinner.centerYAnchor.constraint(equalTo: centerYAnchor),
            retry.centerXAnchor.constraint(equalTo: centerXAnchor),
            retry.centerYAnchor.constraint(equalTo: centerYAnchor),
            retry.heightAnchor.constraint(greaterThanOrEqualToConstant: 46)
        ])
    }

    required init?(coder: NSCoder) { fatalError("Programmatic view") }

    func install(in host: UIView) {
        host.addSubview(self)
        translatesAutoresizingMaskIntoConstraints = false
        let safe = host.safeAreaLayoutGuide
        leading = leadingAnchor.constraint(equalTo: safe.leadingAnchor, constant: 12)
        trailing = trailingAnchor.constraint(equalTo: safe.trailingAnchor, constant: -12)
        compact = widthAnchor.constraint(equalTo: safe.widthAnchor, multiplier: 0.36)
        wide = widthAnchor.constraint(equalTo: safe.widthAnchor, multiplier: 0.58)
        for constraint in [compact!, wide!] { constraint.priority = .defaultHigh }
        NSLayoutConstraint.activate([
            topAnchor.constraint(equalTo: safe.topAnchor, constant: 12),
            bottomAnchor.constraint(equalTo: host.keyboardLayoutGuide.topAnchor, constant: -12),
            widthAnchor.constraint(greaterThanOrEqualToConstant: 340), compact, trailing
        ])
    }

    func open(_ url: URL) {
        guard Self.trusted(url) else { return }
        lastURL = url
        retry.isHidden = true
        web.isHidden = false
        spinner.startAnimating()
        web.load(URLRequest(url: url))
    }

    func close() {
        web.stopLoading()
        removeFromSuperview()
    }

    // WebKit's default is to prompt. The wiki has no camera or microphone use.
    func webView(_ webView: WKWebView, decideMediaCapturePermissionsFor origin: WKSecurityOrigin,
                 initiatedBy frame: WKFrameInfo, type: WKMediaCaptureType) async -> WKPermissionDecision {
        .deny
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let url = action.request.url, Self.trusted(url) {
            if action.targetFrame?.isMainFrame == true {
                lastURL = url
                return decisionHandler(.allow)
            }
            if action.targetFrame == nil && action.navigationType == .linkActivated {
                decisionHandler(.cancel)
                return open(url)
            }
        }
        decisionHandler(.cancel)
        if action.navigationType == .linkActivated, let url = action.request.url,
           GameSite.owns(url) || url == URL(string: "https://emberwake.world/") {
            close()
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        guard let result = response.response as? HTTPURLResponse,
              let url = result.url, Self.trusted(url), (200..<400).contains(result.statusCode),
              response.canShowMIMEType else {
            decisionHandler(.cancel)
            if response.isForMainFrame { failed(nil) }
            return
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { spinner.stopAnimating() }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { failed(error) }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { failed(error) }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { failed(nil) }

    private func failed(_ error: Error?) {
        if let error, (error as? URLError)?.code == .cancelled ||
            ((error as NSError).domain == WKError.errorDomain && (error as NSError).code == 102) { return }
        spinner.stopAnimating()
        web.isHidden = true
        retry.isHidden = false
    }
}
