// Wywołania API dowodu dostawy (zdjęcia i podpis). Błędy w tym samym kształcie co reszta API: Error z `status` i `code`.
import { apiError, driverApi } from './client.js';
import { uploadPhotoFile } from '../proof/files';

/** Wpis kolejki → POST …/photos (surowy JPEG). */
export const uploadPhoto = (entry) => uploadPhotoFile({
  routeId: entry.routeId,
  stopIndex: entry.stopIndex,
  uploadId: entry.uploadId,
  takenAt: entry.payload.takenAt,
  fileUri: entry.payload.fileUri,
});

/** Wpis kolejki → PUT …/signature. */
export async function saveSignature(entry) {
  try {
    const { data } = await driverApi.put(`/driver/routes/${entry.routeId}/stop/${entry.stopIndex}/signature`, entry.payload);
    return data;
  } catch (err) {
    throw apiError(err, 'Nie udało się zapisać podpisu');
  }
}

/** Usuwa zdjęcie już wysłane na serwer (zrobione przez pomyłkę). */
export async function deletePhoto(routeId, stopIndex, photoId) {
  try {
    const { data } = await driverApi.delete(`/driver/routes/${routeId}/stop/${stopIndex}/photos/${photoId}`);
    return data;
  } catch (err) {
    throw apiError(err, 'Nie udało się usunąć zdjęcia');
  }
}
