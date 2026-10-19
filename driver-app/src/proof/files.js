// Pliki zdjęć dowodu dostawy (natywnie): kompresja, kopia do katalogu aplikacji (przeżywa restart), wysyłka i usuwanie.
// Zdjęcie z aparatu ma kilka MB, a funkcje Vercela przyjmują ok. 4,5 MB — skalujemy do 1600 px i JPEG 0,7 (~0,3–1 MB).
import * as FileSystem from 'expo-file-system/legacy';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { API_BASE_URL } from '../api/client.js';
import { getToken } from '../auth/tokenStore';

const DIR = `${FileSystem.documentDirectory}proof/`;
const MAX_SIDE = 1600;

async function ensureDir() {
  const info = await FileSystem.getInfoAsync(DIR);
  if (!info.exists) await FileSystem.makeDirectoryAsync(DIR, { intermediates: true });
}

/** Skaluje i kompresuje zdjęcie z aparatu, kopiuje do katalogu aplikacji. Zwraca { fileUri }. */
export async function preparePhoto(uri, { width, height } = {}) {
  const landscape = !width || !height || width >= height;
  const context = ImageManipulator.manipulate(uri).resize(landscape ? { width: MAX_SIDE } : { height: MAX_SIDE });
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ compress: 0.7, format: SaveFormat.JPEG });
  await ensureDir();
  const target = `${DIR}${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  await FileSystem.copyAsync({ from: saved.uri, to: target });
  return { fileUri: target };
}

export async function removeFile(uri) {
  await FileSystem.deleteAsync(uri, { idempotent: true });
}

/** Surowy JPEG do POST …/photos; rzuca Error z `status` (null = brak odpowiedzi) i `code` jak reszta API. */
export async function uploadPhotoFile({ routeId, stopIndex, uploadId, takenAt, fileUri }) {
  const token = await getToken();
  let result;
  try {
    result = await FileSystem.uploadAsync(`${API_BASE_URL}/driver/routes/${routeId}/stop/${stopIndex}/photos`, fileUri, {
      httpMethod: 'POST',
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
      headers: {
        'Content-Type': 'image/jpeg',
        'X-Upload-Id': uploadId,
        'X-Taken-At': takenAt || '',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch (err) {
    throw Object.assign(new Error(err?.message || 'Brak połączenia z serwerem'), { status: null, code: null });
  }
  if (result.status >= 200 && result.status < 300) return true;
  let data = {};
  try {
    data = JSON.parse(result.body);
  } catch {
    // odpowiedź nie jest JSON-em (np. 413 z infrastruktury)
  }
  throw Object.assign(new Error(data.error || `HTTP ${result.status}`), { status: result.status, code: data.code || null });
}
