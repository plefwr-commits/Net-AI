import SwiftUI

/// Stage 52: the app's colors on the watch (src/theme/tokens.ts, palette). A
/// deep ink-green night, protein glowing orange to gold, water in aqua, and
/// meals in mint when numbers are off. No grey, no purple, no red.
enum NetColor {
  static let ink = rgb(0x07, 0x13, 0x0E)
  static let inkRaised = rgb(0x17, 0x33, 0x26)
  static let snow = rgb(0xF4, 0xFB, 0xF1)
  static let orange = rgb(0xFF, 0x9E, 0x3D)
  static let gold = rgb(0xFF, 0xD4, 0x47)
  static let lime = rgb(0xC6, 0xF4, 0x32)
  static let mint = rgb(0x2E, 0xF0, 0xA0)
  static let aqua = rgb(0x38, 0xD6, 0xF5)

  private static func rgb(_ red: Double, _ green: Double, _ blue: Double) -> Color {
    return Color(red: red / 255, green: green / 255, blue: blue / 255)
  }

  /// The ring's glow: protein, or meals with numbers off.
  static func ring(calm: Bool) -> [Color] {
    return calm ? [mint, lime, mint] : [orange, gold, orange]
  }
}

/// The ring, filling with a spring when a tap lands (still with Reduce Motion).
struct RingView: View {
  var fill: Double
  var hit: Bool
  var calm: Bool
  var lineWidth: CGFloat = 12

  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    let colors = NetColor.ring(calm: calm)
    ZStack {
      Circle()
        .stroke((calm ? NetColor.mint : NetColor.orange).opacity(0.16), lineWidth: lineWidth)
      Circle()
        .trim(from: 0, to: max(0.002, min(1, fill)))
        .stroke(
          AngularGradient(colors: colors, center: .center),
          style: StrokeStyle(lineWidth: lineWidth, lineCap: .round)
        )
        .rotationEffect(.degrees(-90))
        .shadow(color: colors[0].opacity(hit ? 0.95 : 0.55), radius: hit ? 9 : 4)
    }
    .animation(reduceMotion ? nil : .spring(response: 0.7, dampingFraction: 0.62), value: fill)
  }
}
