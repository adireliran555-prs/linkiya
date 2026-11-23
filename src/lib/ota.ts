import * as Updates from 'expo-updates';
import { AppState } from 'react-native';

// Over-the-air updates from our own server (supabase/functions/updates). On launch a new update
// is applied immediately if it arrives fast (brief reload around the splash); a slow download, or
// one fetched when returning from the background, applies on the next launch — never mid-typing.
export function startOtaUpdates() {
  if (__DEV__ || !Updates.isEnabled) return () => {};

  const started = Date.now();
  const check = async (applyNow: boolean) => {
    try {
      const r = await Updates.checkForUpdateAsync();
      if (!r.isAvailable) return;
      await Updates.fetchUpdateAsync();
      if (applyNow && Date.now() - started < 6000) await Updates.reloadAsync();
    } catch {
      // Offline or server hiccup — keep running the current version.
    }
  };

  check(true);
  const sub = AppState.addEventListener('change', (s) => s === 'active' && check(false));
  return () => sub.remove();
}
