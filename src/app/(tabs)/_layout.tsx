// The tab bar: Today, Progress, the "+" that opens the quick-log menu, Ideas
// and You. The "+" is a raised, glowing orb; it opens a menu, not a screen.

import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { IconName } from '@/components/Icon.tsx';
import { copy } from '@/copy/en-US.ts';
import { playHaptic } from '@/lib/haptics.ts';
import { QuickAddSheet } from '@/navigation/QuickAddSheet.tsx';
import { quickAddStore, useQuickAddOpen } from '@/navigation/quickAdd.ts';
import { color, fontFamily, fontSize, gradient, opacity, radius, size, spacing } from '@/theme/tokens.ts';

function icon(outline: IconName, filled: IconName) {
  return function TabIcon({ focused }: { focused: boolean }) {
    return <Ionicons name={focused ? filled : outline} size={size.iconMd} color={focused ? color.accent : color.textMuted} />;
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
        <LinearGradient colors={gradient.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.addOrb}>
          <Ionicons name="add" size={size.iconLg} color={color.onPrimary} />
        </LinearGradient>
      </Pressable>
    </View>
  );
}

export default function TabsLayout() {
  const quickOpen = useQuickAddOpen();
  return (
    <View style={styles.root}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: color.accent,
          tabBarInactiveTintColor: color.textMuted,
          tabBarStyle: styles.bar,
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

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.background },
  bar: {
    backgroundColor: color.surface,
    borderTopColor: color.border,
    borderTopWidth: size.borderWidth,
    minHeight: size.tabBar,
    paddingTop: spacing.xs,
  },
  label: { fontFamily: fontFamily.semibold, fontSize: fontSize.caption },
  addSlot: { flex: 1, alignItems: 'center' },
  addPress: { marginTop: -spacing.lg, borderRadius: radius.pill },
  addOrb: {
    width: size.addOrb,
    height: size.addOrb,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: size.borderWidth * 2,
    borderColor: color.background,
    shadowColor: color.primary,
    shadowOpacity: opacity.muted,
    shadowRadius: size.glowBlur / 2,
    shadowOffset: { width: 0, height: 0 },
  },
});
