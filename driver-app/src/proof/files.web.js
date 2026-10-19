// Podgląd w przeglądarce: zdjęcie zostaje adresem blob/data, wysyłka przez fetch. Tylko do oglądania układu.
import { API_BASE_URL } from '../api/client.js';
import { getToken } from '../auth/tokenStore';

export async function preparePhoto(uri) {
  return { fileUri: uri };
}

export async function removeFile() {}

export async function uploadPhotoFile({ routeId, stopIndex, uploadId, takenAt, fileUri }) {
  const token = await getToken();
  let response;
  try {
    const blob = await (await fetch(fileUri)).blob();
    response = await fetch(`${API_BASE_URL}/driver/routes/${routeId}/stop/${stopIndex}/photos`, {
      method: 'POST',
      headers: {
        'Content-Type': 'image/jpeg',
        'X-Upload-Id': uploadId,
        'X-Taken-At': takenAt || '',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: blob,
    });
  } catch (err) {
    throw Object.assign(new Error(err?.message || 'Brak połączenia z serwerem'), { status: null, code: null });
  }
  if (response.ok) return true;
  const data = await response.json().catch(() => ({}));
  throw Object.assign(new Error(data.error || `HTTP ${response.status}`), { status: response.status, code: data.code || null });
}
