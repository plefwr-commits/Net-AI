import AppIntents

/// Stage 52: the phrases Siri knows for Net AI, ready as soon as the app is
/// installed (no setup). Every phrase includes \(.applicationName) or it is
/// dropped at build time, and an app can have at most 10. The Settings page
/// (src/copy/siriCopy.ts, settings.phrases) shows the first phrase of each.
struct AppShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: ProteinTodayIntent(),
      phrases: [
        "How is my protein in \(.applicationName)",
        "How is my day in \(.applicationName)",
        "Check my protein in \(.applicationName)",
      ],
      shortTitle: "How is my day",
      systemImageName: "circle.dashed"
    )
    AppShortcut(
      intent: WhatNextIntent(),
      phrases: [
        "What should I eat next in \(.applicationName)",
        "What is next in \(.applicationName)",
      ],
      shortTitle: "What to eat next",
      systemImageName: "fork.knife"
    )
    AppShortcut(
      intent: LogUsualIntent(),
      phrases: [
        "Log a usual in \(.applicationName)",
        "Log \(\.$usual) in \(.applicationName)",
        "Log my usual in \(.applicationName)",
      ],
      shortTitle: "Log a usual",
      systemImageName: "arrow.counterclockwise"
    )
    AppShortcut(
      intent: AddWaterIntent(),
      phrases: [
        "Add water in \(.applicationName)",
        "Log a glass of water in \(.applicationName)",
      ],
      shortTitle: "Add water",
      systemImageName: "drop"
    )
    AppShortcut(
      intent: TalkToLogIntent(),
      phrases: [
        "Talk to log in \(.applicationName)",
        "Tell \(.applicationName) what I ate",
      ],
      shortTitle: "Talk to log",
      systemImageName: "mic"
    )
    AppShortcut(
      intent: LogFoodIntent(),
      phrases: [
        "Log food in \(.applicationName)",
        "Log a meal in \(.applicationName)",
      ],
      shortTitle: "Log food",
      systemImageName: "plus.circle"
    )
    AppShortcut(
      intent: CheckInIntent(),
      phrases: [
        "Check in with \(.applicationName)",
        "Good morning \(.applicationName)",
      ],
      shortTitle: "Check in",
      systemImageName: "sun.max"
    )
    AppShortcut(
      intent: MakeReportIntent(),
      phrases: [
        "Make my report in \(.applicationName)",
      ],
      shortTitle: "My report",
      systemImageName: "doc.text"
    )
  }
}
