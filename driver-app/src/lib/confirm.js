// Potwierdzenie akcji: natywne okno systemowe. (Na web — confirm.web.js, bo Alert.alert tam nic nie robi.)
import { Alert } from 'react-native';

/** @param {{title: string, message: string, confirmLabel: string, destructive?: boolean}} o  @returns {Promise<boolean>} */
export function confirmAction({ title, message, confirmLabel, destructive = false }) {
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'Anuluj', style: 'cancel', onPress: () => resolve(false) },
        { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
