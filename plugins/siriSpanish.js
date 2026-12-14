// Stage 53: Siri in Spanish. App Shortcut phrases are translated in their own
// strings file (AppShortcuts.strings), keyed by the English phrase with
// ${applicationName} and ${usual} where the Swift has \(.applicationName) and
// \(\.$usual). The phrases live in languages/siri-es.json, and
// tests/guards/siriNative.test.ts keeps them in step with native/AppShortcuts.swift
// and the phrases Settings shows. Everything else Siri says in Spanish (intent
// names, descriptions, "Registrando...") is in languages/es.json.

const { IOSConfig, withXcodeProject } = require('expo/config-plugins');
const path = require('path');

const phrases = require('../languages/siri-es.json');

module.exports = function withSiriSpanish(config) {
  return withXcodeProject(config, async (cfg) => {
    const { projectRoot } = cfg.modRequest;
    const projectName = IOSConfig.XcodeUtils.getProjectName(projectRoot);
    cfg.modResults = await IOSConfig.Locales.writeStringsFile({
      localesMap: { es: phrases },
      supportingDirectory: path.join(projectRoot, 'ios', projectName, 'Supporting'),
      fileName: 'AppShortcuts.strings',
      projectName,
      project: cfg.modResults,
    });
    return cfg;
  });
};
