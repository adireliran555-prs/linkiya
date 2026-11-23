import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CollectionChips } from '@/components/cards';
import { MigrateGuide } from '@/components/migrate-guide';
import { Button, Chip, haptic, Input, Label, ModalHeader, Txt } from '@/components/ui';
import { platformOf, type ItemType } from '@/lib/links';
import { useStore } from '@/lib/store';
import { t, tn, type StringKey } from '@/lib/strings';
import { supabase } from '@/lib/supabase';
import { collectionColors, emojiChoices, paletteKeys, platformColors, radius, space, suggestStyle, useTheme, type PaletteKey } from '@/lib/theme';
import { parseExport, type ParsedChat } from '@/lib/whatsapp';

type Step = 'intro' | 'analyzing' | 'preview' | 'importing' | 'done' | 'error' | 'saveError' | 'tooBig';

export default function Import() {
  const params = useLocalSearchParams<{ file?: string; name?: string }>();
  const { c, isDark } = useTheme();
  const store = useStore();
  const [step, setStep] = useState<Step>(params.file ? 'analyzing' : 'intro');
  const [chat, setChat] = useState<ParsedChat | null>(null);
  const [name, setName] = useState('');
  const [style, setStyle] = useState<{ emoji: string; color: PaletteKey }>({ emoji: '💬', color: 'teal' });
  const [target, setTarget] = useState<string | null>(null); // existing collection, or null = new
  const [skipDup, setSkipDup] = useState(true);
  const [withText, setWithText] = useState(true);
  const [progress, setProgress] = useState(0);
  const [resultCol, setResultCol] = useState<string | null>(null);
  const [resync, setResync] = useState(false); // this group was imported before
  const [session, setSession] = useState<{ groups: number; links: number }>({ groups: 0, links: 0 });

  const analyze = async (uri: string, fileName: string) => {
    setStep('analyzing');
    try {
      const isZip = /\.zip$/i.test(fileName) || /\.zip$/i.test(uri);
      // Exports "with media" can be huge; only the text is needed.
      const info = await FileSystem.getInfoAsync(uri);
      if (info.exists && info.size > 30_000_000) {
        setStep('tooBig');
        return;
      }
      const content = await FileSystem.readAsStringAsync(uri, { encoding: isZip ? FileSystem.EncodingType.Base64 : FileSystem.EncodingType.UTF8 });
      const parsed = await parseExport(content, fileName || uri, isZip);
      setChat(parsed);
      const n = parsed.name || t('import.defaultName');
      setName(n);
      const s = suggestStyle(n);
      setStyle(s ?? { emoji: '💬', color: paletteKeys[store.collections.length % paletteKeys.length] });
      const prev = parsed.name ? store.collectionForChat(parsed.name) : undefined;
      setResync(!!prev);
      setTarget(prev?.id ?? null);
      setSkipDup(true);
      setStep('preview');
    } catch {
      setStep('error');
    }
  };

  // Wait for the folders to load first: matching this chat to a folder it was imported into before
  // needs them, and without it the whole group would be imported again as a new folder.
  const analyzed = useRef<string | null>(null);
  useEffect(() => {
    if (!params.file || !store.loaded || analyzed.current === params.file) return;
    analyzed.current = params.file;
    analyze(params.file, params.name ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.file, store.loaded]);

  const pick = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: ['application/zip', 'text/plain', 'public.zip-archive', 'public.plain-text'], copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    analyze(res.assets[0].uri, res.assets[0].name);
  };

  const existingUrls = useMemo(() => {
    if (!target) return new Set<string>();
    return new Set(store.itemsOf(target).map((i) => i.url));
  }, [target, store]);

  const toImport = useMemo(() => (chat ? chat.links.filter((l) => !(skipDup && existingUrls.has(l.url))) : []), [chat, skipDup, existingUrls]);
  const existingCodes = useMemo(() => new Set(target ? store.itemsOf(target).map((i) => i.coupon_code).filter(Boolean) : []), [target, store]);
  const couponsToImport = useMemo(() => (chat ? chat.coupons.filter((cp) => !(skipDup && existingCodes.has(cp.code))) : []), [chat, skipDup, existingCodes]);
  const breakdown = useMemo(() => {
    const m = new Map<ItemType, number>();
    for (const l of toImport) m.set(platformOf(l.url), (m.get(platformOf(l.url)) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [toImport]);
  const total = toImport.length + couponsToImport.length;

  const run = async () => {
    if (!chat) return;
    setStep('importing');
    try {
      // On a retry the folder (and maybe part of the items) already exists — don't create either twice.
      const retry = !!madeCol.current;
      const colId = target ?? madeCol.current ?? (await store.createCollection({ name: name.trim() || t('import.defaultName'), emoji: style.emoji, color: style.color, source_chat: chat.name || null })).id;
      if (!target) madeCol.current = colId;
      const have = new Set<string>();
      if (retry) {
        for (let from = 0; ; from += 1000) {
          const { data: page, error } = await supabase.from('items').select('url,coupon_code').eq('collection_id', colId).range(from, from + 999);
          if (error) throw error;
          for (const r of page ?? []) have.add((r.coupon_code as string | null) ?? (r.url as string | null) ?? '');
          if (!page || page.length < 1000) break;
        }
      }
      // Link this group to the collection so the next export only adds what's new.
      if (target && chat.name && store.collectionById(target)?.source_chat !== chat.name) store.updateCollection(target, { source_chat: chat.name }).catch(() => {});
      setResultCol(colId);
      const rows = [
        ...toImport.filter((l) => !have.has(l.url)).map((l) => ({ collection_id: colId, url: l.url, note: withText && l.note ? l.note : null, source: 'whatsapp' as const, shared_at: l.date })),
        ...couponsToImport.filter((cp) => !have.has(cp.code)).map((cp) => ({ collection_id: colId, kind: 'coupon' as const, coupon_code: cp.code, note: cp.note, source: 'whatsapp' as const, shared_at: cp.date })),
      ];
      const already = total - rows.length;
      setProgress(already);
      if (rows.length) await store.addItems(rows, (n) => setProgress(already + n));
      setSession((s) => ({ groups: s.groups + 1, links: s.links + total }));
      madeCol.current = null;
      haptic.success();
      setStep('done');
    } catch {
      setStep('saveError');
    }
  };

  const madeCol = useRef<string | null>(null);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const nextGroup = () => {
    madeCol.current = null;
    setChat(null);
    setTarget(null);
    setResync(false);
    setProgress(0);
    setStep('intro');
  };
  const cc = collectionColors(style.color, isDark);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <ModalHeader title={t('import.title')} onClose={step === 'importing' ? undefined : close} />
      {step === 'intro' ? (
        <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.lg }}>
          {session.groups ? (
            <View style={{ padding: space.md, borderRadius: radius.md, backgroundColor: c.successSoft }}>
              <Txt v="callout" color={c.success} center>
                {t('migrate.sessionSoFar', { groups: tn('count.groups_other', session.groups), links: tn('count.saves_other', session.links) })}
              </Txt>
            </View>
          ) : (
            <Txt v="body" color={c.textSecondary} center>
              {t('migrate.subtitle')}
            </Txt>
          )}
          <MigrateGuide />
          <Button title={t('migrate.openWhatsapp')} icon="bubble.left.and.bubble.right" onPress={() => Linking.openURL('whatsapp://').catch(() => {})} />
          <Txt v="footnote" color={c.textSecondary} center>
            {t('migrate.resyncTip')}
          </Txt>
          <Button title={t('import.pickFile')} icon="doc.on.doc" kind="ghost" small onPress={pick} />
        </ScrollView>
      ) : null}

      {step === 'analyzing' ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg }}>
          <ActivityIndicator size="large" color={c.primary} />
          <Txt v="body" color={c.textSecondary}>
            {t('import.analyzing')}
          </Txt>
        </View>
      ) : null}

      {step === 'preview' && chat ? (
        chat.links.length + chat.coupons.length === 0 ? (
          <View style={{ padding: space.xl, alignItems: 'center', gap: space.md }}>
            <Text style={{ fontSize: 56 }}>🤔</Text>
            <Txt v="title2" center>
              {t('import.none.title')}
            </Txt>
            <Txt v="body" color={c.textSecondary} center>
              {t('import.none.body')}
            </Txt>
            <Button title={t('import.pickFile')} kind="secondary" onPress={pick} style={{ alignSelf: 'stretch', marginTop: space.lg }} />
          </View>
        ) : (
          <>
            <ScrollView contentContainerStyle={{ padding: space.lg }} keyboardShouldPersistTaps="handled">
              {resync && target ? (
                <View style={{ padding: space.md, borderRadius: radius.md, backgroundColor: c.primarySoft, marginBottom: space.lg }}>
                  <Txt v="callout" color={c.primary} center>
                    🔄 {t('migrate.resyncFound', { name: store.collectionById(target)?.name ?? '' })}
                  </Txt>
                </View>
              ) : null}
              <Txt v="display" center>
                {resync && target
                  ? total === 0
                    ? t('migrate.nothingNew')
                    : toImport.length
                      ? tn('migrate.newLinks', toImport.length)
                      : tn('import.foundCoupons', couponsToImport.length)
                  : toImport.length === 1
                    ? t('import.found_one')
                    : toImport.length || !couponsToImport.length
                      ? t('import.found_other', { n: toImport.length })
                      : tn('import.foundCoupons', couponsToImport.length)}
              </Txt>
              {resync && target && chat.links.length - toImport.length > 0 ? (
                <Txt v="body" color={c.textSecondary} center>
                  {tn('migrate.alreadyHave', chat.links.length - toImport.length)}
                </Txt>
              ) : null}
              {couponsToImport.length && toImport.length ? (
                <Txt v="body" color={c.textSecondary} center>
                  {tn('import.coupons', couponsToImport.length)}
                </Txt>
              ) : null}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'center', marginTop: space.lg }}>
                {breakdown.map(([k, n]) => (
                  <Chip key={k} label={`${t(`type.${k}` as StringKey)} · ${n}`} dot={platformColors[k]} />
                ))}
              </View>

              <Label>{t('import.nameTitle')}</Label>
              <Pressable onPress={() => setTarget(null)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: cc.tint, borderWidth: target ? 0 : 2, borderColor: cc.solid }}>
                <Pressable
                  onPress={() => {
                    const i = emojiChoices.indexOf(style.emoji);
                    setStyle({ ...style, emoji: emojiChoices[(i + 1) % emojiChoices.length] });
                  }}>
                  <Text style={{ fontSize: 32 }}>{style.emoji}</Text>
                </Pressable>
                <Input
                  value={name}
                  onChangeText={(v) => {
                    setName(v);
                    setTarget(null);
                    const s = suggestStyle(v);
                    if (s) setStyle(s);
                  }}
                  style={{ flex: 1, backgroundColor: 'transparent', fontSize: 18 }}
                />
              </Pressable>

              {store.collections.length ? (
                <>
                  <Label>{t('import.intoExisting')}</Label>
                  <CollectionChips collections={store.collections.filter((x) => store.myRole(x.id) !== 'viewer')} selected={target} onSelect={(id) => setTarget(target === id ? null : id)} />
                </>
              ) : null}

              <View style={{ marginTop: space.xl, gap: space.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Txt v="body" style={{ flex: 1 }}>
                    {t('import.includeText')}
                  </Txt>
                  <Switch value={withText} onValueChange={setWithText} trackColor={{ true: c.primary }} />
                </View>
                {target ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Txt v="body" style={{ flex: 1 }}>
                      {t('import.skipDuplicates')}
                    </Txt>
                    <Switch value={skipDup} onValueChange={setSkipDup} trackColor={{ true: c.primary }} />
                  </View>
                ) : null}
              </View>
            </ScrollView>
            <View style={{ padding: space.lg }}>
              {total === 0 && resync ? (
                <Button kind="secondary" title={t('migrate.nextGroup')} onPress={nextGroup} />
              ) : (
                <Button title={t('import.cta', { what: tn('count.saves_other', total) })} onPress={run} disabled={!total || (!target && !name.trim())} />
              )}
            </View>
          </>
        )
      ) : null}

      {step === 'importing' ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl }}>
          <ActivityIndicator size="large" color={c.primary} />
          <Txt v="title2" style={{ fontVariant: ['tabular-nums'] }}>
            {t('import.progress', { done: progress, n: total })}
          </Txt>
          <View style={{ height: 8, alignSelf: 'stretch', borderRadius: 4, backgroundColor: c.surfaceAlt, overflow: 'hidden' }}>
            <View style={{ height: 8, width: `${total ? (progress / total) * 100 : 0}%`, backgroundColor: c.primary }} />
          </View>
        </View>
      ) : null}

      {step === 'done' ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.xl }}>
          <Text style={{ fontSize: 64 }}>🎉</Text>
          <Txt v="display" center>
            {t('import.done.title')}
          </Txt>
          <Txt v="body" color={c.textSecondary} center>
            {tn('import.done.body', progress, { name: (resultCol && store.collectionById(resultCol)?.name) || name })}
          </Txt>
          <Txt v="footnote" color={c.textTertiary} center>
            {t('import.background')}
          </Txt>
          <Button title={t('import.done.cta')} onPress={() => resultCol && router.replace({ pathname: '/collection/[id]', params: { id: resultCol } })} style={{ alignSelf: 'stretch', marginTop: space.lg }} />
          <Button kind="secondary" icon="plus" title={t('migrate.nextGroup')} onPress={nextGroup} style={{ alignSelf: 'stretch' }} />
        </View>
      ) : null}

      {step === 'tooBig' ? (
        <View style={{ flex: 1, justifyContent: 'center', padding: space.xl, alignItems: 'center', gap: space.md }}>
          <Text style={{ fontSize: 56 }}>📦</Text>
          <Txt v="title2" center>
            {t('import.tooBig.title')}
          </Txt>
          <Txt v="body" color={c.textSecondary} center>
            {t('import.tooBig.body')}
          </Txt>
          <Button title={t('import.pickFile')} kind="secondary" onPress={pick} style={{ alignSelf: 'stretch', marginTop: space.lg }} />
        </View>
      ) : null}

      {step === 'saveError' ? (
        <View style={{ flex: 1, justifyContent: 'center', padding: space.xl, alignItems: 'center', gap: space.md }}>
          <Text style={{ fontSize: 56 }}>📡</Text>
          <Txt v="title2" center>
            {t('import.saveError.title')}
          </Txt>
          <Txt v="body" color={c.textSecondary} center>
            {t('import.saveError.body')}
          </Txt>
          <Button title={t('action.retry')} icon="arrow.clockwise" onPress={run} style={{ alignSelf: 'stretch', marginTop: space.lg }} />
        </View>
      ) : null}

      {step === 'error' ? (
        <View style={{ flex: 1, justifyContent: 'center', padding: space.xl, alignItems: 'center', gap: space.md }}>
          <Text style={{ fontSize: 56 }}>😕</Text>
          <Txt v="title2" center>
            {t('import.error')}
          </Txt>
          <Button title={t('import.pickFile')} kind="secondary" onPress={pick} style={{ alignSelf: 'stretch', marginTop: space.lg }} />
        </View>
      ) : null}
    </SafeAreaView>
  );
}
