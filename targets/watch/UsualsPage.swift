import SwiftUI

/// Stage 52: your usuals, one tap each. A tap logs it exactly as last time
/// (on the phone) and flips back to the ring so you see it fill.
struct UsualsPage: View {
  let usuals: [WatchSummary.Usual]
  let words: WatchSummary.Words
  let calm: Bool
  let onLog: (WatchSummary.Usual) -> Void

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 6) {
        Text(words.usualsTitle)
          .font(.headline)
          .foregroundStyle(NetColor.snow)
        if usuals.isEmpty {
          Text(words.noUsuals)
            .font(.footnote)
            .foregroundStyle(NetColor.snow.opacity(0.7))
        }
        ForEach(usuals) { usual in
          Button {
            onLog(usual)
          } label: {
            HStack(spacing: 8) {
              Image(systemName: "plus.circle.fill")
                .font(.title3)
                .foregroundStyle(calm ? NetColor.mint : NetColor.orange)
              VStack(alignment: .leading, spacing: 1) {
                Text(usual.title)
                  .font(.body.weight(.semibold))
                  .foregroundStyle(NetColor.snow)
                  .lineLimit(2)
                Text(usual.subtitle)
                  .font(.footnote)
                  .foregroundStyle(calm ? NetColor.mint : NetColor.gold)
                  .lineLimit(1)
              }
              Spacer(minLength: 0)
            }
            .padding(.vertical, 4)
          }
          .buttonStyle(.bordered)
          .tint(calm ? NetColor.mint : NetColor.orange)
        }
      }
    }
    .navigationTitle(words.usualsTitle)
  }
}
