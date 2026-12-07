import { useKeepAwake } from 'expo-keep-awake';
import { Stack } from 'expo-router';

import { useBlockBack } from '@/src/hooks/useBlockBack';
import { colors } from '@/src/theme';

export default function UserLayout() {
  useKeepAwake('votera-kiosk');
  useBlockBack();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
