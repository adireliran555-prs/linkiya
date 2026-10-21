import DateTimePicker from '@react-native-community/datetimepicker';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CollectionChips } from '@/components/cards';
import { useToast } from '@/components/toast';
import { Button, haptic, Input, Label, ModalHeader } from '@/components/ui';
import { todayIso } from '@/lib/format';
import { coerceUrl } from '@/lib/links';
import { useStore } from '@/lib/store';
import { t } from '@/lib/strings';
import { space, useTheme } from '@/lib/theme';

export default function NewCoupon() {
  const params = useLocalSearchParams<{ collection?: string; code?: string; link?: string; note?: string }>();
  const { c } = useTheme();
  const store = useStore();
  const toast = useToast();
  const writable = useMemo(() => store.collections.filter((x) => store.myRole(x.id) !== 'viewer'), [store]);
  const couponsCol = writable.find((x) => /קופונ|הנחות/.test(x.name));
  const [colId, setColId] = useState<string | null>(params.collection ?? couponsCol?.id ?? store.lastUsedCollection ?? writable[0]?.id ?? null);
  const [store_, setStore] = useState('');
  const [code, setCode] = useState(params.code ?? '');
  const [discount, setDiscount] = useState('');
  const [link, setLink] = useState(params.link ?? '');
  const [expires, setExpires] = useState<Date | null>(null);
  const [showDate, setShowDate] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      let target = colId;
      if (!target) {
        const created = await store.createCollection({ name: 'קופונים', emoji: '🏷️', color: 'sun' });
        target = created.id;
      }
      const e = expires;
      await store.addItem({
        collection_id: target,
        kind: 'coupon',
        coupon_store: store_.trim(),
        coupon_code: code.trim().toUpperCase(),
        description: discount.trim() || null,
        url: coerceUrl(link) ?? null,
        note: params.note || null,
        expires_on: e ? `${e.getFullYear()}-${String(e.getMonth() + 1).padStart(2, '0')}-${String(e.getDate()).padStart(2, '0')}` : null,
      });
      haptic.success();
      const col = store.collectionById(target);
      toast(t('toast.saved', { emoji: col?.emoji ?? '🏷️', name: col?.name ?? 'קופונים' }));
      router.back();
    } catch {
      toast(t('save.error'), { tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <ModalHeader title={t('add.coupon')} onClose={() => router.back()} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: space.lg }} keyboardShouldPersistTaps="handled">
          <Label>{t('coupon.store')}</Label>
          <Input value={store_} onChangeText={setStore} placeholder={t('coupon.store.placeholder')} autoFocus />
          <Label>{t('coupon.code')}</Label>
          <Input ltr value={code} onChangeText={(v) => setCode(v.toUpperCase())} placeholder="SALE20" autoCapitalize="characters" autoCorrect={false} style={{ fontFamily: 'Rubik_700Bold', letterSpacing: 1.5 }} />
          <Label>{t('coupon.discount')}</Label>
          <Input value={discount} onChangeText={setDiscount} placeholder={t('coupon.discount.placeholder')} />
          <Label>{t('coupon.expiry')}</Label>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button
              kind="secondary"
              small
              icon="calendar"
              title={expires ? `${expires.getDate()}.${expires.getMonth() + 1}.${expires.getFullYear()}` : t('coupon.expiry.pick')}
              onPress={() => setShowDate(!showDate)}
              style={{ flex: 1 }}
            />
            {expires ? <Button kind="ghost" small title={t('coupon.expiry.none')} onPress={() => setExpires(null)} /> : null}
          </View>
          {showDate ? (
            <DateTimePicker
              value={expires ?? new Date()}
              mode="date"
              display={Platform.OS === 'ios' ? 'inline' : 'default'}
              locale="he-IL"
              minimumDate={new Date(todayIso() + 'T00:00:00')}
              accentColor={c.primary}
              onChange={(e, d) => {
                if (Platform.OS !== 'ios') setShowDate(false);
                if (d && e.type !== 'dismissed') setExpires(d);
              }}
            />
          ) : null}
          <Label>{t('coupon.link')}</Label>
          <Input ltr value={link} onChangeText={setLink} placeholder="https://" keyboardType="url" autoCapitalize="none" autoCorrect={false} />
          {writable.length ? (
            <>
              <Label>{t('save.chooseCollection')}</Label>
              <CollectionChips collections={writable} selected={colId} onSelect={setColId} />
            </>
          ) : null}
        </ScrollView>
        <View style={{ padding: space.lg, paddingTop: space.sm }}>
          <Button title={t('action.save')} onPress={save} loading={saving} disabled={!store_.trim() || !code.trim()} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
