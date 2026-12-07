import { useKeepAwake } from 'expo-keep-awake';
import { Tabs, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NumberTabIcon } from '@/src/components/NumberTabIcon';
import { getActiveAdmin, signOutAdmin } from '@/src/data/adminAuth';
import { colors, fonts } from '@/src/theme';

export default function AdminTabsLayout() {
  useKeepAwake('votera-admin');
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;

    getActiveAdmin()
      .then((session) => {
        if (!active) return;
        if (!session) {
          router.replace('/petugas');
          return;
        }
        setReady(true);
      })
      .catch(() => {
        if (active) router.replace('/petugas');
      });

    const timer = setInterval(() => {
      void getActiveAdmin().then((session) => {
        if (!session) {
          void signOutAdmin();
          router.replace('/petugas?reason=expired');
        }
      });
    }, 30000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [router]);

  if (!ready) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          height: 62 + insets.bottom,
          paddingTop: 7,
          paddingBottom: insets.bottom + 7,
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.semibold,
          fontSize: 11,
        },
        tabBarItemStyle: {
          paddingVertical: 0,
        },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ focused }) => <NumberTabIcon value="01" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="pemilih"
        options={{
          title: 'Pemilih',
          tabBarIcon: ({ focused }) => <NumberTabIcon value="02" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="kandidat"
        options={{
          title: 'Kandidat',
          tabBarIcon: ({ focused }) => <NumberTabIcon value="03" focused={focused} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
});
