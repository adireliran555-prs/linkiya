import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, Press, Txt } from '@/components/ui';
import { t, type StringKey } from '@/lib/strings';
import { radius, space, useTheme } from '@/lib/theme';

const OPTIONS: { key: StringKey; emoji: string; go: (collection?: string) => void }[] = [
  { key: 'add.link', emoji: '🔗', go: (collection) => router.replace({ pathname: '/save', params: { collection } }) },
  { key: 'add.coupon', emoji: '🏷️', go: (collection) => router.replace({ pathname: '/coupon-new', params: { collection } }) },
  { key: 'add.note', emoji: '📝', go: (collection) => router.replace({ pathname: '/note-new', params: { collection } }) },
  { key: 'add.collection', emoji: '🗂️', go: () => router.replace('/collection-edit') },
  { key: 'add.import', emoji: '💬', go: () => router.replace('/import') },
  { key: 'add.join', emoji: '🤝', go: () => router.replace('/join') },
];

export default function Add() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { collection } = useLocalSearchParams<{ collection?: string }>();
  const [hasUrl, setHasUrl] = useState(false);

  // hasUrlAsync doesn't trigger iOS's paste prompt; reading happens only on tap.
  useEffect(() => {
    Clipboard.hasUrlAsync().then(setHasUrl).catch(() => {});
  }, []);

  return (
    <View style={{ paddingHorizontal: space.lg, paddingTop: space.xl, paddingBottom: insets.bottom + space.lg, backgroundColor: c.bg }}>
      <Txt v="title2" style={{ marginBottom: space.md }}>
        {t('add.title')}
      </Txt>
      {hasUrl ? (
        <Press
          onPress={async () => {
            const u = await Clipboard.getUrlAsync().catch(() => null);
            const s = u ?? (await Clipboard.getStringAsync());
            router.replace({ pathname: '/save', params: { url: s, collection } });
          }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: c.primarySoft, marginBottom: space.md }}>
          <Text style={{ fontSize: 22 }}>📋</Text>
          <View style={{ flex: 1 }}>
            <Txt v="headline">{t('add.clipboard.title')}</Txt>
          </View>
          <Txt v="callout" color={c.primary} style={{ fontFamily: 'Rubik_600SemiBold' }}>
            {t('add.clipboard.cta')}
          </Txt>
        </Press>
      ) : null}
      {OPTIONS.filter((o) => !collection || ['add.link', 'add.coupon', 'add.note'].includes(o.key)).map((o) => (
        <Press key={o.key} onPress={() => o.go(collection)} style={{ height: 58, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 20 }}>{o.emoji}</Text>
          </View>
          <Txt v="body" style={{ flex: 1 }}>
            {t(o.key)}
          </Txt>
          <Icon name="chevron.forward" size={14} color={c.textTertiary} />
        </Press>
      ))}
    </View>
  );
}
