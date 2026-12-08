// Stage 37: app.config.ts can't import the app's copy, so the widget's name and
// line in the phone's widget gallery are repeated there. This keeps them equal,
// and checks the plugin points at the widget's first look.

import fs from 'node:fs';
import path from 'node:path';

import config from '../../app.config.ts';

import { widgetCopy } from '@/copy/widgetCopy.ts';
import { WIDGET_NAME } from '@/widget/widgetShape.ts';

interface WidgetEntry {
  name: string;
  displayName: string;
  description: string;
  ios: { supportedFamilies: string[]; initialLayout: string };
  android: { initialLayout: string };
}

const plugin = (config.plugins ?? []).find((p) => Array.isArray(p) && p[0] === 'expo-widgets') as
  | [string, { enableAndroid: boolean; widgets: WidgetEntry[] }]
  | undefined;

describe('home screen widget config', () => {
  it('registers one widget with the app name and words', () => {
    expect(plugin).toBeDefined();
    const widgets = plugin?.[1].widgets ?? [];
    expect(widgets).toHaveLength(1);
    expect(widgets[0]).toMatchObject({ name: WIDGET_NAME, displayName: widgetCopy.name, description: widgetCopy.description });
  });

  it('turns on Android and offers the home and Lock Screen sizes on iPhone', () => {
    expect(plugin?.[1].enableAndroid).toBe(true);
    expect(plugin?.[1].widgets[0].ios.supportedFamilies).toEqual(['systemSmall', 'systemMedium', 'accessoryCircular', 'accessoryRectangular', 'accessoryInline']);
  });

  it('builds the first look from a file that exists', () => {
    const entry = plugin?.[1].widgets[0];
    for (const file of [entry?.ios.initialLayout, entry?.android.initialLayout]) {
      expect(fs.existsSync(path.join(process.cwd(), file ?? 'missing'))).toBe(true);
    }
  });
});
