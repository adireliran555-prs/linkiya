import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useToast } from '@/components/toast';
import { Button, haptic, Input, ModalHeader, Txt } from '@/components/ui';
import { useStore } from '@/lib/store';
import { countItems, t } from '@/lib/strings';
import { collectionColors, radius, space, useTheme } from '@/lib/theme';

type Preview = Awaited<ReturnType<ReturnType<typeof useStore>['previewInvite']>>;

export default function Join() {
  const p = useLocalSearchParams<{ code?: string }>();
  return <JoinForm key={p.code ?? ''} />;
}

function JoinForm() {
  const params = useLocalSearchParams<{ code?: string }>();
  const { c, isDark } = useTheme();
  const store = useStore();
  const toast = useToast();
  const [code, setCode] = useState((params.code ?? '').toUpperCase());
  const [preview, setPreview] = useState<Preview>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const lookup = async (v = code) => {
    setError(null);
    setBusy(true);
    let p: Preview = null;
    try {
      p = await store.previewInvite(v.trim());
    } catch {
      setBusy(false);
      haptic.error();
      setError(t('join.network'));
      return;
    }
    setBusy(false);
    if (!p) {
      haptic.error();
      setError(t('join.invalid'));
      return;
    }
    setPreview(p);
  };

  useEffect(() => {
    if (params.code && params.code.length >= 6) lookup(params.code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.code]);

  const join = async () => {
    if (!preview) return;
    if (store.collectionById(preview.collection_id)) {
      toast(t('join.already'));
      router.replace({ pathname: '/collection/[id]', params: { id: preview.collection_id } });
      return;
    }
    setBusy(true);
    try {
      const cid = await store.joinCollection(code.trim());
      haptic.success();
      toast(t('join.success', { name: preview.name }));
      router.replace({ pathname: '/collection/[id]', params: { id: cid } });
    } catch {
      setError(t('join.invalid'));
    } finally {
      setBusy(false);
    }
  };

  const cc = preview ? collectionColors(preview.color, isDark) : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <ModalHeader title={t('join.title')} onClose={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <View style={{ padding: space.xl, gap: space.lg }}>
        {!preview ? (
          <>
            <Txt v="body" color={c.textSecondary} center>
              {t('join.subtitle')}
            </Txt>
            <Input
              ltr
              value={code}
              onChangeText={(v) => setCode(v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))}
              placeholder={t('join.placeholder')}
              autoCapitalize="characters"
              autoCorrect={false}
              autoFocus
              onSubmitEditing={() => lookup()}
              style={{ fontFamily: 'Rubik_700Bold', fontSize: 28, letterSpacing: 6, textAlign: 'center', height: 64 }}
            />
            {error ? (
              <Txt v="footnote" color={c.danger} center>
                {error}
              </Txt>
            ) : null}
            <Button title={t('join.cta')} onPress={() => lookup()} loading={busy} disabled={code.length < 6} />
          </>
        ) : (
          <>
            <View style={{ alignItems: 'center', gap: space.sm, padding: space.xl, borderRadius: radius.xl, backgroundColor: cc!.tint }}>
              <Text style={{ fontSize: 56 }}>{preview.emoji}</Text>
              <Txt v="title1" center>
                {preview.name}
              </Txt>
              <Txt v="footnote" color={c.textSecondary} center>
                {preview.invited_by ? t('join.preview', { owner: preview.invited_by, count: countItems(Number(preview.item_count)) }) : countItems(Number(preview.item_count))}
              </Txt>
            </View>
            {error ? (
              <Txt v="footnote" color={c.danger} center>
                {error}
              </Txt>
            ) : null}
            <Button title={t('join.confirm')} onPress={join} loading={busy} />
          </>
        )}
      </View>
    </SafeAreaView>
  );
}
