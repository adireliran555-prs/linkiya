import { useEffect, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';

import { t, type StringKey } from '@/lib/strings';
import { radius, space, useTheme } from '@/lib/theme';
import { Txt } from './ui';

const WA = '#25D366';
const WA_DARK = '#075E54';

/** Mock phone screens that walk through WhatsApp → Export chat → Without media → Linkiya. */
function Frame({ step }: { step: number }) {
  const { c, isDark } = useTheme();
  const bar = (
    <View style={{ height: 34, backgroundColor: WA_DARK, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.md, gap: space.sm }}>
      <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#cfd8dc' }} />
      <Text style={{ color: '#fff', fontFamily: 'Rubik_600SemiBold', fontSize: 13 }}>{t('migrate.mock.group')}</Text>
    </View>
  );
  const bubble = (w: string, mine?: boolean) => (
    <View style={{ alignSelf: mine ? 'flex-start' : 'flex-end', width: w as `${number}%`, height: 16, borderRadius: 8, backgroundColor: mine ? '#dcf8c6' : isDark ? '#3a3a3a' : '#fff', marginVertical: 3 }} />
  );
  const sheetRow = (label: string, hot: boolean) => (
    <View style={{ paddingVertical: 9, paddingHorizontal: space.md, backgroundColor: hot ? c.primarySoft : 'transparent', borderRadius: 8, borderWidth: hot ? 2 : 0, borderColor: c.primary }}>
      <Text style={{ fontFamily: hot ? 'Rubik_600SemiBold' : 'Rubik_400Regular', fontSize: 13, color: c.textPrimary }}>{label}</Text>
    </View>
  );

  return (
    <View style={{ width: 200, height: 300, borderRadius: 28, borderWidth: 6, borderColor: isDark ? '#3a3a3a' : '#1F1B24', overflow: 'hidden', backgroundColor: isDark ? '#111' : '#ece5dd', alignSelf: 'center' }}>
      {bar}
      <View style={{ flex: 1, padding: space.sm }}>
        {bubble('70%')}
        {bubble('55%', true)}
        {bubble('80%')}
        {bubble('45%', true)}
        {bubble('65%')}
      </View>
      {step === 0 ? (
        <View style={{ position: 'absolute', top: 2, start: 30, width: 110, height: 30, borderRadius: 15, borderWidth: 2, borderColor: c.primary }} />
      ) : null}
      {step >= 1 ? (
        <View style={{ position: 'absolute', start: 0, end: 0, bottom: 0, backgroundColor: c.surface, borderTopStartRadius: 16, borderTopEndRadius: 16, padding: space.sm, gap: 2 }}>
          {step === 1 ? (
            <>
              {sheetRow(t('migrate.mock.media'), false)}
              {sheetRow(t('migrate.mock.export'), true)}
              {sheetRow(t('migrate.mock.clear'), false)}
            </>
          ) : step === 2 ? (
            <>
              {sheetRow(t('migrate.mock.withMedia'), false)}
              {sheetRow(t('migrate.mock.noMedia'), true)}
            </>
          ) : (
            <View style={{ flexDirection: 'row', justifyContent: 'space-around', paddingVertical: space.sm }}>
              {[
                { e: '✉️', l: 'Mail' },
                { e: '🔖', l: t('app.name'), hot: true },
                { e: '📁', l: 'Files' },
              ].map((a) => (
                <View key={a.l} style={{ alignItems: 'center', gap: 4 }}>
                  <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: a.hot ? c.primary : c.surfaceAlt, alignItems: 'center', justifyContent: 'center', borderWidth: a.hot ? 3 : 0, borderColor: WA }}>
                    <Text style={{ fontSize: 20 }}>{a.e}</Text>
                  </View>
                  <Text style={{ fontSize: 10, fontFamily: a.hot ? 'Rubik_600SemiBold' : 'Rubik_400Regular', color: c.textPrimary }}>{a.l}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      ) : null}
    </View>
  );
}

const STEPS: StringKey[] = ['migrate.g1', 'migrate.g2', 'migrate.g3', 'migrate.g4'];

export function MigrateGuide() {
  const { c } = useTheme();
  const [step, setStep] = useState(0);
  const [fade] = useState(() => new Animated.Value(1));

  const go = (next: (s: number) => number) => {
    Animated.timing(fade, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => {
      setStep(next);
      Animated.timing(fade, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    });
  };

  useEffect(() => {
    const h = setInterval(() => go((s) => (s + 1) % STEPS.length), 2800);
    return () => clearInterval(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  return (
    <View style={{ gap: space.lg }}>
      <Animated.View style={{ opacity: fade, gap: space.lg }}>
        <Frame step={step} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 }}>
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
            <Txt v="headline" color={c.onPrimary}>
              {step + 1}
            </Txt>
          </View>
          <Txt v="body" style={{ flex: 1 }}>
            {t(STEPS[step])}
          </Txt>
        </View>
      </Animated.View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: space.sm }}>
        {STEPS.map((k, i) => (
          <Pressable key={k} hitSlop={8} onPress={() => go(() => i)} accessibilityLabel={`${i + 1}`}>
            <View style={{ width: i === step ? 22 : 8, height: 8, borderRadius: radius.full, backgroundColor: i === step ? c.primary : c.border }} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}
