// Stage 52: Net AI on the watch face (a WidgetKit complication). It draws the
// ring the watch app saved in the shared app group, and turns over to a fresh
// ring at 2am on its own. Embedded in the watch app (targets/watch).

/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: 'watch-widget',
  name: 'NetWatchFace',
  displayName: 'Net AI',
  bundleIdentifier: '.watchkitapp.face',
  deploymentTarget: '10.0',
  colors: {
    $accent: '#FF9E3D',
    $widgetBackground: '#07130E',
  },
  entitlements: {
    'com.apple.security.application-groups': ['group.app.netai.nutrition'],
  },
};
