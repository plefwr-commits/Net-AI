import Foundation
import UIKit
import WatchConnectivity
internal import ExpoAppIntents

/// Stage 52: the iPhone's side of the link to the Net AI watch app.
///
/// To the watch: today's summary goes out as the application context (the
/// watch reads the latest one whenever it opens), and, when Net AI is on the
/// watch face, as a complication update so the face changes without opening
/// the watch app (the system allows a limited number a day, so only when what
/// the face shows changed).
///
/// From the watch: a tap on a usual or the water button arrives as a message
/// (watch app open and phone in reach) or a queued transfer (later). Either
/// way it goes into the same queue Siri uses, so the app carries it out once,
/// with the same code (src/siri/intents.ts), the next time it runs. The app is
/// woken in the background for a message, and asks for a little time so it
/// can finish then.
final class NetWristLink: NSObject, WCSessionDelegate, @unchecked Sendable {
  static let shared = NetWristLink()

  /// Set by the NetWrist module while JavaScript is listening.
  var onState: (([String: Bool]) -> Void)?

  private let lock = NSLock()
  private var started = false
  /// The newest summary, kept until the session is ready (nil after sign-out).
  private var latest: String??
  private let faceKey = "net-ai.watch.face.v1"

  private var session: WCSession? {
    return WCSession.isSupported() ? WCSession.default : nil
  }

  func activate() {
    lock.lock()
    defer { lock.unlock() }
    guard !started, let session else {
      return
    }
    started = true
    session.delegate = self
    session.activate()
  }

  func state() -> [String: Bool] {
    guard let session else {
      return ["supported": false, "paired": false, "installed": false, "reachable": false, "complication": false]
    }
    let active = session.activationState == .activated
    return [
      "supported": true,
      "paired": active && session.isPaired,
      "installed": active && session.isPaired && session.isWatchAppInstalled,
      "reachable": active && session.isReachable,
      "complication": active && session.isPaired && session.isComplicationEnabled,
    ]
  }

  /// Sends today's summary to the watch, or an empty one after sign-out.
  func send(_ json: String?) {
    activate()
    lock.lock()
    latest = .some(json)
    lock.unlock()
    flush()
  }

  private func flush() {
    guard let session, session.activationState == .activated else {
      return
    }
    lock.lock()
    guard let pending = latest else {
      lock.unlock()
      return
    }
    latest = nil
    lock.unlock()
    guard session.isPaired, session.isWatchAppInstalled else {
      return
    }
    let json = pending ?? ""
    let context: [String: Any] = ["today": json, "sentAt": Date().timeIntervalSince1970]
    try? session.updateApplicationContext(context)

    guard session.isComplicationEnabled, session.remainingComplicationUserInfoTransfers > 0 else {
      return
    }
    let face = Self.faceOf(json)
    let defaults = UserDefaults.standard
    if defaults.string(forKey: faceKey) == face {
      return
    }
    defaults.set(face, forKey: faceKey)
    session.transferCurrentComplicationUserInfo(context)
  }

  /// What the watch face shows, so a complication update is only spent on a change.
  private static func faceOf(_ json: String) -> String {
    guard
      let data = json.data(using: .utf8),
      let object = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
    else {
      return json
    }
    let ring = object["ring"] as? [String: Any] ?? [:]
    let water = object["water"] as? [String: Any] ?? [:]
    let parts: [Any] = [
      object["date"] ?? "",
      ring["big"] ?? "",
      ring["of"] ?? "",
      object["line"] ?? "",
      object["streakWords"] ?? "",
      object["lit"] ?? false,
      water["glasses"] ?? 0,
    ]
    return parts.map { "\($0)" }.joined(separator: "|")
  }

  private func emitState() {
    let state = state()
    DispatchQueue.main.async { [weak self] in
      self?.onState?(state)
    }
  }

  // MARK: From the watch

  private func handle(_ info: [String: Any]) -> Bool {
    guard let kind = info["kind"] as? String, kind == "logUsual" || kind == "addWater" else {
      return false
    }
    var params: AppIntentParams = ["from": .string("watch")]
    if let wid = info["wid"] as? String {
      params["wid"] = .string(wid)
    }
    if let usual = info["usual"] as? String {
      params["usual"] = .string(usual)
    }
    if let at = info["at"] as? Double {
      params["at"] = .double(at)
    }
    keepAwakeBriefly()
    let request = params
    Task {
      await AppIntentDispatcher.shared.dispatch(name: kind, params: request)
    }
    return true
  }

  /// A little background time, so the app can log what the watch sent before iOS suspends it.
  private func keepAwakeBriefly() {
    DispatchQueue.main.async {
      let box = BackgroundTaskBox()
      box.id = UIApplication.shared.beginBackgroundTask(withName: "NetWristLog") {
        box.end()
      }
      DispatchQueue.main.asyncAfter(deadline: .now() + 20) {
        box.end()
      }
    }
  }

  // MARK: WCSessionDelegate

  func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
    if activationState == .activated {
      flush()
    }
    emitState()
  }

  func sessionDidBecomeInactive(_ session: WCSession) {
    emitState()
  }

  func sessionDidDeactivate(_ session: WCSession) {
    // Switching to another watch: start again with the new one.
    session.activate()
    emitState()
  }

  func sessionWatchStateDidChange(_ session: WCSession) {
    flush()
    emitState()
  }

  func sessionReachabilityDidChange(_ session: WCSession) {
    emitState()
  }

  func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
    _ = handle(message)
  }

  func session(_ session: WCSession, didReceiveMessage message: [String: Any], replyHandler: @escaping ([String: Any]) -> Void) {
    replyHandler(["ok": handle(message)])
  }

  func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
    _ = handle(userInfo)
  }
}

/// One background task, ended once (by the system's deadline or after 20 seconds).
private final class BackgroundTaskBox: @unchecked Sendable {
  var id: UIBackgroundTaskIdentifier = .invalid

  func end() {
    guard id != .invalid else {
      return
    }
    let ending = id
    id = .invalid
    UIApplication.shared.endBackgroundTask(ending)
  }
}
