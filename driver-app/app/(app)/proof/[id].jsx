// Dowód dostawy przy przystanku: zdjęcia (do 3) i podpis klienta, albo nic — wtedy kierowca po prostu jedzie dalej.
// Zdjęcia i podpis trafiają do kolejki w telefonie i wysyłają się same (także bez zasięgu).
import { useState } from 'react';
import { Alert, Image, Linking, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Camera, Check, CircleCheck, Eraser, Trash2 } from 'lucide-react-native';
import { useRouteDetail } from '../../../src/routes/useRouteDetail.js';
import { MAX_PHOTOS, useProofDraft } from '../../../src/routes/useProofDraft.js';
import { formatAddress, hasAddress } from '../../../src/lib/address.js';
import { hasCoords } from '../../../src/lib/geo.js';
import { followingTarget, stopNavUrl } from '../../../src/lib/navigation.js';
import { useNavApp } from '../../../src/lib/useNavApp.js';
import { hasSignature, toSignaturePayload } from '../../../src/lib/signature.js';
import AppText from '../../../src/ui/AppText.jsx';
import Button from '../../../src/ui/Button.jsx';
import Header from '../../../src/ui/Header.jsx';
import SignaturePad from '../../../src/ui/SignaturePad.jsx';
import { ActionDock, BoardPanel } from '../../../src/ui/board.jsx';
import { ErrorBox } from '../../../src/ui/parts.jsx';
import { radius } from '../../../src/ui/theme.js';
import { useTheme } from '../../../src/ui/ThemeContext.jsx';

const TILE = 96;

export default function ProofScreen() {
  const { id, stop } = useLocalSearchParams();
  const stopIndex = Number(stop);
  const router = useRouter();
  const { colors } = useTheme();
  const { navApp } = useNavApp();
  const d = useRouteDetail(id);
  const stopData = d.stops[stopIndex];
  const draft = useProofDraft({ routeId: id, stopIndex, serverProof: stopData?.proof });

  const [strokes, setStrokes] = useState([]);
  const [padSize, setPadSize] = useState({ width: 0, height: 220 });
  const [signer, setSigner] = useState('');
  const [drawing, setDrawing] = useState(false);
  const [saving, setSaving] = useState(false);

  const isDone = !!d.done[stopIndex];
  const base = d.route?.returnToBase && d.route.startPoint && (hasCoords(d.route.startPoint) || hasAddress(d.route.startPoint))
    ? d.route.startPoint
    : null;
  const stopsView = d.stops.map((s, i) => ({ ...s, completedAt: d.done[i] ? s.completedAt || 'pending' : null }));
  const following = followingTarget(stopsView, stopIndex, base, navApp);
  const followingUrl = following ? stopNavUrl(following.target, navApp) : null;

  const signed = draft.signedOnServer || draft.signaturePending;
  const hasNewSignature = hasSignature(strokes);

  async function persistSignature() {
    if (hasNewSignature) {
      await draft.saveSignature(toSignaturePayload(strokes, padSize, signer));
      setStrokes([]);
    }
  }

  async function finishStop({ deliver }) {
    setSaving(true);
    try {
      await persistSignature();
      if (deliver && !isDone) {
        // najpierw nawigacja, potem odhaczenie — jak na ekranie trasy (WYTYCZNE rozdz. 3 i 6)
        if (followingUrl) {
          Linking.openURL(followingUrl).catch(() => Alert.alert('Nawigacja', 'Nie udało się otworzyć aplikacji nawigacyjnej.'));
        }
        await d.toggleStop(stopIndex);
      }
      router.back();
    } finally {
      setSaving(false);
    }
  }

  async function removeSent(photoId) {
    if (await draft.removeSent(photoId)) d.reload({ silent: true });
  }

  if (d.loading && !d.route) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.paper }}>
        <Header title="Dowód dostawy" left={<Back onPress={() => router.back()} />} />
      </View>
    );
  }
  if (!stopData) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.paper }}>
        <Header title="Dowód dostawy" left={<Back onPress={() => router.back()} />} />
        <View style={{ padding: 16, gap: 12 }}>
          <ErrorBox message="Nie znaleziono przystanku." />
          <Button label="Wróć" variant="secondary" size="main" onPress={() => router.back()} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <Header title="Dowód dostawy" subtitle={`Przystanek ${stopIndex + 1}`} left={<Back onPress={() => router.back()} />} />

      <ScrollView scrollEnabled={!drawing} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 28, gap: 22 }}>
        <BoardPanel>
          <View style={{ padding: 16, gap: 4 }}>
            <AppText variant="display" tone="white" style={{ fontSize: 26, lineHeight: 29 }}>{stopData.title || stopData.city}</AppText>
            <AppText variant="body" tone="onRail">{formatAddress(stopData) || '(brak adresu)'}</AppText>
          </View>
        </BoardPanel>

        <ErrorBox message={draft.error || d.actionError} />

        {/* Zdjęcia */}
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <AppText variant="colHead" tone="muted">Zdjęcia · {draft.total}/{MAX_PHOTOS}</AppText>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {draft.queuedPhotos.map((e) => (
              <View key={e.id} style={{ width: TILE, height: TILE, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 2, borderColor: colors.ink }}>
                <Image source={{ uri: e.payload.fileUri }} style={{ width: '100%', height: '100%' }} accessibilityLabel="Zdjęcie czeka na wysłanie" />
                <TileButton label="Usuń zdjęcie" onPress={() => draft.removeQueued(e.id)} />
                <View style={{ position: 'absolute', left: 4, bottom: 4, backgroundColor: 'rgba(18,18,18,0.8)', borderRadius: 3, paddingHorizontal: 6, paddingVertical: 2 }}>
                  <AppText variant="label" tone="white" style={{ fontSize: 11 }}>czeka</AppText>
                </View>
              </View>
            ))}
            {draft.sentPhotos.map((p) => (
              <View key={p.id} style={{ width: TILE, height: TILE, borderRadius: radius.lg, borderWidth: 2, borderColor: colors.successText, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                <CircleCheck size={28} color={colors.successText} />
                <AppText variant="label" tone="success">wysłane</AppText>
                <TileButton label="Usuń wysłane zdjęcie" onPress={() => removeSent(p.id)} />
              </View>
            ))}
            {draft.canAdd ? (
              <Pressable
                onPress={draft.takePhoto}
                accessibilityRole="button"
                accessibilityLabel="Zrób zdjęcie"
                style={{
                  width: TILE, height: TILE, borderRadius: radius.lg, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.ink,
                  alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.surface, opacity: draft.busy ? 0.5 : 1,
                }}
              >
                <Camera size={30} color={colors.ink} />
                <AppText variant="label">Zrób zdjęcie</AppText>
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* Podpis */}
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <AppText variant="colHead" tone="muted">Podpis klienta</AppText>
            {signed && !hasNewSignature ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <CircleCheck size={16} color={colors.successText} />
                <AppText variant="label" tone="success">{draft.signaturePending ? 'czeka na wysłanie' : 'zapisany'}</AppText>
              </View>
            ) : null}
          </View>
          <SignaturePad strokes={strokes} onChange={setStrokes} onDrawingChange={setDrawing} onSize={setPadSize} />
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <TextInput
              value={signer}
              onChangeText={setSigner}
              placeholder="Imię i nazwisko (opcjonalnie)"
              placeholderTextColor={colors.textFaint}
              accessibilityLabel="Imię i nazwisko podpisującego"
              maxLength={80}
              style={{
                flex: 1, minHeight: 52, fontSize: 17, fontFamily: 'Archivo_400Regular', color: colors.ink, backgroundColor: colors.surface,
                borderRadius: radius.lg, borderWidth: 1, borderColor: colors.lineStrong, paddingHorizontal: 14,
              }}
            />
            <Button label="Wyczyść podpis" icon={Eraser} iconOnly variant="secondary" size="main" disabled={!strokes.length} onPress={() => setStrokes([])} />
          </View>
          {signed && !hasNewSignature ? (
            <AppText variant="small" tone="muted">Narysowanie nowego podpisu zastąpi poprzedni.</AppText>
          ) : null}
        </View>
      </ScrollView>

      <ActionDock>
        <Button
          label={isDone ? 'Zapisz dowód' : followingUrl ? 'Dostarczone i dalej' : 'Dostarczone'}
          icon={Check}
          size="hero"
          loading={saving}
          onPress={() => finishStop({ deliver: true })}
        />
        {!isDone ? <Button label="Zapisz i wróć (jeszcze nie dostarczone)" variant="secondary" size="main" onPress={() => finishStop({ deliver: false })} /> : null}
      </ActionDock>
    </View>
  );
}

function Back({ onPress }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Wróć" style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginLeft: -4 }}>
      <ArrowLeft size={24} color="#FFFFFF" />
    </Pressable>
  );
}

// Mały przycisk kosza w rogu kafelka zdjęcia (cel dotykowy 44 px wystaje poza kafelek).
function TileButton({ label, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={{
        position: 'absolute', top: 0, right: 0, width: 44, height: 44, alignItems: 'flex-end', justifyContent: 'flex-start', padding: 4,
      }}
    >
      <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(18,18,18,0.85)', alignItems: 'center', justifyContent: 'center' }}>
        <Trash2 size={15} color="#FFFFFF" />
      </View>
    </Pressable>
  );
}
