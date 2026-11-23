import { Rubik_400Regular, Rubik_500Medium, Rubik_600SemiBold, Rubik_700Bold, useFonts } from '@expo-google-fonts/rubik';
import { ShareIntentProvider, useShareIntentContext } from 'expo-share-intent';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastProvider } from '@/components/toast';
import { extractUrls } from '@/lib/links';
import { startOtaUpdates } from '@/lib/ota';
import { takePendingHref } from '@/lib/pending';
import { StoreProvider, useStore } from '@/lib/store';
import { fonts, useTheme } from '@/lib/theme';

SplashScreen.preventAutoHideAsync();

// iOS: the (patched) share extension opens linkiya://save?url=… directly, because free
// Apple IDs can't use the App Group the module relies on. Android uses the module's intents.
const shareIntentDisabled = Platform.OS !== 'android';

/** Routes content shared from other apps (Instagram, WhatsApp export…) to the right screen. */
function ShareIntentRouter() {
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();
  const { session, ready } = useStore();

  useEffect(() => {
    if (!hasShareIntent || !ready || !session) return;
    const file = shareIntent.files?.find((f) => /\.(zip|txt)$/i.test(f.fileName ?? f.path) || /zip|text\/plain/.test(f.mimeType ?? ''));
    if (file) {
      router.push({ pathname: '/import', params: { file: file.path, name: file.fileName ?? '' } });
    } else {
      const text = shareIntent.text ?? '';
      const url = shareIntent.webUrl ?? extractUrls(text)[0] ?? '';
      router.push({ pathname: '/save', params: { url, text, title: (shareIntent.meta?.title as string) ?? '', fromShare: '1' } });
    }
    resetShareIntent();
  }, [hasShareIntent, shareIntent, ready, session, resetShareIntent]);

  return null;
}

function Navigator() {
  const { c, isDark } = useTheme();
  const { session, ready } = useStore();

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  // Replay a share/invite that arrived before login. If already logged in at launch,
  // the router opened it itself, so just drop it.
  const wasLoggedIn = useRef<boolean | null>(null);
  useEffect(() => {
    if (!ready) return;
    const now = !!session;
    if (wasLoggedIn.current === null) {
      if (now) takePendingHref();
    } else if (wasLoggedIn.current && !now) {
      // Links opened while logged in were handled then; don't replay them for the next login.
      takePendingHref();
    } else if (!wasLoggedIn.current && now) {
      const href = takePendingHref();
      if (href) setTimeout(() => router.push(href as never), 400);
    }
    wasLoggedIn.current = now;
  }, [ready, session]);

  if (!ready) return null;

  const navTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: { ...(isDark ? DarkTheme : DefaultTheme).colors, background: c.bg, card: c.bg, primary: c.primary, text: c.textPrimary, border: c.border },
  };
  const modal = { presentation: 'modal' as const, headerShown: false, contentStyle: { backgroundColor: c.bg } };
  const sheet = {
    presentation: 'formSheet' as const,
    headerShown: false,
    sheetGrabberVisible: true,
    sheetAllowedDetents: 'fitToContents' as const,
    sheetCornerRadius: 24,
    contentStyle: { backgroundColor: c.bg },
  };

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerTitleStyle: { fontFamily: fonts.semibold, color: c.textPrimary },
          headerBackButtonDisplayMode: 'minimal',
          headerTintColor: c.textPrimary,
          headerStyle: { backgroundColor: c.bg },
          contentStyle: { backgroundColor: c.bg },
        }}>
        <Stack.Protected guard={!session}>
          <Stack.Screen name="welcome" options={{ headerShown: false }} />
          <Stack.Screen name="auth" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={!!session}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="collection/[id]" options={{ title: '' }} />
          <Stack.Screen name="collection-settings/[id]" options={{ title: '' }} />
          <Stack.Screen name="item/[id]" options={modal} />
          <Stack.Screen name="save" options={modal} />
          <Stack.Screen name="coupon-new" options={modal} />
          <Stack.Screen name="note-new" options={modal} />
          <Stack.Screen name="collection-edit" options={modal} />
          <Stack.Screen name="join" options={modal} />
          <Stack.Screen name="import" options={{ ...modal, gestureEnabled: false }} />
          <Stack.Screen name="profile" options={modal} />
          <Stack.Screen name="clubs" options={modal} />
          <Stack.Screen name="stores" options={modal} />
          <Stack.Screen name="benefit-new" options={modal} />
          <Stack.Screen name="benefit/[id]" options={modal} />
          <Stack.Screen name="store/[id]" options={{ title: '' }} />
          <Stack.Screen name="add" options={sheet} />
          <Stack.Screen name="how-share" options={sheet} />
          <Stack.Screen name="invite/[id]" options={sheet} />
        </Stack.Protected>
      </Stack>
      <ShareIntentRouter />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [loaded, fontError] = useFonts({ Rubik_400Regular, Rubik_500Medium, Rubik_600SemiBold, Rubik_700Bold });
  useEffect(() => startOtaUpdates(), []);
  // If the fonts can't load, run with the system font rather than hang on the splash.
  if (!loaded && !fontError) return null;
  return (
    <ShareIntentProvider options={{ disabled: shareIntentDisabled, resetOnBackground: true }}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <StoreProvider>
            <ToastProvider>
              <Navigator />
            </ToastProvider>
          </StoreProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ShareIntentProvider>
  );
}
