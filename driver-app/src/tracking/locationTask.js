// Zadanie w tle z lokalizacją (expo-location + expo-task-manager). Ten moduł MUSI być zaimportowany w punkcie wejścia
// (index.js) na najwyższym poziomie — TaskManager.defineTask musi się wykonać, zanim system obudzi aplikację.
// Usługa pierwszoplanowa (Android) i uprawnienie „Zawsze” (iOS) wynikają z opcji w config.js i z app.config.js.
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { LOCATION_OPTIONS, TASK_NAME } from './config.js';

// Import leniwy: runtime importuje locationTask (stopLocationUpdates), a zadanie potrzebuje runtime (engine).
let engineRef = null;
async function getEngine() {
  if (!engineRef) engineRef = (await import('./runtime.js')).engine;
  return engineRef;
}

TaskManager.defineTask(TASK_NAME, async ({ data, error }) => {
  if (error) {
    console.warn('[tracking] błąd zadania lokalizacji:', error.message);
    return;
  }
  try {
    const engine = await getEngine();
    await engine.handleLocations(data?.locations || []);
  } catch (err) {
    // wyjątek w zadaniu w tle nie może ubić usługi — kolejna lokalizacja spróbuje ponownie
    console.warn('[tracking] obsługa lokalizacji nie powiodła się:', err?.message);
  }
});

export async function startLocationUpdates() {
  const platformOptions = Platform.OS === 'android' ? LOCATION_OPTIONS.android : LOCATION_OPTIONS.ios;
  await Location.startLocationUpdatesAsync(TASK_NAME, {
    accuracy: Location.Accuracy.BestForNavigation,
    activityType: Location.LocationActivityType?.AutomotiveNavigation,
    ...platformOptions,
  });
}

export async function stopLocationUpdates() {
  if (await Location.hasStartedLocationUpdatesAsync(TASK_NAME)) {
    await Location.stopLocationUpdatesAsync(TASK_NAME);
  }
}

export const isLocationTaskRunning = () => Location.hasStartedLocationUpdatesAsync(TASK_NAME);
