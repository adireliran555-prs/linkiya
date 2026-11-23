import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useToast } from '@/components/toast';
import { Button, Chip, haptic, Input, Label, ModalHeader, SheetKAV, Txt } from '@/components/ui';
import { useStore } from '@/lib/store';
import { t } from '@/lib/strings';
import { supabase } from '@/lib/supabase';
import { space, useTheme } from '@/lib/theme';

export default function NewBenefit() {
  const params = useLocalSearchParams<{ store?: string; storeName?: string; domain?: string }>();
  const { c } = useTheme();
  const { clubs, myClubs } = useStore();
  const toast = useToast();
  const [storeName, setStoreName] = useState(params.storeName ?? '');
  const [club, setClub] = useState<string | null>(null);
  const [kind, setKind] = useState<'percent' | 'amount'>('percent');
  const [value, setValue] = useState('');
  const [min, setMin] = useState('');
  const [channel, setChannel] = useState<'both' | 'online' | 'store'>('both');
  const [payWith, setPayWith] = useState(false);
  const [noStack, setNoStack] = useState(false);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  // Her clubs first; everything else is one tap away.
  const [showAll, setShowAll] = useState(myClubs.size === 0);
  const options = useMemo(() => (showAll ? clubs : clubs.filter((x) => myClubs.has(x.slug))), [clubs, myClubs, showAll]);
  const num = (s: string) => {
    const n = Number(s.replace(/[^\d.]/g, '')) || null;
    return n && kind === 'percent' ? Math.min(n, 100) : n;
  };

  const save = async () => {
    if (!club) return;
    setSaving(true);
    const { error } = await supabase.rpc('add_user_benefit', {
      p_club: club,
      p_store_name: storeName.trim(),
      p_store_id: params.store ?? null,
      p_kind: kind,
      p_value: num(value),
      p_min: num(min),
      p_channel: channel,
      p_pay_with: payWith,
      p_no_stacking: noStack,
      p_note: note.trim() || null,
      p_domain: params.domain || null,
    });
    setSaving(false);
    if (error) {
      toast(t('error.generic.title'), { tone: 'error' });
      return;
    }
    haptic.success();
    toast(t('userBenefit.saved'));
    router.back();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <ModalHeader title={t('userBenefit.title')} onClose={() => router.back()} />
      <SheetKAV>
        <ScrollView contentContainerStyle={{ padding: space.lg }} keyboardShouldPersistTaps="handled">
          <Txt v="footnote" color={c.textSecondary}>
            {t('userBenefit.subtitle')}
          </Txt>
          {!params.store ? (
            <>
              <Label>{t('userBenefit.store')}</Label>
              <Input value={storeName} onChangeText={setStoreName} placeholder={t('stores.placeholder')} autoFocus />
            </>
          ) : (
            <Txt v="title2" style={{ marginTop: space.lg }}>
              {params.storeName}
            </Txt>
          )}

          <Label>{t('userBenefit.club')}</Label>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {options.map((x) => (
              <Chip key={x.slug} label={x.name_he} dot={x.color ?? undefined} selected={club === x.slug} onPress={() => setClub(x.slug)} />
            ))}
            {!showAll ? <Chip label={t('userBenefit.otherClub')} dashed bg="transparent" onPress={() => setShowAll(true)} /> : null}
          </View>

          <Label>{t('userBenefit.discount')}</Label>
          <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
            <Input value={value} onChangeText={setValue} keyboardType="decimal-pad" placeholder={kind === 'percent' ? '10' : '50'} style={{ flex: 1, fontSize: 18 }} />
            <Chip label="%" selected={kind === 'percent'} onPress={() => setKind('percent')} />
            <Chip label="₪" selected={kind === 'amount'} onPress={() => setKind('amount')} />
          </View>

          <Label>{t('userBenefit.min')}</Label>
          <Input value={min} onChangeText={setMin} keyboardType="number-pad" placeholder={t('userBenefit.optional')} />

          <Label>{t('userBenefit.where')}</Label>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Chip label={t('filter.all')} selected={channel === 'both'} onPress={() => setChannel('both')} />
            <Chip label={t('deals.online')} selected={channel === 'online'} onPress={() => setChannel('online')} />
            <Chip label={t('deals.inStore')} selected={channel === 'store'} onPress={() => setChannel('store')} />
          </View>

          <View style={{ marginTop: space.xl, gap: space.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Txt v="body" style={{ flex: 1 }}>
                {t('userBenefit.payWith')}
              </Txt>
              <Switch value={payWith} onValueChange={setPayWith} trackColor={{ true: c.primary }} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Txt v="body" style={{ flex: 1 }}>
                {t('deals.noStacking')}
              </Txt>
              <Switch value={noStack} onValueChange={setNoStack} trackColor={{ true: c.primary }} />
            </View>
          </View>

          <Label>{t('item.note')}</Label>
          <Input value={note} onChangeText={setNote} placeholder={t('userBenefit.notePlaceholder')} multiline style={{ minHeight: 70, textAlignVertical: 'top' }} />
        </ScrollView>
        <View style={{ padding: space.lg, paddingTop: space.sm }}>
          <Button title={t('action.save')} onPress={save} loading={saving} disabled={!club || !num(value) || (!params.store && storeName.trim().length < 2)} />
        </View>
      </SheetKAV>
    </SafeAreaView>
  );
}
