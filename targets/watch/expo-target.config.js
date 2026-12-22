// Stage 52: the Net AI Apple Watch app (installs with the iPhone app). It shows
// today's ring, streak and next stop, logs a usual in one tap and adds water.
// The phone sends it the day (native/NetWristLink.swift); taps go back to the
// phone, which logs them. Built by @bacons/apple-targets; NET_AI_WATCH=off
// leaves it out of a build (see app.config.ts).

/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: 'watch',
  name: 'NetWatch',
  displayName: 'Net AI',
  bundleIdentifier: '.watchkitapp',
  deploymentTarget: '10.0',
  icon: '../../assets/icon.png',
  colors: {
    $accent: '#E3BE5A',
  },
  frameworks: ['SwiftUI', 'WatchConnectivity', 'WidgetKit'],
  // Shared with the watch face complication (targets/watch-widget).
  entitlements: {
    'com.apple.security.application-groups': ['group.app.netai.nutrition'],
  },
};
