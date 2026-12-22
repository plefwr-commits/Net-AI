import SwiftUI
import WidgetKit

/// Stage 52: Net AI on the watch face. It draws what the watch app saved in
/// the shared app group (targets/watch/WristStore.swift, WatchFace), and
/// turns over to the fresh ring at 2am by itself. Tapping it opens the app.
struct FaceData: Codable {
  var fill: Double
  var big: String
  var of: String
  var line: String
  var streakWords: String
  var lit: Bool
  var hit: Bool
  var numbersOff: Bool
  var until: Double
  var freshBig: String
  var freshOf: String
  var freshLine: String
  var freshStreak: String

  static func load() -> FaceData? {
    guard
      let defaults = UserDefaults(suiteName: "group.app.netai.nutrition"),
      let data = defaults.data(forKey: "net-ai.watch.face")
    else {
      return nil
    }
    return try? JSONDecoder().decode(FaceData.self, from: data)
  }

  /// The face after 2am: an empty ring and the streak carried over.
  var fresh: FaceData {
    var next = self
    next.fill = 0
    next.big = freshBig
    next.of = freshOf
    next.line = freshLine
    next.streakWords = freshStreak
    next.lit = false
    next.hit = false
    return next
  }

  static let sample = FaceData(
    fill: 0.55, big: "62g", of: "of 112g", line: "Next +26g: Greek yogurt", streakWords: "4 day streak",
    lit: true, hit: false, numbersOff: false, until: 0,
    freshBig: "0g", freshOf: "of 112g", freshLine: "New day, fresh ring", freshStreak: "4 day streak"
  )
}

struct FaceEntry: TimelineEntry {
  let date: Date
  /// Nil until the phone has sent a day.
  let face: FaceData?
}

struct FaceProvider: TimelineProvider {
  func placeholder(in context: Context) -> FaceEntry {
    return FaceEntry(date: Date(), face: .sample)
  }

  func getSnapshot(in context: Context, completion: @escaping (FaceEntry) -> Void) {
    if context.isPreview {
      completion(FaceEntry(date: Date(), face: .sample))
      return
    }
    completion(entries(now: Date()).first ?? FaceEntry(date: Date(), face: nil))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<FaceEntry>) -> Void) {
    completion(Timeline(entries: entries(now: Date()), policy: .never))
  }

  /// Now, and the fresh ring at 2am if that is still to come.
  private func entries(now: Date) -> [FaceEntry] {
    guard let face = FaceData.load() else {
      return [FaceEntry(date: now, face: nil)]
    }
    let turnover = Date(timeIntervalSince1970: face.until / 1000)
    if now >= turnover {
      return [FaceEntry(date: now, face: face.fresh)]
    }
    return [FaceEntry(date: now, face: face), FaceEntry(date: turnover, face: face.fresh)]
  }
}

private enum FaceColor {
  static let amber = Color(red: 189.0 / 255, green: 141.0 / 255, blue: 52.0 / 255)
  static let gold = Color(red: 222.0 / 255, green: 183.0 / 255, blue: 103.0 / 255)
  static let champagne = Color(red: 225.0 / 255, green: 204.0 / 255, blue: 156.0 / 255)
  static let pearl = Color(red: 212.0 / 255, green: 206.0 / 255, blue: 193.0 / 255)

  static func ring(_ calm: Bool) -> Gradient {
    return Gradient(colors: calm ? [champagne, pearl] : [amber, gold])
  }
}

struct NetWatchFaceView: View {
  @Environment(\.widgetFamily) private var family
  let entry: FaceEntry

  var body: some View {
    if let face = entry.face {
      content(face)
    } else {
      Image(systemName: "circle.dashed")
        .font(.title3)
        .widgetAccentable()
    }
  }

  @ViewBuilder
  private func content(_ face: FaceData) -> some View {
    switch family {
    case .accessoryCircular:
      Gauge(value: face.fill) {
        Image(systemName: "flame.fill")
      } currentValueLabel: {
        Text(face.big)
          .minimumScaleFactor(0.5)
      }
      .gaugeStyle(.accessoryCircularCapacity)
      .tint(FaceColor.ring(face.numbersOff))
      .widgetAccentable()
    case .accessoryCorner:
      Text(face.big)
        .font(.system(.body, design: .rounded).weight(.bold))
        .widgetCurvesContent()
        .widgetLabel {
          Gauge(value: face.fill) {
            Text("")
          }
          .tint(FaceColor.ring(face.numbersOff))
        }
    case .accessoryInline:
      Text("\(face.big) \(face.of)")
    default:
      HStack(spacing: 8) {
        Gauge(value: face.fill) {
          Image(systemName: face.lit ? "flame.fill" : "flame")
        }
        .gaugeStyle(.accessoryCircularCapacity)
        .tint(FaceColor.ring(face.numbersOff))
        .widgetAccentable()
        VStack(alignment: .leading, spacing: 1) {
          Text("\(face.big) \(face.of)")
            .font(.headline)
            .minimumScaleFactor(0.6)
            .lineLimit(1)
            .widgetAccentable()
          Text(face.line)
            .font(.caption2)
            .lineLimit(2)
          Text(face.streakWords)
            .font(.caption2)
            .opacity(0.8)
            .lineLimit(1)
        }
      }
    }
  }
}

struct NetWatchFace: Widget {
  let kind = "NetWatchFace"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: FaceProvider()) { entry in
      NetWatchFaceView(entry: entry)
        .containerBackground(.fill.tertiary, for: .widget)
    }
    .configurationDisplayName("Net AI")
    .description("Your protein ring and streak on your watch face.")
    .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline, .accessoryCorner])
  }
}

@main
struct NetWatchFaceBundle: WidgetBundle {
  var body: some Widget {
    NetWatchFace()
  }
}
