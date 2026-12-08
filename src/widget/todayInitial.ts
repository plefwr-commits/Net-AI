// Stage 37: the widget's first look, before the app has ever run. app.config.ts
// points the expo-widgets plugin here (initialLayout); when the app is built it
// bundles this file with relative imports only, records the layout and these
// props, and the widget shows them until the app sends today's. The app itself
// never imports this file (syncWidget.native.ts registers the widget).

import { createWidget } from 'expo-widgets';

import { todayLayout } from './todayLayout';
import { WIDGET_NAME, widgetStart } from './widgetShape.ts';

export const todayInitial = createWidget(WIDGET_NAME, todayLayout, widgetStart());
