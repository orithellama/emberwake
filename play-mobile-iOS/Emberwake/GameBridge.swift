import UIKit
@preconcurrency import WebKit

// The bridge has no account, token or filesystem methods. The game retains
// its normal session cookie and uses the website's authoritative WebSocket.
@MainActor
final class GameBridge: NSObject, WKScriptMessageHandler {
    weak var owner: GameViewController?

    static let name = "emberwake"
    static let tablet = UIDevice.current.userInterfaceIdiom == .pad
    static let deviceName = tablet ? "iPad" : "iPhone"
    static let menuScript = """
    (() => {
      const send = name => window.webkit.messageHandlers.emberwake.postMessage(name);
      document.getElementById('downloadApps')?.remove();
      document.getElementById('scanDevice')?.setAttribute('data-camera', '');
      const settings = document.querySelector('#settings');
      if (settings && document.querySelector('#titlePlay')) {
        const row = document.createElement('div');
        row.className = 'row';
        const label = document.createElement('div');
        label.className = 'info';
        label.textContent = '\(deviceName)';
        row.appendChild(label);
        const actions = [['Controls','controls'],['Share','share']];
        if (\(tablet)) actions.push(['Guide','guide']);
        for (const [text, action] of actions) {
          const button = document.createElement('button');
          button.className = 'action';
          button.textContent = text;
          button.addEventListener('click', () => send(action));
          row.appendChild(button);
        }
        settings.prepend(row);
      }
      document.addEventListener('pointerdown', event => {
        if (event.isTrusted && event.pointerType === 'touch' &&
            event.target.closest('#attack,#use,#dodge,#quickTray .slot,#combat button')) send('tap');
      }, {capture:true, passive:true});
    })()
    """

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame,
              let url = message.frameInfo.request.url, GameSite.owns(url),
              let action = message.body as? String else { return }
        owner?.receive(action)
    }

    static let keyScript = """
      if (down && (document.hidden || document.querySelector('#updateGate[open]'))) return;
      if (down && document.activeElement?.matches('input,textarea,select,[contenteditable=true]')) return;
      if (!document.body) return;
      document.body.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup',
        {key, bubbles:true, cancelable:true}));
    """
}
