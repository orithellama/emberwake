// From the repository root on macOS:
// xcrun swiftc play-apple/ControllerInput.swift play-apple/Tests/ControllerInputTests.swift -o /tmp/ew-controller-tests && /tmp/ew-controller-tests
import GameController

@main
struct ControllerInputTests {
    static func main() {
        // Apple's writable snapshot profile exercises the same directional,
        // trigger and button APIs as a paired extended gamepad.
        let controller = GCController.withExtendedGamepad()
        defer { withExtendedLifetime(controller) {} }
        let pad = controller.extendedGamepad!
        var keys = ControllerKeys()
        var events = [String]()
        func record(_ key: String, _ down: Bool) {
            events.append((down ? "+" : "-") + key)
        }
        func expect(_ expected: [String], line: UInt = #line) {
            keys.update(pad, send: record)
            precondition(expected == events, "Line \(line): expected \(expected), received \(events)")
            events.removeAll()
        }
        func move(_ x: Float, _ y: Float) {
            pad.leftThumbstick.setValueForXAxis(x, yAxis: y)
        }
        precondition(keys.deadZone == 0.25)
        keys.deadZone = -1
        precondition(keys.deadZone == 0.12)
        keys.deadZone = 1
        precondition(keys.deadZone == 0.45)
        keys.deadZone = .nan
        precondition(keys.deadZone == 0.25)

        move(0.24, 0); expect([])
        move(0.2, 0.2); expect(["+d", "+w"])
        move(0.15, 0.15); expect([])
        move(0.1, 0.1); expect(["-d", "-w"])
        move(1, 0.41); expect(["+d"])
        move(1, 0.52); expect(["+w"])
        move(1, 0.4); expect([])
        move(1, 0.28); expect(["-w"])
        move(-1, 0); expect(["-d", "+a"])
        pad.dpad.setValueForXAxis(1, yAxis: 0); expect(["-a", "+d"])
        move(0, 0); expect([])
        pad.dpad.setValueForXAxis(0, yAxis: 0); expect(["-d"])

        // X and the right trigger are two sources for the same held action.
        pad.buttonX.setValue(1); expect(["+ "])
        pad.rightTrigger.setValue(1); expect([])
        pad.buttonX.setValue(0); expect([])
        pad.rightTrigger.setValue(0); expect(["- "])

        // Switching apps releases every key, with no replay on resume.
        move(0, -1); expect(["+s"])
        pad.buttonA.setValue(1); expect(["+e"])
        keys.reset(nil, send: record)
        keys.reset(pad, send: record)
        expect(["-e", "-s"])
        move(1, 0); expect([])
        pad.buttonB.setValue(1); expect(["+shift"])
        pad.buttonB.setValue(0); expect(["-shift"])
        pad.buttonA.setValue(0); expect([])
        move(0, 0); expect([])
        move(1, 0); expect(["+d"])
        pad.buttonA.setValue(1); expect(["+e"])
        keys.reset(pad, send: record)
        expect(["-d", "-e"])
        pad.buttonA.setValue(0); move(0, 0); expect([])

        let actions: [(GCControllerButtonInput?, String)] = [
            (pad.buttonY, "f"), (pad.leftShoulder, "q"), (pad.rightShoulder, "t"),
            (pad.leftTrigger, "r"), (pad.buttonMenu, "escape"), (pad.buttonOptions, "m"),
            (pad.leftThumbstickButton, "v"), (pad.rightThumbstickButton, "b")
        ]
        for (button, key) in actions {
            guard let button else { continue }
            button.setValue(1); expect(["+" + key])
            button.setValue(0); expect(["-" + key])
        }
        print("Controller movement, dead zone, buttons and input recovery passed.")
    }
}
