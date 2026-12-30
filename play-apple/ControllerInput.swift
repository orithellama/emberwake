import Foundation
import GameController
#if os(macOS)
import AppKit
private typealias GameApplication = NSApplication
#else
import UIKit
private typealias GameApplication = UIApplication
#endif

@MainActor
final class ControllerInput {
    private let send: (String, Bool) -> Void
    private var observers: [NSObjectProtocol] = []
    private var enabled = false
    #if os(macOS)
    private var active = NSApplication.shared.isActive
    #else
    private var active = UIApplication.shared.applicationState == .active
    #endif
    private var gamepad: GCExtendedGamepad?
    private var controls = ControllerKeys()

    var deadZone: Float {
        get { controls.deadZone }
        set {
            controls.deadZone = newValue
            if let gamepad { controls.update(gamepad, send: send) }
        }
    }

    init(send: @escaping (String, Bool) -> Void) {
        self.send = send
        let names: [Notification.Name] = [
            .GCControllerDidConnect, .GCControllerDidDisconnect,
            .GCControllerDidBecomeCurrent, .GCControllerUserCustomizationsDidChange,
            GameApplication.willResignActiveNotification, GameApplication.didBecomeActiveNotification
        ]
        for name in names {
            let observer = NotificationCenter.default.addObserver(
                forName: name, object: nil, queue: .main
            ) { [weak self] _ in
                MainActor.assumeIsolated {
                    if name == GameApplication.willResignActiveNotification { self?.active = false }
                    if name == GameApplication.didBecomeActiveNotification { self?.active = true }
                    if name == .GCControllerUserCustomizationsDidChange { self?.releaseAll() }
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
        controls.reset(gamepad, send: send)
    }

    private func refreshController() {
        let pads = enabled && active ? GCController.controllers().compactMap(\.extendedGamepad) : []
        let next = pads.first { $0 === GCController.current?.extendedGamepad } ?? pads.first
        guard gamepad !== next else { return }
        gamepad?.valueChangedHandler = nil
        gamepad = next
        releaseAll()
        guard let next else { return }

        next.controller?.handlerQueue = .main
        next.valueChangedHandler = { [weak self] pad, _ in
            MainActor.assumeIsolated {
                // Ignore callbacks still queued for a disconnected or inactive pad.
                guard let self, self.gamepad === pad else { return }
                self.controls.update(pad, send: self.send)
            }
        }
    }
}

// All platforms feed the same edge-triggered keyboard controls to the game.
struct ControllerKeys {
    private var threshold: Float = 0.25
    var deadZone: Float {
        get { threshold }
        set { threshold = newValue.isFinite ? min(0.45, max(0.12, newValue)) : 0.25 }
    }
    private var stick = Set<String>()
    private var held = Set<String>()
    private var suppressed = Set<String>()
    private var waitForCenter = false

    // Never replay buttons held across app switches, modal screens or a reconnect.
    // Rotating a held stick must not resume movement before it returns to center.
    mutating func reset(_ pad: GCExtendedGamepad?, send: (String, Bool) -> Void) {
        stick.removeAll()
        suppressed = pad.map(buttons) ?? []
        waitForCenter = false
        if let pad {
            waitForCenter = radius(pad.leftThumbstick) >= deadZone
        }
        apply([], send: send)
    }

    mutating func update(_ pad: GCExtendedGamepad, send: (String, Bool) -> Void) {
        steer(pad.leftThumbstick)
        var keys = buttons(pad)
        suppressed.formIntersection(keys)
        // Prefer deliberate directional presses over a drifting thumbstick.
        let dpadActive = !keys.isDisjoint(with: ["w", "a", "s", "d"])
        keys.subtract(suppressed)
        if !dpadActive { keys.formUnion(stick) }
        apply(keys, send: send)
    }

    private func radius(_ pad: GCControllerDirectionPad) -> Float {
        hypot(pad.xAxis.value, pad.yAxis.value)
    }

    private mutating func steer(_ pad: GCControllerDirectionPad) {
        let distance = radius(pad)
        // Radial hysteresis filters center drift equally on every heading.
        if distance < deadZone * 0.75 {
            waitForCenter = false
            stick.removeAll()
            return
        }
        guard !waitForCenter, !stick.isEmpty || distance >= deadZone else { return }
        let x = pad.xAxis.value, y = pad.yAxis.value
        let major = max(abs(x), abs(y))
        // Stabilize the eight directions on either side of a 22.5° boundary.
        for (key, value) in [("w", y), ("a", -x), ("s", -y), ("d", x)] {
            if value >= major * (stick.contains(key) ? 0.34 : 0.48) {
                stick.insert(key)
            } else {
                stick.remove(key)
            }
        }
    }

    private func buttons(_ pad: GCExtendedGamepad) -> Set<String> {
        var keys = Set<String>()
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
        if pad.leftThumbstickButton?.isPressed == true { keys.insert("v") }
        if pad.rightThumbstickButton?.isPressed == true { keys.insert("b") }
        return keys
    }

    private mutating func apply(_ next: Set<String>, send: (String, Bool) -> Void) {
        guard held != next else { return }
        let previous = held
        held = next
        for key in previous.subtracting(next).sorted() { send(key, false) }
        for key in next.subtracting(previous).sorted() { send(key, true) }
    }
}
