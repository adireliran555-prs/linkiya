import DateTimePicker from '@react-native-community/datetimepicker';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CodePill, ExpiryBadge, ItemThumb } from '@/components/cards';
import { ItemDeals } from '@/components/deals';
import { fetchPrice } from '@/lib/unfurl';
import { confirm, shareItem, useItemActions } from '@/components/item-actions';
import { useToast } from '@/components/toast';
import { SheetKAV, Button, EmptyState, Icon, Input, Label, ModalHeader, Press, Txt, haptic, ltrText } from '@/components/ui';
import { dirOf, itemTitle, itemType, relativeDate, todayIso } from '@/lib/format';
import { faviconUrl } from '@/lib/links';
import { useStore } from '@/lib/store';
import { t, type StringKey } from '@/lib/strings';
import type { Item } from '@/lib/supabase';
import { collectionColors, radius, space, useTheme } from '@/lib/theme';

function ActionButton({ icon, label, onPress, active }: { icon: string; label: string; onPress: () => void; active?: boolean }) {
  const { c } = useTheme();
  return (
    <Press onPress={onPress} style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: space.md, borderRadius: radius.md, backgroundColor: c.surface }}>
      <Icon name={icon} size={20} color={active ? c.pin : c.primary} />
      <Txt v="caption" color={c.textSecondary} numberOfLines={1}>
        {label}
      </Txt>
    </Press>
  );
}

function toIsoDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function ItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c, isDark } = useTheme();
  const store = useStore();
  const toast = useToast();
  const actions = useItemActions();
  const item = store.items.find((i) => i.id === id);
  const canEdit = item ? store.myRole(item.collection_id) !== 'viewer' : false;

  const [draft, setDraft] = useState<Partial<Item>>({});
  const [showDate, setShowDate] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const unsaved = useRef<Partial<Item>>({});
  // What the header shows: a "save" button while there are edits, then a clear "saved" tick.
  const [saveState, setSaveState] = useState<'idle' | 'dirty' | 'saving' | 'saved'>('idle');
  const flushRef = useRef<() => Promise<boolean>>(async () => true);
  useEffect(() => {
    flushRef.current = async () => {
      clearTimeout(saveTimer.current);
      const patch = unsaved.current;
      unsaved.current = {};
      if (!item || !Object.keys(patch).length) return true;
      setSaveState('saving');
      try {
        await store.updateItem(item.id, patch);
        // Typing may have continued while the request was in flight.
        setSaveState(Object.keys(unsaved.current).length ? 'dirty' : 'saved');
        return true;
      } catch {
        // Keep the edits so the next attempt (or the save button) retries them.
        unsaved.current = { ...patch, ...unsaved.current };
        setSaveState('dirty');
        toast(t('item.saveFailed'), { tone: 'error' });
        return false;
      }
    };
  });

  // Edits save on their own shortly after typing stops; the header button saves right away.
  const edit = (patch: Partial<Item>) => {
    setDraft((d) => ({ ...d, ...patch }));
    unsaved.current = { ...unsaved.current, ...patch };
    setSaveState('dirty');
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => flushRef.current(), 1500);
  };
  const saveNow = async () => {
    Keyboard.dismiss();
    if (await flushRef.current()) haptic.success();
  };
  // Save whatever is pending when the sheet closes.
  useEffect(
    () => () => {
      flushRef.current();
    },
    [],
  );

  // Links saved before prices were read (or read wrong) get their price on first open.
  const priceTried = useRef(false);
  useEffect(() => {
    if (!item || priceTried.current || item.kind !== 'link' || !item.url) return;
    if (item.price != null && item.price > 1) return;
    priceTried.current = true;
    fetchPrice(item.url).then((p) => {
      if (p.price) store.updateItem(item.id, { price: p.price, currency: p.currency ?? 'ILS' }).catch(() => {});
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  if (!item) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
        <ModalHeader onClose={() => router.back()} />
        <EmptyState emoji="🫥" title={t('item.gone')} />
      </SafeAreaView>
    );
  }
  const v = { ...item, ...draft };
  const ty = itemType(v);
  const col = store.collectionById(item.collection_id);
  const cc = col ? collectionColors(col.color, isDark) : null;
  const by = item.created_by && item.created_by !== store.session?.user.id ? store.profileName(item.created_by) : '';

  const open = () => item.url && Linking.openURL(item.url).catch(() => toast(t('error.generic.title'), { tone: 'error' }));

  const del = () =>
    confirm(t('item.delete.confirm.title'), t('item.delete.confirm.body'), t('action.delete'), async () => {
      router.back();
      await actions.remove(item);
    });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <ModalHeader
        onClose={() => router.back()}
        title={ty === 'coupon' ? t('kind.coupon') : ty === 'note' ? t('kind.note') : ty === 'web' ? t('kind.link') : t(`type.${ty}` as StringKey)}
        right={
          saveState === 'dirty' ? (
            <Pressable
              onPress={saveNow}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('item.saveNow')}
              style={({ pressed }) => ({ height: 34, paddingHorizontal: 16, borderRadius: 17, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1, marginEnd: 6 })}>
              <Txt v="callout" color={c.onPrimary} style={{ fontFamily: 'Rubik_600SemiBold' }}>
                {t('item.saveNow')}
              </Txt>
            </Pressable>
          ) : saveState === 'saving' ? (
            <ActivityIndicator color={c.primary} style={{ marginEnd: 18 }} />
          ) : saveState === 'saved' ? (
            <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginEnd: 8 }}>
              <Icon name="checkmark" size={13} color={c.success} weight="bold" />
              <Txt v="footnote" color={c.success} style={{ fontFamily: 'Rubik_600SemiBold' }}>
                {t('item.savedOk')}
              </Txt>
            </View>
          ) : null
        }
      />
      <SheetKAV>
        <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
          {item.kind === 'link' ? (
            <>
              {item.image_url ? (
                <Pressable onPress={open}>
                  <Image source={{ uri: item.image_url }} style={{ width: '100%', aspectRatio: 1.4, borderRadius: radius.lg, backgroundColor: c.surfaceAlt }} contentFit="cover" transition={200} />
                </Pressable>
              ) : (
                <View style={{ alignItems: 'center', paddingVertical: space.lg }}>
                  <ItemThumb item={item} size={96} />
                </View>
              )}
              {canEdit ? (
                <Input
                  value={v.title ?? ''}
                  onChangeText={(title) => edit({ title })}
                  placeholder={t('item.title.placeholder')}
                  multiline
                  style={{ marginTop: space.lg, fontFamily: 'Rubik_600SemiBold', fontSize: 18, backgroundColor: 'transparent', paddingHorizontal: 0, writingDirection: dirOf(v.title) }}
                />
              ) : (
                <Txt v="title2" style={{ marginTop: space.lg, writingDirection: dirOf(v.title) }}>
                  {itemTitle(item)}
                </Txt>
              )}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.xs }}>
                {faviconUrl(item.url) ? <Image source={{ uri: faviconUrl(item.url) }} style={{ width: 16, height: 16, borderRadius: 3 }} /> : null}
                <Txt v="footnote" color={c.textSecondary} style={[ltrText, { flex: 1 }]} numberOfLines={1}>
                  {item.domain}
                </Txt>
              </View>
              {item.description && item.description !== item.title ? (
                <Txt v="footnote" color={c.textSecondary} style={{ marginTop: space.sm, writingDirection: dirOf(item.description) }} numberOfLines={4}>
                  {item.description}
                </Txt>
              ) : null}
              <Button title={t('item.open')} icon="safari" onPress={open} style={{ marginTop: space.lg }} />
            </>
          ) : null}

          {item.kind === 'coupon' ? (
            <>
              <Label>{t('coupon.store')}</Label>
              <Input value={v.coupon_store ?? ''} onChangeText={(coupon_store) => edit({ coupon_store })} editable={canEdit} placeholder={t('coupon.store.placeholder')} />
              <View style={{ marginTop: space.lg, padding: space.lg, borderRadius: radius.lg, borderWidth: 2, borderStyle: 'dashed', borderColor: c.warning, backgroundColor: c.surfaceAlt, alignItems: 'center', gap: space.md }}>
                {v.coupon_code ? <CodePill code={v.coupon_code} size={24} /> : null}
                <ExpiryBadge expires_on={v.expires_on ?? null} />
              </View>
              <Label>{t('coupon.code')}</Label>
              <Input ltr value={v.coupon_code ?? ''} onChangeText={(coupon_code) => edit({ coupon_code: coupon_code.toUpperCase() })} editable={canEdit} autoCapitalize="characters" autoCorrect={false} />
              <Label>{t('coupon.discount')}</Label>
              <Input value={v.description ?? ''} onChangeText={(description) => edit({ description })} editable={canEdit} placeholder={t('coupon.discount.placeholder')} />
              <Label>{t('coupon.expiry')}</Label>
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <Button kind="secondary" small icon="calendar" title={v.expires_on ? v.expires_on.split('-').reverse().join('.') : t('coupon.expiry.pick')} onPress={() => canEdit && setShowDate(!showDate)} style={{ flex: 1 }} />
                {v.expires_on && canEdit ? <Button kind="ghost" small title={t('coupon.expiry.none')} onPress={() => edit({ expires_on: null })} /> : null}
              </View>
              {showDate ? (
                <DateTimePicker
                  value={v.expires_on ? new Date(v.expires_on + 'T12:00:00') : new Date()}
                  mode="date"
                  display={Platform.OS === 'ios' ? 'inline' : 'default'}
                  locale="he-IL"
                  minimumDate={new Date(todayIso() + 'T00:00:00')}
                  accentColor={c.primary}
                  onChange={(e, d) => {
                    if (Platform.OS !== 'ios') setShowDate(false);
                    if (d && e.type !== 'dismissed') edit({ expires_on: toIsoDate(d) });
                  }}
                />
              ) : null}
              {v.url ? <Button kind="secondary" title={t('item.open')} icon="safari" onPress={open} style={{ marginTop: space.lg }} /> : null}
            </>
          ) : null}

          {item.kind !== 'coupon' ? (
            <>
              {item.kind === 'note' ? null : <Label>{t('item.note')}</Label>}
              <Input
                value={v.note ?? ''}
                onChangeText={(note) => edit({ note })}
                editable={canEdit}
                placeholder={item.kind === 'note' ? t('note.placeholder') : t('item.note.placeholder')}
                multiline
                style={{ minHeight: item.kind === 'note' ? 200 : 90, textAlignVertical: 'top' }}
              />
            </>
          ) : null}

          <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.xl }}>
            <ActionButton icon="square.and.arrow.up" label={t('item.share')} onPress={() => shareItem(item)} />
            <ActionButton icon="doc.on.doc" label={t('item.copyLink')} onPress={() => actions.copyLink(item)} />
            {canEdit ? <ActionButton icon={item.pinned ? 'pin.slash' : 'pin'} label={item.pinned ? t('item.unpin') : t('item.pin')} active={item.pinned} onPress={() => actions.togglePin(item)} /> : null}
            {canEdit ? <ActionButton icon="arrow.right.arrow.left" label={t('item.move')} onPress={() => actions.move(item)} /> : null}
          </View>

          {item.kind === 'link' || item.coupon_store ? (
            <ItemDeals domain={item.domain} url={item.url} text={[item.coupon_store, item.site_name, item.title].filter(Boolean).join(' ')} price={item.price} storeHint={item.coupon_store || item.site_name} />
          ) : null}

          {col && cc ? (
            <Pressable
              onPress={() => {
                router.back();
                router.push({ pathname: '/collection/[id]', params: { id: col.id } });
              }}
              accessibilityRole="button"
              accessibilityHint={t('item.openFolder')}
              style={({ pressed }) => ({ marginTop: space.xl, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md, paddingHorizontal: space.lg, borderRadius: radius.md, backgroundColor: cc.tint, opacity: pressed ? 0.7 : 1 })}>
              <Txt v="callout" numberOfLines={1} style={{ flex: 1 }}>
                {t('item.savedIn', { emoji: col.emoji, name: col.name })}
              </Txt>
              <Icon name="chevron.forward" size={13} color={c.textSecondary} weight="semibold" />
            </Pressable>
          ) : null}

          <Txt v="footnote" color={c.textTertiary} style={{ marginTop: space.md }}>
            {t('item.savedAt', { date: relativeDate(item.shared_at ?? item.created_at) })}
            {by ? ` · ${t('item.savedBy', { name: by })}` : ''}
          </Txt>

          {canEdit && item.kind === 'link' && (item.meta_status !== 'done' || !item.image_url) ? (
            <Button kind="ghost" small icon="arrow.clockwise" title={t('item.refresh')} onPress={() => store.refreshPreview(item.id)} style={{ marginTop: space.md, alignSelf: 'flex-start' }} />
          ) : null}

          {canEdit ? <Button kind="danger" icon="trash" title={t('item.delete')} onPress={del} style={{ marginTop: space.xl }} /> : null}
        </ScrollView>
      </SheetKAV>
    </SafeAreaView>
  );
}
