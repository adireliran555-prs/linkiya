import { router } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Txt } from '@/components/ui';
import { t, type StringKey } from '@/lib/strings';
import { radius, space, useTheme } from '@/lib/theme';

export default function HowShare() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ padding: space.xl, paddingBottom: insets.bottom + space.xl, backgroundColor: c.bg, gap: space.lg }}>
      <Txt v="title1" center>
        {t('howShare.title')}
      </Txt>
      {(['howShare.step1', 'howShare.step2', 'howShare.step3'] as StringKey[]).map((k, i) => (
        <View key={k} style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start' }}>
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Txt v="headline" color={c.primary}>
              {i + 1}
            </Txt>
          </View>
          <Txt v="body" style={{ flex: 1, paddingTop: 4 }}>
            {t(k)}
          </Txt>
        </View>
      ))}
      <View style={{ padding: space.md, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
        <Txt v="footnote" color={c.textSecondary}>
          💡 {t('howShare.tip')}
        </Txt>
      </View>
      <Button title={t('action.done')} onPress={() => router.back()} />
    </View>
  );
}
