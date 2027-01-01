import { Tabs } from 'expo-router/js-tabs';

import { colors } from '@/ui/theme';

/** Each screen draws the bottom bar itself, as do the screens opened over the tabs: see `ListBar`. */
export default function TabsLayout() {
  return (
    <Tabs
      backBehavior="firstRoute"
      tabBar={() => null}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.smokeBottom } }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="catalog" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}
