import SwiftUI

/// Stage 52: water, a glass at a time. The drops fill in as you tap, and the
/// last one of the day gets a splash.
struct WaterPage: View {
  let face: WatchFace
  let words: WatchSummary.Words
  let onAdd: () -> Void

  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  private var shown: Int {
    return max(face.waterTarget, min(face.water, 16))
  }

  var body: some View {
    VStack(spacing: 8) {
      LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 4), count: 4), spacing: 4) {
        ForEach(0..<shown, id: \.self) { index in
          Image(systemName: index < face.water ? "drop.fill" : "drop")
            .font(.title3)
            .foregroundStyle(index < face.water ? NetColor.pearl : NetColor.pearl.opacity(0.35))
            .scaleEffect(index == face.water - 1 && !reduceMotion ? 1.15 : 1)
            .animation(reduceMotion ? nil : .spring(response: 0.4, dampingFraction: 0.5), value: face.water)
        }
      }
      Text(face.waterWords)
        .font(.footnote.weight(.semibold))
        .foregroundStyle(NetColor.ivory)
        .contentTransition(.numericText())
      Button(action: onAdd) {
        Label(words.addGlass, systemImage: "drop.fill")
          .font(.headline)
          .frame(maxWidth: .infinity)
      }
      .buttonStyle(.borderedProminent)
      .tint(NetColor.pearl)
      .foregroundStyle(NetColor.ink)
    }
    .navigationTitle(words.waterTitle)
  }
}
