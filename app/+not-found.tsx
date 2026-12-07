import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppHeader } from '@/src/components/AppHeader';
import { EmptyState } from '@/src/components/EmptyState';
import { Screen, ScreenScroll } from '@/src/components/Screen';

export default function NotFoundScreen() {
  const router = useRouter();

  return (
    <Screen>
      <ScreenScroll>
        <AppHeader
          eyebrow="404"
          title="Halaman tidak ditemukan"
          subtitle="Alamat yang dibuka tidak ada di aplikasi ini."
        />
        <View style={styles.body}>
          <EmptyState
            title="Kembali ke awal"
            description="Alamat yang dibuka tidak ada. Kembali ke layar tap kartu."
            actionLabel="Buka bilik suara"
            onAction={() => router.replace('/scan')}
          />
        </View>
      </ScreenScroll>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingTop: 32,
  },
});
