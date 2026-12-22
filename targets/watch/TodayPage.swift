import SwiftUI
import WatchKit

/// Stage 52: the first page. The ring with today's protein (or meals with
/// numbers off), the streak flame and the line under it. A tap from the
/// usuals page lands here: the ring springs, "+26g" floats up, and hitting
/// the target makes the ring flare with a buzz.
struct TodayPage: View {
  @EnvironmentObject private var store: WristStore
  let face: WatchFace
  let words: WatchSummary.Words

  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var bubble: String?
  @State private var flare = false

  var body: some View {
    VStack(spacing: 6) {
      ZStack {
        RingView(fill: face.fill, hit: face.hit, calm: face.numbersOff)
          .scaleEffect(flare ? 1.08 : 1)
        VStack(spacing: 0) {
          Text(face.big)
            .font(.system(size: 30, weight: .heavy, design: .rounded))
            .foregroundStyle(face.hit ? NetColor.gold : NetColor.ivory)
            .contentTransition(.numericText())
            .minimumScaleFactor(0.5)
            .lineLimit(1)
          Text(face.of)
            .font(.footnote)
            .foregroundStyle(NetColor.ivory.opacity(0.6))
            .lineLimit(1)
        }
        .padding(.horizontal, 16)
        if let bubble {
          Text(bubble)
            .font(.system(.headline, design: .rounded).weight(.heavy))
            .foregroundStyle(face.numbersOff ? NetColor.champagne : NetColor.gold)
            .offset(y: -56)
            .transition(.asymmetric(insertion: .move(edge: .bottom).combined(with: .opacity), removal: .opacity))
        }
        if face.hit {
          Image(systemName: "sparkles")
            .font(.title3)
            .foregroundStyle(NetColor.gold)
            .offset(x: 46, y: -46)
            .transition(.scale.combined(with: .opacity))
        }
      }
      .frame(width: 118, height: 118)
      .accessibilityElement(children: .combine)

      HStack(spacing: 4) {
        Image(systemName: "flame.fill")
          .foregroundStyle(face.lit ? NetColor.amber : NetColor.ivory.opacity(0.35))
        Text(face.streakWords)
          .font(.footnote.weight(.semibold))
          .foregroundStyle(NetColor.ivory)
      }
      Text(status ?? face.line)
        .font(.footnote)
        .multilineTextAlignment(.center)
        .lineLimit(2)
        .foregroundStyle(NetColor.ivory.opacity(0.8))
    }
    .navigationTitle(words.title)
    .onChange(of: store.lastTap?.id) { _, _ in
      celebrate(store.lastTap)
    }
    .onChange(of: face.hit) { was, now in
      guard now, !was else {
        return
      }
      WKInterfaceDevice.current().play(.notification)
      guard !reduceMotion else {
        return
      }
      withAnimation(.spring(response: 0.3, dampingFraction: 0.4)) {
        flare = true
      }
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) {
        withAnimation(.spring(response: 0.5, dampingFraction: 0.6)) {
          flare = false
        }
      }
    }
  }

  /// "Waiting for your phone" while a tap is on its way, then "Sent to your phone" for a moment.
  private var status: String? {
    if store.waiting {
      return words.waiting
    }
    if let sent = store.lastSentAt, Date().timeIntervalSince(sent) < 4 {
      return words.sent
    }
    return nil
  }

  private func celebrate(_ tap: PendingTap?) {
    guard let tap, tap.kind == "logUsual" else {
      return
    }
    let text = tap.proteinG > 0 && !face.numbersOff ? "+\(tap.proteinG)g" : words.logged
    withAnimation(reduceMotion ? nil : .spring(response: 0.45, dampingFraction: 0.7)) {
      bubble = text
    }
    DispatchQueue.main.asyncAfter(deadline: .now() + 1.6) {
      withAnimation(reduceMotion ? nil : .easeOut(duration: 0.4)) {
        if bubble == text {
          bubble = nil
        }
      }
    }
  }
}
