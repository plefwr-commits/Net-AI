import AppIntents
internal import ExpoAppIntents
import Foundation

private func normalizeUsualText(_ value: String) -> String {
  return
    value
    .folding(options: [.caseInsensitive, .diacriticInsensitive], locale: .current)
    .trimmingCharacters(in: .whitespacesAndNewlines)
}

/// Stage 52: one of your usuals, as Siri knows it. The list comes from the
/// app (src/siri/siriSync.ts publishes the "usual" catalog); the id is the
/// usual's key, which the app looks up again when it logs it.
struct UsualEntity: AppEntity {
  static let typeDisplayRepresentation: TypeDisplayRepresentation = "Usual"
  static let defaultQuery = UsualQuery()

  var id: String
  @Property(title: "Name")
  var name: String
  var subtitle: String?
  var synonyms: [String]

  var displayRepresentation: DisplayRepresentation {
    if let subtitle {
      if #available(iOS 17.0, *) {
        return DisplayRepresentation(
          title: "\(name)",
          subtitle: "\(subtitle)",
          synonyms: synonyms.map { LocalizedStringResource(stringLiteral: $0) }
        )
      }
      return DisplayRepresentation(title: "\(name)", subtitle: "\(subtitle)")
    }

    if #available(iOS 17.0, *) {
      return DisplayRepresentation(
        title: "\(name)",
        synonyms: synonyms.map { LocalizedStringResource(stringLiteral: $0) }
      )
    }
    return DisplayRepresentation(title: "\(name)")
  }

  init(record: AppIntentEntityRecord) {
    self.id = record.id
    self.subtitle = record.subtitle
    self.synonyms = record.synonyms
    self.name = record.title
  }

  private var searchableTerms: [String] {
    return [name] + synonyms
  }

  func matches(_ searchText: String) -> Bool {
    let normalizedSearch = normalizeUsualText(searchText)
    guard !normalizedSearch.isEmpty else {
      return false
    }

    return searchableTerms.map(normalizeUsualText).contains { term in
      normalizedSearch == term || normalizedSearch.contains(term) || term.contains(normalizedSearch)
    }
  }
}

/// Reads the usuals the app published. Empty until the app has run once with
/// some meals logged, so "Log a usual" has nothing to offer before that.
struct UsualQuery: EntityStringQuery {
  func entities(for identifiers: [String]) async throws -> [UsualEntity] {
    return try await AppIntentEntityStore.shared.entities(ofKind: "usual", matching: identifiers)
      .map(UsualEntity.init(record:))
  }

  func suggestedEntities() async throws -> [UsualEntity] {
    return try await AppIntentEntityStore.shared.entities(ofKind: "usual")
      .map(UsualEntity.init(record:))
  }

  func entities(matching string: String) async throws -> [UsualEntity] {
    return try await suggestedEntities().filter { $0.matches(string) }
  }
}
