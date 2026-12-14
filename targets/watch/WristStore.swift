import Foundation
import SwiftUI
import WatchConnectivity
import WatchKit
import WidgetKit

/// Stage 52: the watch's copy of today, and its link to the phone.
///
/// The phone sends today's summary (the latest one waits for the watch even
/// when it's off). A tap on a usual or the water button is counted in on the
/// watch at once, then sent to the phone: as a message when the phone is in
/// reach (it answers when it has it), otherwise queued until it is. The phone
/// logs it once and lists its id in the next summary, and the watch lets go of
/// its own count. What the face shows is saved in the shared app group for the
/// complication.
final class WristStore: NSObject, ObservableObject, WCSessionDelegate, @unchecked Sendable {
  @Published private(set) var summary: WatchSummary?
  @Published private(set) var pending: [PendingTap] = []
  /// The newest tap, for the "+26g" that floats up from the ring.
  @Published private(set) var lastTap: PendingTap?
  @Published private(set) var lastSentAt: Date?

  private static let group = "group.app.netai.nutrition"
  private static let todayKey = "net-ai.watch.today"
  private static let pendingKey = "net-ai.watch.pending"
  static let faceKey = "net-ai.watch.face"
  /// Taps older than this are let go (the phone lets them go after three days too).
  private static let keepMs = 3.0 * 24 * 60 * 60 * 1000

  private let defaults = UserDefaults(suiteName: WristStore.group) ?? .standard

  override init() {
    super.init()
    load()
    if WCSession.isSupported() {
      let session = WCSession.default
      session.delegate = self
      session.activate()
    }
  }

  // MARK: Saved on the watch

  private func load() {
    if let json = defaults.string(forKey: Self.todayKey) {
      summary = WatchSummary.decode(json)
    }
    if let data = defaults.data(forKey: Self.pendingKey),
      let saved = try? JSONDecoder().decode([PendingTap].self, from: data)
    {
      pending = saved
    }
  }

  private func savePending() {
    if let data = try? JSONEncoder().encode(pending) {
      defaults.set(data, forKey: Self.pendingKey)
    }
    saveFace()
  }

  /// What the complication draws, and a nudge to redraw it.
  private func saveFace() {
    if let summary, let data = try? JSONEncoder().encode(summary.face(pending: pending, now: Date())) {
      defaults.set(data, forKey: Self.faceKey)
    } else {
      defaults.removeObject(forKey: Self.faceKey)
    }
    WidgetCenter.shared.reloadAllTimelines()
  }

  // MARK: From the phone

  private func apply(json: String) {
    guard !json.isEmpty else {
      // Signed out on the phone: forget the day and any taps.
      summary = nil
      pending = []
      defaults.removeObject(forKey: Self.todayKey)
      savePending()
      return
    }
    guard let next = WatchSummary.decode(json) else {
      return
    }
    summary = next
    defaults.set(json, forKey: Self.todayKey)
    let nowMs = Date().timeIntervalSince1970 * 1000
    pending.removeAll { next.applied.contains($0.id) || nowMs - $0.at > Self.keepMs }
    savePending()
  }

  private func receive(_ info: [String: Any]) {
    guard let json = info["today"] as? String else {
      return
    }
    DispatchQueue.main.async { [weak self] in
      self?.apply(json: json)
    }
  }

  // MARK: Taps

  func log(_ usual: WatchSummary.Usual) {
    add(PendingTap(id: Self.newId(), kind: "logUsual", usual: usual.id, proteinG: usual.proteinG, at: Self.nowMs(), sent: false))
    WKInterfaceDevice.current().play(.success)
  }

  func addGlass() {
    add(PendingTap(id: Self.newId(), kind: "addWater", usual: nil, proteinG: 0, at: Self.nowMs(), sent: false))
    WKInterfaceDevice.current().play(.click)
  }

  /// Still on its way to the phone.
  var waiting: Bool {
    return pending.contains { !$0.sent }
  }

  private static func newId() -> String {
    return UUID().uuidString.lowercased()
  }

  private static func nowMs() -> Double {
    return Date().timeIntervalSince1970 * 1000
  }

  private func add(_ tap: PendingTap) {
    pending.append(tap)
    lastTap = tap
    savePending()
    send(tap)
  }

  private func markSent(_ id: String) {
    guard let index = pending.firstIndex(where: { $0.id == id }) else {
      return
    }
    pending[index].sent = true
    lastSentAt = Date()
    savePending()
  }

  private func send(_ tap: PendingTap) {
    guard WCSession.isSupported() else {
      return
    }
    let session = WCSession.default
    // Sent when the session is ready (sendUnsent).
    guard session.activationState == .activated else {
      return
    }
    var info: [String: Any] = ["kind": tap.kind, "wid": tap.id, "at": tap.at]
    if let usual = tap.usual {
      info["usual"] = usual
    }
    let id = tap.id
    guard session.isReachable else {
      session.transferUserInfo(info)
      return
    }
    session.sendMessage(
      info,
      replyHandler: { [weak self] _ in
        DispatchQueue.main.async {
          self?.markSent(id)
        }
      },
      errorHandler: { _ in
        // Not in reach after all: queue it (the phone logs a tap once, however often it arrives).
        session.transferUserInfo(info)
      }
    )
  }

  /// Taps made before the link was ready, and not already queued.
  private func sendUnsent() {
    let session = WCSession.default
    let queued = Set(session.outstandingUserInfoTransfers.compactMap { $0.userInfo["wid"] as? String })
    for tap in pending where !tap.sent && !queued.contains(tap.id) {
      send(tap)
    }
  }

  // MARK: WCSessionDelegate

  func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
    guard activationState == .activated else {
      return
    }
    receive(session.receivedApplicationContext)
    DispatchQueue.main.async { [weak self] in
      self?.sendUnsent()
    }
  }

  func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
    receive(applicationContext)
  }

  /// The phone's complication update arrives this way, even when the watch app is closed.
  func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
    receive(userInfo)
  }

  func session(_ session: WCSession, didFinish userInfoTransfer: WCSessionUserInfoTransfer, error: Error?) {
    guard error == nil, let id = userInfoTransfer.userInfo["wid"] as? String else {
      return
    }
    DispatchQueue.main.async { [weak self] in
      self?.markSent(id)
    }
  }

  func sessionReachabilityDidChange(_ session: WCSession) {
    guard session.isReachable else {
      return
    }
    DispatchQueue.main.async { [weak self] in
      self?.sendUnsent()
    }
  }
}
