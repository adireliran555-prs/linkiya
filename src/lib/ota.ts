import * as Updates from 'expo-updates';
import { AppState } from 'react-native';

// Over-the-air updates from our own server (supabase/functions/updates). On launch a new update
// is applied immediately (brief reload while the splash is still up); when returning from the
// background it is only downloaded, and applies on the next launch.
export function startOtaUpdates() {
  if (__DEV__ || !Updates.isEnabled) return () => {};

  const check = async (applyNow: boolean) => {
    try {
      const r = await Updates.checkForUpdateAsync();
      if (!r.isAvailable) return;
      await Updates.fetchUpdateAsync();
      if (applyNow) await Updates.reloadAsync();
    } catch {
      // Offline or server hiccup — keep running the current version.
    }
  };

  check(true);
  const sub = AppState.addEventListener('change', (s) => s === 'active' && check(false));
  return () => sub.remove();
}
