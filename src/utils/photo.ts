import { manipulateAsync, SaveFormat, type Action } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { MAX_CANDIDATE_PHOTO_CHARS } from '@/src/data/limits';

const PHOTO_SIZE = 320;

export type PhotoPickResult =
  | { status: 'picked'; dataUri: string }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

export async function pickCandidatePhoto(): Promise<PhotoPickResult> {
  try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return {
        status: 'error',
        message: 'Izin galeri ditolak. Aktifkan izin foto untuk memilih gambar.',
      };
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
    });
    if (picked.canceled || picked.assets.length === 0) return { status: 'cancelled' };

    const asset = picked.assets[0];
    const width = asset.width ?? PHOTO_SIZE;
    const height = asset.height ?? PHOTO_SIZE;
    const square = Math.max(1, Math.min(width, height));
    const actions: Action[] = [];

    if (width > 0 && height > 0) {
      actions.push({
        crop: {
          originX: Math.max(0, Math.round((width - square) / 2)),
          originY: Math.max(0, Math.round((height - square) / 2)),
          width: square,
          height: square,
        },
      });
    }
    actions.push({ resize: { width: PHOTO_SIZE, height: PHOTO_SIZE } });

    const result = await manipulateAsync(asset.uri, actions, {
      compress: 0.6,
      format: SaveFormat.JPEG,
      base64: true,
    });
    if (!result.base64) {
      return { status: 'error', message: 'Foto gagal diproses. Coba gambar lain.' };
    }

    const dataUri = `data:image/jpeg;base64,${result.base64}`;
    if (dataUri.length > MAX_CANDIDATE_PHOTO_CHARS) {
      return {
        status: 'error',
        message: 'Ukuran foto masih terlalu besar. Coba gambar dengan resolusi lebih kecil.',
      };
    }
    return { status: 'picked', dataUri };
  } catch {
    return { status: 'error', message: 'Foto gagal dipilih. Coba lagi.' };
  }
}
