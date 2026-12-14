import Foundation

/// Stage 52: today as the phone sends it (src/siri/todaySummary.ts). Every
/// word in it was written by the app on the phone, so the watch shows the
/// same lines the app would.
struct WatchSummary: Codable, Equatable {
  struct Ring: Codable, Equatable {
    var fill: Double
    var big: String
    var of: String
    var hit: Bool
  }

  struct Water: Codable, Equatable {
    var glasses: Int
    var target: Int
    var words: String
    var steps: [String]?
  }

  struct Usual: Codable, Equatable, Identifiable {
    var id: String
    var title: String
    var subtitle: String
    var proteinG: Int
  }

  struct Words: Codable, Equatable {
    var title: String
    var usualsTitle: String
    var waterTitle: String
    var addGlass: String
    var sent: String
    var waiting: String
    var logged: String
    var noUsuals: String
    var freshBig: String
    var freshOf: String
    var freshLine: String
    var freshStreak: String
    var hit: String
    var mealWord: String
    var mealsWord: String
  }

  var v: Int
  var date: String
  /// Epoch milliseconds of the next 2am.
  var until: Double
  var numbersOff: Bool
  var ring: Ring
  var proteinG: Int
  var targetG: Int
  var meals: Int
  var plants: Int
  var streak: Int
  var lit: Bool
  var streakWords: String
  var water: Water
  var line: String
  var usuals: [Usual]
  /// Watch taps the phone has already counted.
  var applied: [String]
  var words: Words

  static func decode(_ json: String) -> WatchSummary? {
    guard let data = json.data(using: .utf8) else {
      return nil
    }
    return try? JSONDecoder().decode(WatchSummary.self, from: data)
  }
}

/// A tap on the watch the phone hasn't counted yet. The watch counts it in
/// straight away, and lets it go once the phone's summary lists its id.
struct PendingTap: Codable, Equatable, Identifiable {
  /// Also the meal's id on the phone, so a tap sent twice is logged once.
  var id: String
  /// "logUsual" or "addWater" (the names src/siri/intents.ts knows).
  var kind: String
  var usual: String?
  var proteinG: Int
  /// Epoch milliseconds of the tap.
  var at: Double
  /// The phone said it has it.
  var sent: Bool
}

/// What the watch and its complication draw right now.
struct WatchFace: Codable, Equatable {
  var fill: Double
  var big: String
  var of: String
  var line: String
  var streakWords: String
  var lit: Bool
  var hit: Bool
  var numbersOff: Bool
  var water: Int
  var waterTarget: Int
  var waterWords: String
  /// Epoch milliseconds of the next 2am: the complication turns over to the fresh ring then.
  var until: Double
  var freshBig: String
  var freshOf: String
  var freshLine: String
  var freshStreak: String
}

extension WatchSummary {
  /// With numbers off the ring is full at three meals, like the phone.
  static let calmFullMeals = 3.0

  /// Today with the watch's own taps counted in. After 2am (before the phone
  /// has sent the new day) it is the fresh ring plus any taps since.
  func face(pending: [PendingTap], now: Date) -> WatchFace {
    let nowMs = now.timeIntervalSince1970 * 1000
    let current = nowMs < until
    let taps = pending.filter { tap in
      !applied.contains(tap.id) && (current ? tap.at < until : tap.at >= until)
    }
    let meals = taps.filter { $0.kind == "logUsual" }
    let glasses = (current ? water.glasses : 0) + taps.filter { $0.kind == "addWater" }.count
    let steps = water.steps ?? []
    let waterWords = steps.isEmpty ? water.words : steps[min(glasses, steps.count - 1)]

    var face = WatchFace(
      fill: current ? ring.fill : 0,
      big: current ? ring.big : words.freshBig,
      of: current ? ring.of : words.freshOf,
      line: current ? line : words.freshLine,
      streakWords: current ? streakWords : words.freshStreak,
      lit: current ? lit : false,
      hit: current ? ring.hit : false,
      numbersOff: numbersOff,
      water: glasses,
      waterTarget: water.target,
      waterWords: waterWords,
      until: until,
      freshBig: words.freshBig,
      freshOf: words.freshOf,
      freshLine: words.freshLine,
      freshStreak: words.freshStreak
    )
    guard !meals.isEmpty else {
      return face
    }

    face.lit = true
    face.line = words.logged
    if numbersOff {
      let count = (current ? self.meals : 0) + meals.count
      face.big = "\(count)"
      face.of = count == 1 ? words.mealWord : words.mealsWord
      face.fill = min(1, Double(count) / Self.calmFullMeals)
      return face
    }
    let grams = (current ? proteinG : 0) + meals.reduce(0) { $0 + $1.proteinG }
    face.big = "\(grams)g"
    face.fill = targetG > 0 ? min(1, Double(grams) / Double(targetG)) : 0
    let hitNow = targetG > 0 && grams >= targetG
    if hitNow && !face.hit {
      face.line = words.hit
    }
    face.hit = hitNow
    return face
  }
}
