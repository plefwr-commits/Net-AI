internal import ExpoModulesCore

/// Stage 52: the app's JavaScript side of Siri's answers and the Apple Watch
/// (src/siri/siriSync.ts). Registered Expo inline module: the class, this
/// file and Name must all be NetWrist.
final class NetWrist: Module {
  public func definition() -> ExpoModulesCore.ModuleDefinition {
    Name("NetWrist")

    Events("onWatchState")

    OnCreate {
      NetWristLink.shared.onState = { [weak self] state in
        var body: [String: Any?] = [:]
        for (key, value) in state {
          body[key] = value
        }
        self?.sendEvent("onWatchState", body)
      }
      NetWristLink.shared.activate()
    }

    OnDestroy {
      NetWristLink.shared.onState = nil
    }

    /// Today's summary (JSON): Siri reads its answers from it, and it goes on to the watch.
    Function("setToday") { (json: String) in
      SiriDay.save(json)
      NetWristLink.shared.send(json)
    }

    /// Signed out: Siri and the watch forget the day.
    Function("clearToday") {
      SiriDay.clear()
      NetWristLink.shared.send(nil)
    }

    Function("watchState") { () -> [String: Bool] in
      return NetWristLink.shared.state()
    }
  }
}
