import AppIntents
internal import ExpoAppIntents
internal import ExpoModulesCore
import Foundation

// Stage 52: what you can ask Siri (and the Shortcuts app) to do in Net AI.
// Questions are answered right here from today's summary (SiriDay.swift), so
// the app doesn't open. Logging a usual opens the app, which logs it exactly
// like the usuals row and shows the ring fill. Water is counted here and
// carried out by the app the next time it runs (src/siri/intents.ts). The
// dispatch names and keys match src/siri/intents.ts; keep them in step.

/// "How is my protein in Net AI"
struct ProteinTodayIntent: AppIntent {
  static let title: LocalizedStringResource = "How Is My Day"
  static let description = IntentDescription("Hear your protein, streak and day so far.")
  static let openAppWhenRun: Bool = false

  @MainActor
  func perform() async throws -> some IntentResult & ProvidesDialog {
    let line = SiriDay.todayLine()
    return .result(dialog: "\(line)")
  }
}

/// "What should I eat next in Net AI"
struct WhatNextIntent: AppIntent {
  static let title: LocalizedStringResource = "What To Eat Next"
  static let description = IntentDescription("Hear your next stop from Plan my day.")
  static let openAppWhenRun: Bool = false

  @MainActor
  func perform() async throws -> some IntentResult & ProvidesDialog {
    let line = SiriDay.nextLine()
    return .result(dialog: "\(line)")
  }
}

/// "Log a usual in Net AI", or "Log Greek yogurt bowl in Net AI"
struct LogUsualIntent: AppIntent {
  static let title: LocalizedStringResource = "Log a Usual"
  static let description = IntentDescription("Log one of your usual meals again, just like last time.")
  static let openAppWhenRun: Bool = true

  @Parameter(title: "Usual", requestValueDialog: "Which usual?")
  var usual: UsualEntity

  static var parameterSummary: some ParameterSummary {
    Summary("Log \(\.$usual)")
  }

  @MainActor
  func perform() async throws -> some IntentResult & ProvidesDialog {
    await AppIntentDispatcher.shared.dispatch(
      name: "logUsual",
      params: [
        "usual": .string(usual.id),
        "from": .string("siri"),
      ]
    )
    return .result(dialog: "Logging \(usual.name).")
  }
}

/// Lets the app donate a usual it just logged (src/siri/siriSync.ts), so Siri
/// can suggest it at the same time tomorrow.
extension LogUsualIntent: DonatableAppIntent {
  struct DonationParams: Record {
    @Field(.required) var usual: String = ""
  }

  final class UnknownUsualException: GenericException<String>, @unchecked Sendable {
    override var reason: String {
      return "No usual '\(param)' is in the published 'usual' catalog, so it cannot be donated."
    }
  }

  init(donationParams: DonationParams) async throws {
    self.init()
    guard let found = try await UsualQuery().entities(for: [donationParams.usual]).first else {
      throw UnknownUsualException(donationParams.usual)
    }
    self.usual = found
  }
}

/// "Add water in Net AI"
struct AddWaterIntent: AppIntent {
  static let title: LocalizedStringResource = "Add a Glass of Water"
  static let description = IntentDescription("Add one glass of water to today.")
  static let openAppWhenRun: Bool = false

  @MainActor
  func perform() async throws -> some IntentResult & ProvidesDialog {
    guard let line = SiriDay.addGlass() else {
      return .result(dialog: "\(SiriDay.notYet)")
    }
    await AppIntentDispatcher.shared.dispatch(
      name: "addWater",
      params: [
        "from": .string("siri"),
        "at": .double(Date().timeIntervalSince1970 * 1000),
      ]
    )
    return .result(dialog: "\(line)")
  }
}

/// The screens Siri can open. `to` matches OPEN_ROUTES in src/siri/intents.ts.
private func openScreen(_ to: String) async {
  await AppIntentDispatcher.shared.dispatch(
    name: "open",
    params: [
      "to": .string(to),
      "from": .string("siri"),
    ]
  )
}

/// "Talk to log in Net AI"
struct TalkToLogIntent: AppIntent {
  static let title: LocalizedStringResource = "Talk to Log"
  static let description = IntentDescription("Say what you ate and Net AI logs it.")
  static let openAppWhenRun: Bool = true

  @MainActor
  func perform() async throws -> some IntentResult {
    await openScreen("say")
    return .result()
  }
}

/// "Log food in Net AI"
struct LogFoodIntent: AppIntent {
  static let title: LocalizedStringResource = "Log Food"
  static let description = IntentDescription("Open logging: photo, search, barcode or type it in.")
  static let openAppWhenRun: Bool = true

  @MainActor
  func perform() async throws -> some IntentResult {
    await openScreen("log")
    return .result()
  }
}

/// "Check in with Net AI"
struct CheckInIntent: AppIntent {
  static let title: LocalizedStringResource = "Morning Check-in"
  static let description = IntentDescription("Open your good morning check-in.")
  static let openAppWhenRun: Bool = true

  @MainActor
  func perform() async throws -> some IntentResult {
    await openScreen("checkin")
    return .result()
  }
}

/// "Make my report in Net AI"
struct MakeReportIntent: AppIntent {
  static let title: LocalizedStringResource = "Make My Report"
  static let description = IntentDescription("Open the report for your dietitian, doctor or trainer.")
  static let openAppWhenRun: Bool = true

  @MainActor
  func perform() async throws -> some IntentResult {
    await openScreen("report")
    return .result()
  }
}
