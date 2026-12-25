// The tab bar: Today, Progress, the "+" that opens the quick-log menu, Health
// and You. The "+" is a solid gold circle sitting in the bar; it opens a menu,
// not a screen.

import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { IconName } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { useMomentShowing } from '@/moments/fullScreen.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { Plate, PlateRim } from '@/components/Material.tsx';
import { QuickAddSheet } from '@/navigation/QuickAddSheet.tsx';
import { quickAddStore, useQuickAddOpen } from '@/navigation/quickAdd.ts';
import { useFollowProfile } from '@/profile/followProfile.ts';
import { sheet } from '@/theme/sheet.ts';
import { color, fontFamily, fontSize, opacity, radius, readable, size, spacing } from '@/theme/tokens.ts';

function icon(outline: IconName, filled: IconName) {
  return function TabIcon({ focused }: { focused: boolean }) {
    return <Ionicons name={focused ? filled : outline} size={size.iconMd} color={focused ? readable(color.accent) : color.textQuiet} />;
  };
}

function AddButton() {
  return (
    <View style={styles.addSlot}>
      <Pressable
        testID="tab-add"
        accessibilityRole="button"
        accessibilityLabel={copy.quickAdd.open}
        onPress={() => {
          playHaptic('select');
          quickAddStore.set(true);
        }}
        style={({ pressed }) => [styles.addPress, { opacity: pressed ? opacity.pressed : opacity.full }]}
      >
        <View style={styles.addOrb}>
          <Plate cut={1} />
          <PlateRim />
          <Ionicons name="add" size={size.addIcon} color={color.onPrimary} />
        </View>
      </Pressable>
    </View>
  );
}

export default function TabsLayout() {
  useFollowProfile();
  const quickOpen = useQuickAddOpen();
  const moment = useMomentShowing();
  // The bar's own default height leaves too little room above the home bar, and
  // the labels get cut off. So it's told: room for icon and label, then the inset.
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: readable(color.accent),
          tabBarInactiveTintColor: color.textQuiet,
          tabBarStyle: moment ? styles.hidden : [styles.bar, { height: size.tabBar + bottom }],
          tabBarLabelStyle: styles.label,
          sceneStyle: styles.root,
        }}
      >
        <Tabs.Screen name="home" options={{ title: copy.tabs.today, tabBarIcon: icon('sunny-outline', 'sunny'), tabBarButtonTestID: 'tab-today' }} />
        <Tabs.Screen name="progress" options={{ title: copy.tabs.progress, tabBarIcon: icon('stats-chart-outline', 'stats-chart'), tabBarButtonTestID: 'tab-progress' }} />
        <Tabs.Screen name="add" options={{ title: copy.tabs.add, tabBarButton: () => <AddButton /> }} />
        <Tabs.Screen name="health" options={{ title: copy.tabs.health, tabBarIcon: icon('pulse-outline', 'pulse'), tabBarButtonTestID: 'tab-health' }} />
        <Tabs.Screen name="settings" options={{ title: copy.tabs.you, tabBarIcon: icon('person-circle-outline', 'person-circle'), tabBarButtonTestID: 'tab-you' }} />
      </Tabs>
      {quickOpen ? <QuickAddSheet /> : null}
    </View>
  );
}

const styles = sheet(() => ({
  root: { flex: 1, backgroundColor: color.background },
  bar: {
    backgroundColor: color.surface,
    borderTopColor: color.border,
    borderTopWidth: size.hairline,
    paddingTop: spacing.xs,
  },
  hidden: { display: 'none' },
  // The words may use their tab's own padding: "Progreso" is whole on the smallest phone.
  label: { fontFamily: fontFamily.medium, fontSize: fontSize.caption, maxWidth: '120%' },
  addSlot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  addPress: { borderRadius: radius.pill },
  addOrb: {
    width: size.addOrb,
    height: size.addOrb,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.primary,
    overflow: 'hidden',
  },
}));
