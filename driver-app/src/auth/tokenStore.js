// Token kierowcy w expo-secure-store. AFTER_FIRST_UNLOCK jest obowiązkowe: domyślne WHEN_UNLOCKED nie pozwoli
// zadaniu w tle odczytać tokenu na zablokowanym iPhonie, więc wysyłka pozycji by milczała.
import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'driverToken';
const OPTIONS = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };

export async function getToken() {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY, OPTIONS);
  } catch {
    return null;
  }
}

export async function setToken(token) {
  await SecureStore.setItemAsync(TOKEN_KEY, token, OPTIONS);
}

export async function clearToken() {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY, OPTIONS);
  } catch {
    // brak wpisu — nic do usunięcia
  }
}
