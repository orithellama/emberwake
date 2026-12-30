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
    private var lastRecovery: Date?
    private var pendingRecovery = false
    private var stickThreshold: Float {
        UserDefaults.standard.object(forKey: "stickThreshold") as? Float ?? 0.25
    }
    private var haptics: Bool {
        UserDefaults.standard.object(forKey: "touchFeedback") as? Bool ?? true
    }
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
        // Disposable test worlds can reuse a port across different local builds.
        // Keep their caches and sessions separate from the live game.
        config.websiteDataStore = GameSite.root.scheme == "http" ? .nonPersistent() : .default()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = .video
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
        controller.deadZone = stickThreshold
        #if TABLET
        installTabletControls(web: web)
        #endif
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
        retryURL = GameSite.safeRetry(url)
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
        guard isViewLoaded, view.window?.windowScene?.activationState == .foregroundActive else { return }
        if pendingRecovery {
            pendingRecovery = false
            retry()
            return
        }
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
        pendingRecovery = false
        inGame = GameSite.playing(url)
        connection.isHidden = true
        retryURL = GameSite.safeRetry(url)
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
        // iOS can reclaim a background WebKit process under memory pressure.
        // Retry once in the foreground, without spinning on repeated failures.
        pauseInput()
        guard lastRecovery.map({ Date().timeIntervalSince($0) > 60 }) ?? true else {
            failure("The game stopped. Reconnect to your last server save.")
            return
        }
        lastRecovery = Date()
        pendingRecovery = true
        resumeInput()
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        let guide = GameSite.owns(url) && ["/wiki", "/wiki/", "/wiki.html"].contains(url.path) && action.navigationType == .linkActivated
        if GameSite.owns(url) && action.targetFrame != nil && !guide {
            if action.targetFrame?.isMainFrame == true {
                // A confirmation link must never be replayed as a retry URL.
                retryURL = GameSite.safeRetry(url)
            }
            return decisionHandler(.allow)
        }
        decisionHandler(.cancel)
        guard action.navigationType == .linkActivated, presentedViewController == nil else { return }
        guard let target = GameSite.external(url) else { return }
        #if TABLET
        if target.host == "wiki.emberwake.world" {
            openTabletGuide(target)
            return
        }
        #endif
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
            let controls = NativeControls()
            controls.changed = { [weak self] in
                guard let self else { return }
                self.controller.deadZone = self.stickThreshold
                if self.haptics { self.feedback.impactOccurred() }
            }
            let sheet = UINavigationController(rootViewController: controls)
            sheet.overrideUserInterfaceStyle = .dark
            sheet.view.tintColor = .systemYellow
            sheet.modalPresentationStyle = .formSheet
            sheet.preferredContentSize = CGSize(width: 520, height: 610)
            present(sheet, animated: true)
        #if TABLET
        case "guide":
            openTabletGuide(URL(string: "https://wiki.emberwake.world/")!)
        #endif
        case "share":
            let share = UIActivityViewController(activityItems:[GameSite.root], applicationActivities:nil)
            share.popoverPresentationController?.sourceView = view
            share.popoverPresentationController?.sourceRect = CGRect(
                x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
            share.popoverPresentationController?.permittedArrowDirections = []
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

    func webView(_ webView: WKWebView, decideMediaCapturePermissionsFor origin: WKSecurityOrigin,
                 initiatedBy frame: WKFrameInfo, type: WKMediaCaptureType) async -> WKPermissionDecision {
        guard webView === web, GameSite.canPromptForQR(
            page: webView.url, frame: frame.request.url, mainFrame: frame.isMainFrame,
            cameraOnly: type == .camera, scheme: origin.protocol, host: origin.host, port: origin.port
        ) else { return .deny }
        return .prompt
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

/// A scrollable native sheet remains usable in compact landscape and with
/// larger accessibility text. These preferences belong to this device only.
private final class NativeControls: UITableViewController {
    var changed: (() -> Void)?
    private let prefs = UserDefaults.standard
    private let thresholds: [Float] = [0.12, 0.25, 0.4]
    private var groups: [(String, [(String, String)])] = [
        ("Preferences", [("Touch feedback", ""), ("Stick dead zone", "")]),
        ("Touch", [("Move", "Left thumb"), ("Use an item", "Tap a hotbar slot"),
                  ("Change a slot", "Touch and hold")]),
        ("Controller", [("Move", "Left stick or D-pad"), ("Interact", "A"), ("Dodge", "B"),
                        ("Attack", "X or RT"), ("Special", "Y"), ("Guard", "LT"),
                        ("Switch weapon", "LB"), ("Mobility", "RB"), ("Sneak", "L3"),
                        ("Backpack", "R3"), ("Map", "Options"), ("Game menu", "Menu")])
    ]

    init() {
        super.init(style: .insetGrouped)
        #if TABLET
        groups.insert(("Keyboard", [("Play", "⌘1"), ("My servers", "⌘2"), ("Highscores", "⌘3"),
                                     ("Floating guide", "⌘G"), ("Controls", "⌘/"), ("Share", "⇧⌘S")]), at: 1)
        #endif
    }

    required init?(coder: NSCoder) { fatalError("Programmatic view") }

    override func viewDidLoad() {
        super.viewDidLoad()
        title = GameBridge.deviceName + " controls"
        navigationItem.rightBarButtonItem = UIBarButtonItem(
            barButtonSystemItem: .done, target: self, action: #selector(done))
        tableView.backgroundColor = ConnectionView.night
        tableView.rowHeight = UITableView.automaticDimension
        tableView.estimatedRowHeight = 54
        tableView.allowsSelection = false
    }

    @objc private func done() { dismiss(animated: true) }
    @objc private func feedback(_ control: UISwitch) {
        prefs.set(control.isOn, forKey: "touchFeedback")
        changed?()
    }
    @objc private func sensitivity(_ control: UISegmentedControl) {
        guard thresholds.indices.contains(control.selectedSegmentIndex) else { return }
        prefs.set(thresholds[control.selectedSegmentIndex], forKey: "stickThreshold")
        changed?()
    }

    override func numberOfSections(in tableView: UITableView) -> Int { groups.count }
    override func tableView(_ tableView: UITableView, numberOfRowsInSection section: Int) -> Int {
        groups[section].1.count
    }
    override func tableView(_ tableView: UITableView, titleForHeaderInSection section: Int) -> String? {
        groups[section].0
    }
    override func tableView(_ tableView: UITableView, titleForFooterInSection section: Int) -> String? {
        section == 0 ? "A larger dead zone ignores more stick drift. These settings apply on this device." : nil
    }
    override func tableView(_ tableView: UITableView, cellForRowAt path: IndexPath) -> UITableViewCell {
        let cell = UITableViewCell(style: .value1, reuseIdentifier: nil)
        let (label, hint) = groups[path.section].1[path.row]
        var content = cell.defaultContentConfiguration()
        content.text = label
        content.secondaryText = hint.isEmpty ? nil : hint
        content.secondaryTextProperties.color = .systemMint
        cell.contentConfiguration = content
        cell.backgroundColor = UIColor(red: 0.23, green: 0.16, blue: 0.29, alpha: 1)
        if path.section == 0 {
            if path.row == 0 {
                let toggle = UISwitch()
                toggle.isOn = prefs.object(forKey: "touchFeedback") as? Bool ?? true
                toggle.accessibilityLabel = label
                toggle.addTarget(self, action: #selector(feedback(_:)), for: .valueChanged)
                cell.accessoryView = toggle
            } else {
                let choice = UISegmentedControl(items: ["Small", "Normal", "Large"])
                choice.selectedSegmentIndex = thresholds.firstIndex(of: prefs.float(forKey: "stickThreshold")) ?? 1
                choice.accessibilityLabel = label
                choice.addTarget(self, action: #selector(sensitivity(_:)), for: .valueChanged)
                cell.accessoryView = choice
            }
        }
        return cell
    }
}
