import GameController
import UIKit

@MainActor
final class ControllerInput {
    private let send: (String, Bool) -> Void
    private var observers: [NSObjectProtocol] = []
    private var enabled = false
    private var active = UIApplication.shared.applicationState == .active
    private var gamepad: GCExtendedGamepad?
    private var stick = Set<String>()
    private var held = Set<String>()
    private var suppressed = Set<String>()

    init(send: @escaping (String, Bool) -> Void) {
        self.send = send
        let names: [Notification.Name] = [
            .GCControllerDidConnect, .GCControllerDidDisconnect,
            UIApplication.willResignActiveNotification, UIApplication.didBecomeActiveNotification
        ]
        for name in names {
            let observer = NotificationCenter.default.addObserver(
                forName: name, object: nil, queue: .main
            ) { [weak self] _ in
                MainActor.assumeIsolated {
                    if name == UIApplication.willResignActiveNotification { self?.active = false }
                    if name == UIApplication.didBecomeActiveNotification { self?.active = true }
                    self?.refreshController()
                }
            }
            observers.append(observer)
        }
    }

    deinit {
        for observer in observers { NotificationCenter.default.removeObserver(observer) }
        gamepad?.valueChangedHandler = nil
    }

    func setEnabled(_ enabled: Bool) {
        self.enabled = enabled
        refreshController()
    }

    func releaseAll() {
        // A held control must return to neutral before it can fire again.
        suppressed.formUnion(held)
        apply([])
    }

    private func refreshController() {
        let pads = enabled && active ? GCController.controllers().compactMap(\.extendedGamepad) : []
        if let gamepad, pads.contains(where: { $0 === gamepad }) { return }

        gamepad?.valueChangedHandler = nil
        releaseAll()
        stick.removeAll()
        gamepad = pads.first
        guard let gamepad else { return }

        gamepad.controller?.handlerQueue = .main
        suppressed = keys(for: gamepad)
        gamepad.valueChangedHandler = { [weak self] pad, _ in
            guard let self, self.gamepad === pad else { return }
            let keys = self.keys(for: pad)
            self.suppressed.formIntersection(keys)
            self.apply(keys.subtracting(self.suppressed))
        }
    }

    // Merge sources before emitting transitions. Releasing X while the right
    // trigger is held, for example, must not interrupt a sustained attack.
    private func apply(_ next: Set<String>) {
        let previous = held
        held = next
        for key in previous.subtracting(next) { send(key, false) }
        for key in next.subtracting(previous) { send(key, true) }
    }

    private func keys(for pad: GCExtendedGamepad) -> Set<String> {
        let x = pad.leftThumbstick.xAxis.value
        let y = pad.leftThumbstick.yAxis.value
        for (key, value) in [("w", y), ("a", -x), ("s", -y), ("d", x)] {
            // Separate engage and release thresholds filter drift near the dead zone.
            if value >= (stick.contains(key) ? 0.25 : 0.45) {
                stick.insert(key)
            } else {
                stick.remove(key)
            }
        }

        var keys = stick
        if pad.dpad.up.isPressed { keys.insert("w") }
        if pad.dpad.left.isPressed { keys.insert("a") }
        if pad.dpad.down.isPressed { keys.insert("s") }
        if pad.dpad.right.isPressed { keys.insert("d") }
        if pad.buttonA.isPressed { keys.insert("e") }
        if pad.buttonB.isPressed { keys.insert("shift") }
        if pad.buttonX.isPressed || pad.rightTrigger.isPressed { keys.insert(" ") }
        if pad.buttonY.isPressed { keys.insert("f") }
        if pad.leftShoulder.isPressed { keys.insert("q") }
        if pad.rightShoulder.isPressed { keys.insert("t") }
        if pad.leftTrigger.isPressed { keys.insert("r") }
        if pad.buttonMenu.isPressed { keys.insert("escape") }
        if pad.buttonOptions?.isPressed == true { keys.insert("m") }
        return keys
    }
}
