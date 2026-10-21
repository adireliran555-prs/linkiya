import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Share, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useToast } from '@/components/toast';
import { Button, Chip, haptic, Txt } from '@/components/ui';
import { useStore } from '@/lib/store';
import { t } from '@/lib/strings';
import { radius, space, useTheme } from '@/lib/theme';

export default function Invite() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const store = useStore();
  const toast = useToast();
  const col = store.collectionById(id);
  const [role, setRole] = useState<'editor' | 'viewer'>('editor');
  const [code, setCode] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setCode(null);
    store
      .createInvite(id, role)
      .then((c) => !cancelled && setCode(c))
      .catch(() => !cancelled && toast(t('error.generic.title'), { tone: 'error' }));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, role]);

  if (!col) return null;
  const link = code ? `linkiya://join/${code}` : '';

  return (
    <View style={{ padding: space.xl, paddingBottom: insets.bottom + space.xl, backgroundColor: c.bg, gap: space.md }}>
      <Txt v="title2" center>
        {col.emoji} {t('invite.title')}
      </Txt>
      <Txt v="body" color={c.textSecondary} center>
        {t('invite.subtitle')}
      </Txt>
      <View style={{ alignItems: 'center', paddingVertical: space.lg, borderRadius: radius.lg, backgroundColor: c.surfaceAlt, marginTop: space.sm }}>
        {code ? (
          <Text selectable style={{ fontFamily: 'Rubik_700Bold', fontSize: 34, letterSpacing: 6, color: c.textPrimary, writingDirection: 'ltr' }}>
            {code}
          </Text>
        ) : (
          <ActivityIndicator color={c.primary} style={{ height: 40 }} />
        )}
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm, justifyContent: 'center' }}>
        <Chip label={t('role.editor')} selected={role === 'editor'} onPress={() => setRole('editor')} />
        <Chip label={t('invite.viewerOnly')} selected={role === 'viewer'} onPress={() => setRole('viewer')} />
      </View>
      <Button
        title={t('invite.shareLink')}
        icon="square.and.arrow.up"
        disabled={!code}
        onPress={() => Share.share({ message: `‏${t('invite.shareMessage', { name: col.name, code: code!, link })}` })}
        style={{ marginTop: space.sm }}
      />
      <Button
        kind="secondary"
        title={t('invite.copyCode')}
        icon="doc.on.doc"
        disabled={!code}
        onPress={async () => {
          await Clipboard.setStringAsync(code!);
          haptic.light();
          toast(t('toast.codeCopied'));
        }}
      />
    </View>
  );
}
