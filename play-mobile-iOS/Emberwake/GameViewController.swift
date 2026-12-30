import UIKit
@preconcurrency import WebKit
import Network
import SafariServices

final class GameViewController: UIViewController, WKNavigationDelegate, WKUIDelegate {
    var startURL = GameSite.root
    private var retryURL = GameSite.root
    private let connection = ConnectionView()
    private let monitor = NWPathMonitor()
    private var awaitingNetwork = false
    private var hasNetwork = true
    private var inGame = false
    private var haptics = UserDefaults.standard.object(forKey: "touchFeedback") as? Bool ?? true
    private let feedback = UIImpactFeedbackGenerator(style: .light)
    private var web: WKWebView!
    private lazy var controller = ControllerInput { [weak self] key, down in
        let key = key == "escape" ? "Escape" : key == "shift" ? "Shift" : key
        self?.web.callAsyncJavaScript(GameBridge.keyScript, arguments: ["key":key, "down":down],
                                      in: nil, in: .page, completionHandler: nil)
    }

    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .landscape }
    override var preferredInterfaceOrientationForPresentation: UIInterfaceOrientation { .landscapeRight }
    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { [.bottom,.left,.right] }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = ConnectionView.night
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        config.preferences.isTextInteractionEnabled = true
        config.defaultWebpagePreferences.preferredContentMode = .mobile
        let bridge = GameBridge()
        bridge.owner = self
        config.userContentController.add(bridge, name: GameBridge.name)
        config.userContentController.addUserScript(WKUserScript(
            source: GameBridge.menuScript, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        web = WKWebView(frame: view.bounds, configuration: config)
        web.autoresizingMask = [.flexibleWidth,.flexibleHeight]
        web.isOpaque = false
        web.backgroundColor = ConnectionView.night
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.bounces = false
        web.scrollView.delaysContentTouches = false
        web.scrollView.isMultipleTouchEnabled = true
        web.isMultipleTouchEnabled = true
        web.allowsBackForwardNavigationGestures = false
        web.allowsLinkPreview = false
        web.navigationDelegate = self
        web.uiDelegate = self
        view.addSubview(web)
        connection.frame = view.bounds
        connection.autoresizingMask = [.flexibleWidth,.flexibleHeight]
        connection.retry.addTarget(self, action: #selector(retry), for: .touchUpInside)
        connection.home.addTarget(self, action: #selector(home), for: .touchUpInside)
        view.addSubview(connection)
        monitor.pathUpdateHandler = { [weak self] path in
            DispatchQueue.main.async {
                guard let self else { return }
                self.hasNetwork = path.status == .satisfied
                if self.hasNetwork && self.awaitingNetwork { self.retry() }
            }
        }
        monitor.start(queue: DispatchQueue(label: "world.emberwake.connectivity"))
        load(startURL)
    }

    deinit { monitor.cancel() }

    private func load(_ url: URL) {
        guard GameSite.owns(url) else { return }
        awaitingNetwork = false
        connection.connecting()
        retryURL = url
        web.load(URLRequest(url: url, timeoutInterval: 30))
    }

    @objc private func retry() { load(retryURL) }
    @objc private func home() { load(GameSite.root) }

    func openShortcut(_ destination: Destination) {
        guard presentedViewController == nil else { return }
        if inGame {
            notice("Game in progress", "Choose Leave world in Settings before opening another screen.")
        } else {
            load(destination.url)
        }
    }

    func pauseInput() {
        controller.setEnabled(false)
        UIApplication.shared.isIdleTimerDisabled = false
    }

    func resumeInput() {
        let playing = inGame && connection.isHidden && presentedViewController == nil
        controller.setEnabled(playing)
        UIApplication.shared.isIdleTimerDisabled = playing
    }

    private func failure(_ text: String, wait: Bool = false) {
        inGame = false
        pauseInput()
        awaitingNetwork = wait
        connection.failed(text)
    }

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        pauseInput()
        awaitingNetwork = false
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard let url = web.url, GameSite.owns(url) else { return }
        inGame = GameSite.playing(url)
        connection.isHidden = true
        retryURL = url
        resumeInput()
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!,
                 withError error: Error) { failedNavigation(error) }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        failedNavigation(error)
    }

    private func failedNavigation(_ error: Error) {
        let ns = error as NSError
        if ns.domain == NSURLErrorDomain && ns.code == NSURLErrorCancelled { return }
        if ns.domain == WKError.errorDomain && ns.code == 102 { return }
        let offline = !hasNetwork || (error as? URLError)?.code == .notConnectedToInternet
        failure(offline ? "Offline. Waiting for a connection…" : "Couldn’t load Emberwake. Please try again.",
                wait: offline)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        failure("The game stopped. Reconnect to your last server save.")
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        let guide = GameSite.owns(url) && ["/wiki", "/wiki.html"].contains(url.path) && action.navigationType == .linkActivated
        if GameSite.owns(url) && action.targetFrame != nil && !guide {
            if action.targetFrame?.isMainFrame == true {
                // A confirmation link must never be replayed as a retry URL.
                var destination = URLComponents(url: url, resolvingAgainstBaseURL: false)
                destination?.fragment = nil
                retryURL = destination?.url ?? GameSite.root
            }
            return decisionHandler(.allow)
        }
        decisionHandler(.cancel)
        guard action.navigationType == .linkActivated, presentedViewController == nil else { return }
        var target = url
        if guide {
            // Keep the selected guide and its anchor, without leaving the world.
            guard var components = URLComponents(url: url, resolvingAgainstBaseURL: false) else { return }
            components.scheme = "https"
            components.host = "wiki.emberwake.world"
            components.port = nil
            components.path = "/"
            guard let guideURL = components.url else { return }
            target = guideURL
        }
        guard target.scheme == "https", target.user == nil, target.password == nil,
              target.host == "github.com" || target.host == "wiki.emberwake.world" else { return }
        let sheet = SFSafariViewController(url: target)
        sheet.preferredControlTintColor = .systemIndigo
        present(sheet, animated:true)
    }

    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        if response.isForMainFrame, let http = response.response as? HTTPURLResponse, http.statusCode >= 400 {
            failure("Emberwake is unavailable right now. Please try again.")
            return decisionHandler(.cancel)
        }
        decisionHandler(.allow)
    }

    func receive(_ action: String) {
        guard presentedViewController == nil else { return }
        switch action {
        case "tap":
            if haptics && inGame { feedback.impactOccurred(intensity: 0.55) }
        case "controls":
            let help = UIAlertController(title: "iPhone controls", message:
                "Move with your left thumb and tap an action with your right. Hold a hotbar slot to edit it.\n\nController\nMove · Left stick or D-pad\nInteract · A     Dodge · B\nAttack · X or RT     Special · Y\nGuard · LT     Switch · LB     Mobility · RB\nMap · Options     Menu · Menu", preferredStyle: .alert)
            help.addAction(UIAlertAction(title: haptics ? "Turn haptics off" : "Turn haptics on",
                                         style: .default) { [weak self] _ in
                guard let self else { return }
                self.haptics.toggle()
                UserDefaults.standard.set(self.haptics, forKey:"touchFeedback")
            })
            help.addAction(UIAlertAction(title:"Done", style:.cancel))
            present(help, animated:true)
        case "share":
            let share = UIActivityViewController(activityItems:[GameSite.root], applicationActivities:nil)
            share.popoverPresentationController?.sourceView = view
            present(share, animated:true)
        default: break
        }
    }

    private func notice(_ title: String, _ text: String, dismiss: @escaping () -> Void = {}) {
        guard presentedViewController == nil else { return dismiss() }
        let alert = UIAlertController(title:title, message:text, preferredStyle:.alert)
        alert.addAction(UIAlertAction(title:"OK", style:.default) { _ in dismiss() })
        present(alert, animated:true)
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        notice("Emberwake", message, dismiss:completionHandler)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        guard presentedViewController == nil else { return completionHandler(false) }
        let alert = UIAlertController(title:"Emberwake", message:message, preferredStyle:.alert)
        alert.addAction(UIAlertAction(title:"Cancel", style:.cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title:"Confirm", style:.default) { _ in completionHandler(true) })
        present(alert, animated:true)
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String,
                 defaultText: String?, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping (String?) -> Void) {
        guard presentedViewController == nil else { return completionHandler(nil) }
        let alert = UIAlertController(title:"Emberwake", message:prompt, preferredStyle:.alert)
        alert.addTextField { $0.text = defaultText }
        alert.addAction(UIAlertAction(title:"Cancel", style:.cancel) { _ in completionHandler(nil) })
        alert.addAction(UIAlertAction(title:"OK", style:.default) { [weak alert] _ in
            completionHandler(alert?.textFields?.first?.text)
        })
        present(alert, animated:true)
    }
}
