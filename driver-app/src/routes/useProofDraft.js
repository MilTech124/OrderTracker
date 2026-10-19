// Szkic dowodu dostawy jednego przystanku: zdjęcia z kolejki (jeszcze niewysłane) + to, co już jest na serwerze,
// oraz zrobienie zdjęcia aparatem. Podpis rysuje ekran, tu tylko zapis do kolejki.
import { useCallback, useEffect, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { preparePhoto } from '../proof/files';
import { deletePhoto } from '../api/proof.js';
import { proofQueue } from './runtime.js';

export const MAX_PHOTOS = 3; // jak server/lib/proof.js

/** @param {{ routeId: string, stopIndex: number, serverProof?: {photos: {id: string}[], signed: boolean} }} args */
export function useProofDraft({ routeId, stopIndex, serverProof }) {
  const [queued, setQueued] = useState([]); // wpisy kolejki tego przystanku
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    const all = await proofQueue.pending(routeId);
    setQueued(all.filter((e) => e.stopIndex === stopIndex));
  }, [routeId, stopIndex]);

  useEffect(() => { refresh(); }, [refresh]);

  const queuedPhotos = queued.filter((e) => e.kind === 'photo');
  const sentPhotos = serverProof?.photos || [];
  const total = queuedPhotos.length + sentPhotos.length;
  const canAdd = total < MAX_PHOTOS;
  const signaturePending = queued.some((e) => e.kind === 'signature');

  /** Otwiera aparat i dodaje zdjęcie do kolejki (wysyła się samo, także bez zasięgu). */
  const takePhoto = useCallback(async () => {
    if (!canAdd || busy) return;
    setError('');
    setBusy(true);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setError('Brak zgody na aparat. Włącz ją w ustawieniach telefonu, żeby robić zdjęcia dostaw.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1, exif: false });
      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      const { fileUri } = await preparePhoto(asset.uri, { width: asset.width, height: asset.height });
      await proofQueue.addPhoto(routeId, stopIndex, { fileUri, takenAt: new Date().toISOString() });
      await refresh();
      proofQueue.flush(routeId).then(refresh).catch(() => {});
    } catch (err) {
      setError(err?.message || 'Nie udało się zrobić zdjęcia. Spróbuj ponownie.');
    } finally {
      setBusy(false);
    }
  }, [canAdd, busy, routeId, stopIndex, refresh]);

  /** Usuwa zdjęcie: niewysłane z kolejki, wysłane z serwera (wymaga sieci). */
  const removeQueued = useCallback(async (entryId) => {
    await proofQueue.cancelPhoto(entryId);
    await refresh();
  }, [refresh]);

  const removeSent = useCallback(async (photoId) => {
    setError('');
    try {
      await deletePhoto(routeId, stopIndex, photoId);
      return true;
    } catch (err) {
      setError(err.status === null ? 'Brak połączenia — usuń zdjęcie, gdy wróci internet.' : err.message);
      return false;
    }
  }, [routeId, stopIndex]);

  /** Zapisuje podpis do kolejki i próbuje wysłać od razu. */
  const saveSignature = useCallback(async (payload) => {
    await proofQueue.setSignature(routeId, stopIndex, payload);
    await refresh();
    proofQueue.flush(routeId).then(refresh).catch(() => {});
  }, [routeId, stopIndex, refresh]);

  return {
    queuedPhotos, sentPhotos, total, canAdd, busy, error, signaturePending,
    signedOnServer: !!serverProof?.signed,
    takePhoto, removeQueued, removeSent, saveSignature, refresh, setError,
  };
}
