import * as ImagePicker from 'expo-image-picker';
import * as SecureStore from 'expo-secure-store';

const KEY_OCR_API_KEY = 'ocr_space_api_key';

const SECURE_OPTS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export async function getOcrApiKey(): Promise<string> {
  const val = await SecureStore.getItemAsync(KEY_OCR_API_KEY, SECURE_OPTS);
  return val ?? '';
}

export async function saveOcrApiKey(key: string): Promise<void> {
  const cleaned = key.trim();
  if (!cleaned) {
    await SecureStore.deleteItemAsync(KEY_OCR_API_KEY, SECURE_OPTS);
    return;
  }
  await SecureStore.setItemAsync(KEY_OCR_API_KEY, cleaned, SECURE_OPTS);
}

export interface PickedImage {
  uri: string;
  base64: string;
  mimeType: string;
}

/**
 * Memilih screenshot pembayaran / struk dari Galeri atau Kamera HP.
 * Kompatibel penuh dengan Expo Go maupun APK EAS Build.
 */
export async function pickReceiptImage(
  source: 'library' | 'camera'
): Promise<PickedImage | null> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      throw new Error('Izin kamera diperlukan untuk memfoto struk.');
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.75,
      base64: true,
    });
    if (result.canceled || !result.assets?.[0]?.base64) return null;
    const asset = result.assets[0];
    return {
      uri: asset.uri,
      base64: asset.base64 as string,
      mimeType: asset.mimeType ?? 'image/jpeg',
    };
  }

  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    throw new Error('Izin galeri diperlukan untuk memilih screenshot.');
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.75,
    base64: true,
  });
  if (result.canceled || !result.assets?.[0]?.base64) return null;
  const asset = result.assets[0];
  return {
    uri: asset.uri,
    base64: asset.base64 as string,
    mimeType: asset.mimeType ?? 'image/jpeg',
  };
}

/**
 * Ekstraksi teks dari gambar menggunakan OCR.space Free API.
 * Catatan keamanan: API key tidak pernah di-hardcode di source code;
 * disimpan pengguna di expo-secure-store (opsional: key gratis `helloworld`
 * bawaan OCR.space memiliki batas rate harian publik dan tidak direkomendasikan
 * untuk data sensitif).
 */
export async function runCloudOcrOnImage(image: PickedImage): Promise<string> {
  const apiKey = await getOcrApiKey();
  if (!apiKey) {
    throw new Error(
      'OCR API key belum diatur. Isi API key gratis OCR.space di tab Riwayat → Settings, atau gunakan tombol "Tempel Teks" untuk mode 100% offline.'
    );
  }

  const formData = new FormData();
  formData.append('base64Image', `data:${image.mimeType};base64,${image.base64}`);
  formData.append('language', 'eng');
  formData.append('isOverlayRequired', 'false');
  formData.append('detectOrientation', 'true');
  formData.append('scale', 'true');
  formData.append('OCREngine', '2');

  const response = await fetch('https://api.ocr.space/parse/image', {
    method: 'POST',
    headers: {
      apikey: apiKey,
    },
    body: formData,
  });

  if (!response.ok) {
    throw new Error(`Layanan OCR gagal (${response.status}).`);
  }

  const json = (await response.json()) as {
    IsErroredOnProcessing?: boolean;
    ErrorMessage?: string | string[];
    ParsedResults?: Array<{ ParsedText?: string }>;
  };

  if (json.IsErroredOnProcessing) {
    const msg = Array.isArray(json.ErrorMessage)
      ? json.ErrorMessage.join('; ')
      : json.ErrorMessage;
    throw new Error(msg || 'Gagal membaca teks dari gambar.');
  }

  const extracted = (json.ParsedResults ?? [])
    .map((r) => r.ParsedText ?? '')
    .join('\n')
    .trim();

  if (!extracted) {
    throw new Error('Tidak ada teks pembayaran yang terbaca pada gambar tersebut.');
  }

  return extracted;
}
