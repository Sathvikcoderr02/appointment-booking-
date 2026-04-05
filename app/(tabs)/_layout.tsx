import { BottomTabBar } from '@react-navigation/bottom-tabs';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Tabs } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/constants/theme';

/** Lifts the tab bar slightly above the screen bottom */
const TAB_BAR_LIFT = 12;

type TabName = 'index' | 'appointments' | 'profile';

const labels: Record<TabName, string> = {
  index: 'Discover',
  appointments: 'Agenda',
  profile: 'You',
};

function EmptyIcon() {
  return <View style={styles.iconPlaceholder} />;
}

function TabLabel({ name, focused }: { name: TabName; focused: boolean }) {
  return (
    <Text style={[styles.tabText, focused && styles.tabTextActive]} numberOfLines={1}>
      {labels[name]}
    </Text>
  );
}

function AuroraTabBar(props: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.dockRoot} pointerEvents="box-none">
      <View style={[styles.liftFill, { height: TAB_BAR_LIFT }]} pointerEvents="none" />
      <View style={[styles.dockOuter, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        <BottomTabBar {...props} insets={{ top: 0, right: 0, bottom: 0, left: 0 }} />
      </View>
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      safeAreaInsets={{ top: 0, bottom: 0, left: 0, right: 0 }}
      tabBar={(props: BottomTabBarProps) => <AuroraTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: true,
        tabBarStyle: {
          position: 'relative',
          backgroundColor: colors.bg,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.border,
          height: 44,
          paddingTop: 6,
          paddingBottom: 4,
          marginHorizontal: 0,
          elevation: 0,
        },
        tabBarItemStyle: {
          paddingVertical: 0,
          justifyContent: 'center',
        },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textDim,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Discover',
          tabBarIcon: () => <EmptyIcon />,
          tabBarLabel: ({ focused }) => <TabLabel name="index" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="appointments"
        options={{
          title: 'Agenda',
          tabBarIcon: () => <EmptyIcon />,
          tabBarLabel: ({ focused }) => <TabLabel name="appointments" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'You',
          tabBarIcon: () => <EmptyIcon />,
          tabBarLabel: ({ focused }) => <TabLabel name="profile" focused={focused} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  dockRoot: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: TAB_BAR_LIFT,
  },
  /** Opaque strip in the gap between tab bar and screen bottom */
  liftFill: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -TAB_BAR_LIFT,
    backgroundColor: colors.bg,
  },
  dockOuter: {
    backgroundColor: colors.bg,
  },
  iconPlaceholder: { width: 0, height: 0 },
  tabText: {
    fontSize: 11,
    fontFamily: 'DMSans_500Medium',
    color: colors.textDim,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  tabTextActive: {
    color: colors.accent,
    fontFamily: 'DMSans_700Bold',
  },
});
