import { Alert, Platform } from 'react-native';

/**
 * Asks the person to confirm before something that can't be undone.
 * Uses the native alert on phones and the browser's dialog on the web,
 * where Alert has no buttons.
 */
export function confirm(
  title: string,
  message: string,
  confirmLabel = 'Delete',
): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmLabel, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}
