import { Image, StyleSheet, View } from 'react-native';

const logo = require('@/assets/votera-logo.png');

export function Brand({ size = 'sm' }: { size?: 'sm' | 'md' }) {
  const md = size === 'md';
  return (
    <View style={styles.row}>
      <Image
        source={logo}
        accessibilityLabel="Logo VOTERA"
        resizeMode="contain"
        style={{ width: md ? 64 : 52, height: md ? 40 : 33 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
