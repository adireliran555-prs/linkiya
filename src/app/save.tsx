import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CollectionChips, PreviewCard } from '@/components/cards';
import { useToast } from '@/components/toast';
import { SheetKAV, Button, haptic, Input, Label, ModalHeader, Txt } from '@/components/ui';
import { cleanUrl, coerceUrl, detectCoupon, extractUrls } from '@/lib/links';
import { useStore } from '@/lib/store';
import { t } from '@/lib/strings';
import { previewLink, type LinkMeta } from '@/lib/unfurl';
import { emojiChoices, space, suggestStyle, useTheme, paletteKeys } from '@/lib/theme';

export default function Save() {
  const p = useLocalSearchParams<{ url?: string; text?: string }>();
  // A second share while this screen is open reuses the route with new params — remount.
  return <SaveForm key={`${p.url ?? ''}|${p.text ?? ''}`} />;
}

function SaveForm() {
  const params = useLocalSearchParams<{ url?: string; text?: string; title?: string; collection?: string; fromShare?: string }>();
  const { c } = useTheme();
  const store = useStore();
  const toast = useToast();

  const sharedText = params.text ?? '';
  const initialUrl = params.url || extractUrls(sharedText)[0] || '';
  const [urlInput, setUrlInput] = useState(initialUrl);
  const url = coerceUrl(urlInput);
  const [meta, setMeta] = useState<LinkMeta | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const writable = useMemo(() => store.collections.filter((x) => store.myRole(x.id) !== 'viewer'), [store]);
  // Derived every render: on a cold start from the share sheet, collections may still be loading.
  const defaultCol = params.collection ?? (store.lastUsedCollection && writable.some((x) => x.id === store.lastUsedCollection) ? store.lastUsedCollection : writable[0]?.id ?? null);
  const [picked, setColId] = useState<string | null>(null);
  const colId = picked ?? defaultCol;
  const [typedName, setNewName] = useState<string | null>(null);
  const newName = typedName ?? (store.loaded && writable.length === 0 ? '' : null);
  const [note, setNote] = useState(() => {
    // Keep the shared text (e.g. a WhatsApp message) as a note when it is more than just the URL.
    const rest = initialUrl ? sharedText.split(initialUrl).join(' ').trim() : '';
    return rest.length > 2 ? rest : '';
  });
  const [showNote, setShowNote] = useState(note.length > 0);
  const coupon = detectCoupon(sharedText);
  const [saving, setSaving] = useState(false);

  // Preview (debounced).
  useEffect(() => {
    setMeta(null);
    setFailed(false);
    if (!url) return;
    setLoading(true);
    let cancelled = false;
    const h = setTimeout(async () => {
      const m = await previewLink(cleanUrl(url)).catch(() => null);
      if (cancelled) return;
      setMeta(m);
      setFailed(!m?.title && !m?.image);
      setLoading(false);
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(h);
    };
  }, [url]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const col = colId ? store.collectionById(colId) : undefined;

  const save = async () => {
    if (!url) return;
    setSaving(true);
    try {
      let target = colId;
      if (newName !== null) {
        const name = newName.trim();
        if (!name) {
          setSaving(false);
          return;
        }
        const st = suggestStyle(name);
        const created = await store.createCollection({
          name,
          emoji: st?.emoji ?? emojiChoices[11],
          color: st?.color ?? paletteKeys[store.collections.length % paletteKeys.length],
        });
        target = created.id;
      }
      if (!target) return;
      const dup = store.findDuplicate(target, url);
      const targetCol = store.collectionById(target) ?? { emoji: '', name: newName ?? '' };
      if (dup) {
        toast(t('save.duplicate'), { action: { label: t('toast.view'), onPress: () => router.push({ pathname: '/item/[id]', params: { id: dup.id } }) } });
        close();
        return;
      }
      await store.addItem({ collection_id: target, url, note: note.trim() || null, source: params.fromShare ? 'share' : 'app', title: params.title || undefined }, meta);
      haptic.success();
      toast(t('toast.saved', { emoji: targetCol.emoji, name: targetCol.name }), {
        action: { label: t('toast.view'), onPress: () => router.push({ pathname: '/collection/[id]', params: { id: target! } }) },
      });
      close();
    } catch {
      haptic.error();
      toast(t('save.error'), { tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const ctaLabel =
    newName !== null ? (newName.trim() ? t('save.cta', { emoji: suggestStyle(newName)?.emoji ?? '🔖', name: newName.trim() }) : t('save.ctaNoCollection')) : col ? t('save.cta', { emoji: col.emoji, name: col.name }) : t('save.ctaNoCollection');

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <ModalHeader title={t('save.title')} onClose={close} />
      <SheetKAV>
        <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled">
          {initialUrl && url ? null : (
            <>
              <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
                <Input
                  ltr
                  value={urlInput}
                  onChangeText={setUrlInput}
                  placeholder={t('add.link.placeholder')}
                  keyboardType="url"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoFocus={!initialUrl}
                  style={{ flex: 1 }}
                />
                <Button
                  kind="secondary"
                  small
                  title={t('add.link.pasteBtn')}
                  onPress={async () => {
                    const s = await Clipboard.getStringAsync();
                    const u = extractUrls(s)[0] ?? s;
                    setUrlInput(u.trim());
                  }}
                />
              </View>
              {urlInput.length > 4 && !url ? (
                <Txt v="footnote" color={c.danger} style={{ marginTop: space.sm }}>
                  {initialUrl === '' && sharedText ? t('save.noLink') : t('add.link.invalid')}
                </Txt>
              ) : null}
            </>
          )}

          {url ? (
            <View style={{ marginTop: initialUrl ? 0 : space.lg }}>
              <PreviewCard url={url} title={meta?.title ?? params.title} image={meta?.image} site={meta?.site_name} loading={loading} />
              {failed ? (
                <Txt v="footnote" color={c.textSecondary} style={{ marginTop: space.sm }}>
                  {t('save.previewFailed')}
                </Txt>
              ) : null}
            </View>
          ) : null}

          {coupon ? (
            <Pressable
              onPress={() => router.replace({ pathname: '/coupon-new', params: { code: coupon, link: url ?? '', note: sharedText.slice(0, 300) } })}
              style={{ marginTop: space.lg, padding: space.md, borderRadius: 12, backgroundColor: c.warningSoft }}>
              <Txt v="callout" color={c.warning}>
                🏷️ {t('save.couponDetected')} ({coupon})
              </Txt>
            </Pressable>
          ) : null}

          <Label>{t('save.chooseCollection')}</Label>
          <CollectionChips
            collections={writable}
            selected={newName === null ? colId : null}
            onSelect={(id) => {
              setNewName(null);
              setColId(id);
            }}
            onNew={() => setNewName('')}
          />
          {newName !== null ? (
            <Input value={newName} onChangeText={setNewName} placeholder={t('collection.name.placeholder')} autoFocus={writable.length > 0} style={{ marginTop: space.md }} />
          ) : null}

          {showNote ? (
            <>
              <Label>{t('item.note')}</Label>
              <Input value={note} onChangeText={setNote} placeholder={t('item.note.placeholder')} multiline style={{ minHeight: 80, textAlignVertical: 'top' }} />
            </>
          ) : (
            <Button kind="ghost" small icon="plus" title={t('save.addNote')} onPress={() => setShowNote(true)} style={{ alignSelf: 'flex-start', marginTop: space.md }} />
          )}
        </ScrollView>
        <View style={{ padding: space.lg, paddingTop: space.sm }}>
          <Button title={ctaLabel} onPress={save} loading={saving} disabled={!url || (newName !== null ? !newName.trim() : !colId)} />
        </View>
      </SheetKAV>
    </SafeAreaView>
  );
}
