import { router, Tabs } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptic, Icon, Press, Txt } from '@/components/ui';
import { t } from '@/lib/strings';
import { space, useTheme } from '@/lib/theme';

const TABS = [
  { name: 'index', label: t('tab.home'), icon: 'house', active: 'house.fill' },
  { name: 'search', label: t('tab.search'), icon: 'magnifyingglass', active: 'magnifyingglass' },
  { name: '+', label: t('tab.add'), icon: 'plus', active: 'plus' },
  { name: 'coupons', label: t('tab.coupons'), icon: 'tag', active: 'tag.fill' },
];

type BarProps = { state: { index: number; routes: { name: string; key: string }[] }; navigation: { navigate: (n: string) => void; emit: (e: object) => { defaultPrevented: boolean } } };

function TabBar({ state, navigation }: BarProps) {
  const { c, shadow } = useTheme();
  const insets = useSafeAreaInsets();
  const current = state.routes[state.index]?.name;
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: c.surface,
        borderTopWidth: 1,
        borderTopColor: c.border,
        paddingBottom: insets.bottom,
        height: 56 + insets.bottom,
      }}>
      {TABS.map((tab) => {
        if (tab.name === '+') {
          return (
            <View key="+" style={{ flex: 1, alignItems: 'center' }}>
              <Press
                onPress={() => {
                  haptic.light();
                  router.push('/add');
                }}
                accessibilityLabel={tab.label}
                accessibilityRole="button"
                style={[{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center', marginTop: -16 }, shadow('raised')]}>
                <Icon name="plus" size={24} color={c.onPrimary} weight="semibold" />
              </Press>
            </View>
          );
        }
        const focused = current === tab.name;
        const color = focused ? c.primary : c.textTertiary;
        return (
          <Pressable
            key={tab.name}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            onPress={() => {
              haptic.select();
              const route = state.routes.find((r) => r.name === tab.name);
              const e = navigation.emit({ type: 'tabPress', target: route?.key, canPreventDefault: true });
              if (!focused && !e.defaultPrevented) navigation.navigate(tab.name);
            }}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, paddingTop: space.xs }}>
            <Icon name={focused ? tab.active : tab.icon} size={24} color={color} />
            <Txt v="caption" color={color}>
              {tab.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(p) => <TabBar {...(p as unknown as BarProps)} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="search" />
      <Tabs.Screen name="coupons" />
    </Tabs>
  );
}
