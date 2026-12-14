import Foundation

/// Stage 52: today's summary as the phone's JavaScript last wrote it
/// (src/siri/todaySummary.ts). Siri reads its answers from here without
/// opening the app, and NetWristLink sends it on to the Apple Watch. Every
/// line in it was written by the app, so the app's copy rules cover them.
struct SiriDaySummary: Decodable {
  struct Say: Decodable {
    let today: String
    let next: String
    let fresh: String
    let freshNext: String
    let water: [String]
  }

  struct Water: Decodable {
    let glasses: Int
    let target: Int
  }

  let v: Int
  let date: String
  /// Epoch milliseconds of the next 2am, when the app day turns over.
  let until: Double
  let numbersOff: Bool
  let water: Water
  let say: Say
}

enum SiriDay {
  static let key = "net-ai.today.v1"
  /// Before the app has run once (or after signing out).
  // Stage 53: Spanish from languages/es.json (Localizable.strings).
  static let notYet = String(localized: "Open Net AI once so I can see your day.")

  static func json() -> String? {
    return UserDefaults.standard.string(forKey: key)
  }

  static func save(_ json: String) {
    UserDefaults.standard.set(json, forKey: key)
  }

  static func clear() {
    UserDefaults.standard.removeObject(forKey: key)
  }

  static func summary() -> SiriDaySummary? {
    guard let text = json(), let data = text.data(using: .utf8) else {
      return nil
    }
    return try? JSONDecoder().decode(SiriDaySummary.self, from: data)
  }

  /// Still the same app day the summary was written on.
  static func isCurrent(_ summary: SiriDaySummary, now: Date = Date()) -> Bool {
    return now.timeIntervalSince1970 * 1000 < summary.until
  }

  /// "You're at 62 grams of protein..." (or meals and plants with numbers off).
  static func todayLine() -> String {
    guard let summary = summary() else {
      return notYet
    }
    return isCurrent(summary) ? summary.say.today : summary.say.fresh
  }

  /// "Next up: ..."
  static func nextLine() -> String {
    guard let summary = summary() else {
      return notYet
    }
    return isCurrent(summary) ? summary.say.next : summary.say.freshNext
  }

  /// Counts one more glass in the stored summary, so Siri and the watch count
  /// along before the app has carried it out, and returns what Siri says. Nil
  /// when there is no summary to count in (the app hasn't run, or signed out).
  static func addGlass() -> String? {
    guard
      let summary = summary(),
      let text = json(),
      let data = text.data(using: .utf8),
      var object = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
      var water = object["water"] as? [String: Any]
    else {
      return nil
    }
    let current = isCurrent(summary)
    let glasses = (current ? summary.water.glasses : 0) + 1
    let lines = summary.say.water
    let line = lines.isEmpty ? "" : lines[min(glasses, lines.count) - 1]
    // After 2am the stored day is over: the app starts the new one when it opens.
    guard current else {
      return line
    }
    water["glasses"] = glasses
    if let steps = water["steps"] as? [String], !steps.isEmpty {
      water["words"] = steps[min(glasses, steps.count - 1)]
    }
    object["water"] = water
    if let updated = try? JSONSerialization.data(withJSONObject: object),
      let updatedText = String(data: updated, encoding: .utf8)
    {
      save(updatedText)
      NetWristLink.shared.send(updatedText)
    }
    return line
  }
}
