import SwiftUI

/// Stage 52: the Net AI watch app. Three pages, top to bottom (turn the crown):
/// today's ring, your usuals, and water.
@main
struct NetWatchApp: App {
  @StateObject private var store = WristStore()

  var body: some Scene {
    WindowGroup {
      RootView()
        .environmentObject(store)
    }
  }
}

struct RootView: View {
  @EnvironmentObject private var store: WristStore
  @State private var page = 0

  var body: some View {
    // Once a minute, so the ring turns over at 2am on its own.
    TimelineView(.everyMinute) { context in
      if let summary = store.summary {
        let face = summary.face(pending: store.pending, now: context.date)
        NavigationStack {
          TabView(selection: $page) {
            TodayPage(face: face, words: summary.words)
              .tag(0)
            UsualsPage(usuals: summary.usuals, words: summary.words, calm: summary.numbersOff) { usual in
              store.log(usual)
              withAnimation {
                page = 0
              }
            }
            .tag(1)
            WaterPage(face: face, words: summary.words) {
              store.addGlass()
            }
            .tag(2)
          }
          .tabViewStyle(.verticalPage)
          .containerBackground(NetColor.ink.gradient, for: .tabView)
        }
      } else {
        WelcomeView()
      }
    }
  }
}

/// Before the phone has sent a day (first launch, or signed out on the phone).
/// The only words the watch has of its own.
struct WelcomeView: View {
  var body: some View {
    VStack(spacing: 10) {
      RingView(fill: 0.25, hit: false, calm: false, lineWidth: 10)
        .frame(width: 70, height: 70)
      Text("Net AI")
        .font(.headline)
        .foregroundStyle(NetColor.ivory)
      Text("Open Net AI on your iPhone to start your ring.")
        .font(.footnote)
        .multilineTextAlignment(.center)
        .foregroundStyle(NetColor.ivory.opacity(0.75))
    }
    .padding()
    .containerBackground(NetColor.ink.gradient, for: .navigation)
  }
}
