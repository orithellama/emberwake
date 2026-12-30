import AppKit
import Network
@preconcurrency import WebKit

@MainActor
final class GameWindow: NSWindowController, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate {
    private let page: Page
    private let web: WKWebView
    private let connection = ConnectionView()
    private let network = NWPathMonitor()
    private var destination: URL?
    private var failed = false
    private var waiting = false
    var follow: ((Page, URL) -> Void)?
    var onClose: (() -> Void)?
    private var playing: Bool {
        page == .game && !failed && (GameSite.playing(web.url) || GameSite.playing(destination))
    }

    private lazy var controller: ControllerInput = {
        let pad = ControllerInput { [weak self] key, down in
            guard let self, GameSite.playing(self.web.url) else { return }
            let value = key == "escape" ? "Escape" : key == "shift" ? "Shift" : key
            self.web.callAsyncJavaScript("""
                if (!document.body || document.querySelector('#updateGate[open]')) return;
                if (down && document.activeElement?.matches('input, textarea, select, [contenteditable=true]')) return;
                document.body.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup',
                    {key, bubbles:true, cancelable:true}));
                """, arguments: ["key": value, "down": down], in: nil, in: .page, completionHandler: nil)
        }
        pad.deadZone = UserDefaults.standard.object(forKey: "stickDeadZone") as? Float ?? 0.25
        return pad
    }()
    var deadZone: Float {
        get { controller.deadZone }
        set {
            controller.deadZone = newValue
            UserDefaults.standard.set(newValue, forKey: "stickDeadZone")
        }
    }

    init(page: Page) {
        self.page = page
        let config = WKWebViewConfiguration()
        if page == .game { config.mediaTypesRequiringUserActionForPlayback = .video }
        config.websiteDataStore = page == .wiki || GameSite.root.scheme == "http" ? .nonPersistent() : .default()
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        // The native app already runs on this device. Hide website install links.
        config.userContentController.addUserScript(WKUserScript(source: """
            document.getElementById('downloadApps')?.remove();
            document.getElementById('scanDevice')?.setAttribute('data-no-camera', '');
            """, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        let frame = NSRect(x: 0, y: 0, width: page == .game ? 1280 : 960, height: 720)
        web = WKWebView(frame: frame, configuration: config)
        let window = NSWindow(contentRect: frame, styleMask: [.titled, .resizable, .miniaturizable, .closable],
                              backing: .buffered, defer: false)
        super.init(window: window)
        window.title = page.rawValue
        window.isReleasedWhenClosed = false
        window.backgroundColor = ConnectionView.night
        window.tabbingMode = .disallowed
        window.contentMinSize = page == .game ? NSSize(width: 800, height: 480) : NSSize(width: 520, height: 420)
        window.collectionBehavior = page == .game ? .fullScreenPrimary : [.fullScreenAuxiliary, .moveToActiveSpace]
        window.center()
        window.setFrameAutosaveName("Emberwake " + page.rawValue)
        window.delegate = self
        guard let content = window.contentView else { return }
        for item in [web, connection] as [NSView] {
            item.frame = content.bounds
            item.autoresizingMask = [.width, .height]
            content.addSubview(item)
        }
        connection.retry.target = self
        connection.retry.action = #selector(reload)
        connection.home.target = self
        connection.home.action = #selector(home)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.underPageBackgroundColor = ConnectionView.night
        web.allowsBackForwardNavigationGestures = page != .game
        network.pathUpdateHandler = { [weak self] path in
            guard path.status == .satisfied else { return }
            MainActor.assumeIsolated {
                if self?.waiting == true { self?.reload() }
            }
        }
        network.start(queue: .main)
    }

    required init?(coder: NSCoder) { fatalError("Use init(page:)") }

    func bringForward() {
        window?.makeKeyAndOrderFront(nil)
        if destination == nil { load(page.home) }
    }

    func open(_ url: URL) {
        guard Page.destination(for: url) == page else { return }
        window?.makeKeyAndOrderFront(nil)
        guard !playing else {
            let alert = NSAlert()
            alert.messageText = "Game in progress"
            alert.informativeText = "Use Leave world in Settings before switching screens."
            alert.runModal()
            return
        }
        load(url)
    }

    private func load(_ url: URL) {
        waiting = false
        failed = false
        destination = page.retry(url)
        connection.connecting(page)
        web.load(URLRequest(url: url, timeoutInterval: 30))
    }

    @objc func reload() { open(destination ?? page.home) }

    @objc private func home() {
        if page == .game { open(GameSite.root) }
        else { follow?(.game, GameSite.root) }
    }

    private func updateController() {
        guard page == .game else { return }
        controller.setEnabled(playing && connection.isHidden && window?.isKeyWindow == true)
    }

    func windowDidBecomeKey(_ notification: Notification) { updateController() }
    func windowDidResignKey(_ notification: Notification) { updateController() }

    func canClose() -> Bool {
        guard playing else { return true }
        let alert = NSAlert()
        alert.messageText = "Leave the world?"
        alert.informativeText = "This ends your play session. You can rejoin with your server save."
        alert.addButton(withTitle: "Keep Playing")
        alert.addButton(withTitle: "Leave World")
        return alert.runModal() == .alertSecondButtonReturn
    }

    func windowShouldClose(_ sender: NSWindow) -> Bool { canClose() }
    func windowWillClose(_ notification: Notification) {
        if page == .game { controller.setEnabled(false) }
        web.stopLoading()
        network.cancel()
        onClose?()
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        let target = Page.destination(for: url)
        if target == page, action.targetFrame?.isMainFrame == true {
            destination = page.retry(url)
            return decisionHandler(.allow)
        }
        decisionHandler(.cancel)
        guard action.sourceFrame.isMainFrame, action.navigationType == .linkActivated else { return }
        if let target {
            follow?(target, GameSite.external(url) ?? url)
        } else if let external = GameSite.external(url) {
            NSWorkspace.shared.open(external)
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        guard response.isForMainFrame, let url = response.response.url, Page.destination(for: url) == page,
              response.canShowMIMEType else { return decisionHandler(.cancel) }
        if let http = response.response as? HTTPURLResponse, http.statusCode >= 400 {
            failure("Emberwake is temporarily unavailable. Please try again.")
            return decisionHandler(.cancel)
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        if page == .game { controller.setEnabled(false) }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard let url = web.url, Page.destination(for: url) == page else { return }
        destination = page.retry(url)
        waiting = false
        failed = false
        connection.ready()
        window?.makeFirstResponder(web)
        updateController()
    }

    private func failure(_ reason: String, offline: Bool = false) {
        failed = true
        waiting = offline
        updateController()
        connection.failed(reason)
        window?.makeFirstResponder(connection.retry)
    }

    private func handle(_ error: Error) {
        let error = error as NSError
        if error.domain == NSURLErrorDomain && error.code == NSURLErrorCancelled { return }
        if error.domain == WKError.errorDomain && error.code == 102 { return }
        let offline = network.currentPath.status != .satisfied ||
            (error.domain == NSURLErrorDomain && error.code == NSURLErrorNotConnectedToInternet)
        failure(offline ? "Offline. Waiting for a connection…" : "Couldn’t reach Emberwake. Check your connection and retry.",
                offline: offline)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { handle(error) }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { handle(error) }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        failure("The page stopped. Try again to reconnect.")
    }

    private func dialog(_ frame: WKFrameInfo, _ message: String, confirm: Bool = false,
                        field: NSTextField? = nil, completion: @escaping (Bool) -> Void) {
        guard let window, window.attachedSheet == nil, frame.isMainFrame,
              let url = frame.request.url, Page.destination(for: url) == page else { return completion(false) }
        let alert = NSAlert()
        alert.messageText = page.rawValue
        alert.informativeText = message
        alert.accessoryView = field
        alert.addButton(withTitle: "OK")
        if confirm { alert.addButton(withTitle: "Cancel") }
        if let field { alert.window.initialFirstResponder = field }
        alert.beginSheetModal(for: window) { completion($0 == .alertFirstButtonReturn) }
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        dialog(frame, message) { _ in completionHandler() }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        dialog(frame, message, confirm: true, completion: completionHandler)
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String,
                 defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        let field = NSTextField(frame: NSRect(x: 0, y: 0, width: 260, height: 24))
        field.stringValue = defaultText ?? ""
        dialog(frame, prompt, confirm: true, field: field) { completionHandler($0 ? field.stringValue : nil) }
    }
}
