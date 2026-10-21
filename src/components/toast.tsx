import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, space, useTheme } from '@/lib/theme';
import { Txt } from './ui';

type ToastOpts = { action?: { label: string; onPress: () => void }; tone?: 'default' | 'error'; duration?: number };
type ShowToast = (message: string, opts?: ToastOpts) => void;

const Ctx = createContext<ShowToast>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const { c, shadow } = useTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<{ message: string } & ToastOpts>();
  const [y] = useState(() => new Animated.Value(-120));
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const hide = useCallback(() => {
    Animated.timing(y, { toValue: -120, duration: 200, useNativeDriver: true }).start(() => setToast(undefined));
  }, [y]);

  const show = useCallback<ShowToast>(
    (message, opts) => {
      clearTimeout(timer.current);
      setToast({ message, ...opts });
      AccessibilityInfo.announceForAccessibility(message);
      y.setValue(-120);
      Animated.spring(y, { toValue: 0, useNativeDriver: true, damping: 18, stiffness: 220 }).start();
      timer.current = setTimeout(hide, opts?.duration ?? (opts?.action ? 5000 : 2500));
    },
    [y, hide],
  );

  return (
    <Ctx.Provider value={show}>
      {children}
      {toast ? (
        <Animated.View
          pointerEvents="box-none"
          style={{ position: 'absolute', top: insets.top + 8, start: 0, end: 0, alignItems: 'center', transform: [{ translateY: y }], zIndex: 1000 }}>
          <Pressable onPress={hide}>
            <View
              style={[
                {
                  maxWidth: 343,
                  minHeight: 48,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space.md,
                  paddingHorizontal: space.xl,
                  paddingVertical: space.md,
                  borderRadius: radius.full,
                  backgroundColor: toast.tone === 'error' ? c.dangerSoft : c.surface,
                },
                shadow('raised'),
              ]}>
              <Txt v="callout" color={toast.tone === 'error' ? c.danger : c.textPrimary} style={{ flexShrink: 1 }}>
                {toast.message}
              </Txt>
              {toast.action ? (
                <Pressable
                  hitSlop={10}
                  onPress={() => {
                    toast.action!.onPress();
                    hide();
                  }}>
                  <Txt v="callout" color={c.primary} style={{ fontFamily: 'Rubik_600SemiBold' }}>
                    {toast.action.label}
                  </Txt>
                </Pressable>
              ) : null}
            </View>
          </Pressable>
        </Animated.View>
      ) : null}
    </Ctx.Provider>
  );
}
