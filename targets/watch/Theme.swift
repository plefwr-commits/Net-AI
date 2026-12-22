import SwiftUI

/// Stage 52: the app's colors on the watch (src/theme/tokens.ts, palette). The
/// watch keeps a dark screen, because the system draws its clock in white: warm
/// ink with ivory words, protein in amber to gold, water in pearl, and meals in
/// champagne when numbers are off. No cold grey, no purple, no red.
enum NetColor {
  static let ink = rgb(0x26, 0x1D, 0x10)
  static let ivory = rgb(0xFF, 0xFE, 0xFC)
  static let amber = rgb(0xCF, 0x8F, 0x26)
  static let gold = rgb(0xE3, 0xBE, 0x5A)
  static let champagne = rgb(0xF0, 0xE1, 0xB6)
  static let pearl = rgb(0xE7, 0xDD, 0xC8)

  private static func rgb(_ red: Double, _ green: Double, _ blue: Double) -> Color {
    return Color(red: red / 255, green: green / 255, blue: blue / 255)
  }

  /// The ring's glow: protein, or meals with numbers off.
  static func ring(calm: Bool) -> [Color] {
    return calm ? [champagne, pearl, champagne] : [amber, gold, amber]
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
        .stroke((calm ? NetColor.champagne : NetColor.amber).opacity(0.16), lineWidth: lineWidth)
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
