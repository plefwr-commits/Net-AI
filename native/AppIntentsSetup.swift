internal import ExpoAppIntents
internal import ExpoModulesCore

/// Stage 52: wires the app's Siri shortcuts (native/NetIntents.swift) to
/// expo-app-intents. Registered Expo inline module: do not change the name of
/// this class or of this file.
final class AppIntentsSetup: Module {
  public func definition() -> ExpoModulesCore.ModuleDefinition {
    Name("AppIntentsSetup")

    OnCreate {
      // A usual logged in the app teaches Siri to suggest it again.
      AppIntentDonationRegistry.shared.register("logUsual", as: LogUsualIntent.self)

      Task {
        await AppIntentDispatcher.shared.setShortcutsRefreshHandler {
          AppShortcuts.updateAppShortcutParameters()
        }
        AppShortcuts.updateAppShortcutParameters()
      }
    }
  }
}
