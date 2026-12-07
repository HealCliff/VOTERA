import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BootScreen } from '@/src/components/BootScreen';
import { KioskErrorView } from '@/src/components/KioskErrorView';
import { finishBoot, isBooted, subscribeBoot } from '@/src/boot/bootState';
import { colors } from '@/src/theme';

if (Platform.OS !== 'web') {
  void SplashScreen.preventAutoHideAsync().catch(() => {});
}

// Jaring pengaman kalau rute awal tidak pernah memanggil finishBoot (deep link).
const FALLBACK_BOOT_MS = 1500;
// Lama minimum loading screen terlihat, walau font dan navigasi sudah selesai.
const MIN_BOOT_MS = 1800;
const FADE_OUT_MS = 250;

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <KioskErrorView message={error.message} onRetry={retry} />;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  const [booted, setBooted] = useState(isBooted);
  const [minBootElapsed, setMinBootElapsed] = useState(false);
  const [overlayVisible, setOverlayVisible] = useState(true);
  const opacity = useRef(new Animated.Value(1)).current;
  const fontsReady = fontsLoaded || Boolean(fontError);

  useEffect(() => subscribeBoot(() => setBooted(true)), []);

  useEffect(() => {
    const timer = setTimeout(() => setMinBootElapsed(true), MIN_BOOT_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!fontsReady || booted) return;
    const timer = setTimeout(finishBoot, FALLBACK_BOOT_MS);
    return () => clearTimeout(timer);
  }, [fontsReady, booted]);

  // Splash native dilepas begitu font siap; BootScreen yang mengambil alih,
  // jadi tidak ada dua logo berbeda yang muncul bergantian.
  useEffect(() => {
    if (fontsReady) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsReady]);

  const ready = fontsReady && booted && minBootElapsed;

  useEffect(() => {
    if (!ready) return;
    Animated.timing(opacity, {
      toValue: 0,
      duration: FADE_OUT_MS,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) setOverlayVisible(false);
    });
  }, [ready, opacity]);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="(user)" />
        <Stack.Screen name="(admin)" />
        <Stack.Screen name="petugas" />
        <Stack.Screen name="login" />
        <Stack.Screen name="+not-found" />
      </Stack>
      {overlayVisible ? (
        <Animated.View style={[styles.bootOverlay, { opacity }]}>
          <BootScreen />
        </Animated.View>
      ) : null}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  bootOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 10,
  },
});
