import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CollectionChips } from '@/components/cards';
import { useToast } from '@/components/toast';
import { SheetKAV, Button, haptic, Input, Label, ModalHeader } from '@/components/ui';
import { useStore } from '@/lib/store';
import { t } from '@/lib/strings';
import { space, useTheme } from '@/lib/theme';

export default function NewNote() {
  const params = useLocalSearchParams<{ collection?: string }>();
  const { c } = useTheme();
  const store = useStore();
  const toast = useToast();
  const writable = useMemo(() => store.collections.filter((x) => store.myRole(x.id) !== 'viewer'), [store]);
  const [picked, setColId] = useState<string | null>(null);
  const lastUsed = writable.find((x) => x.id === store.lastUsedCollection)?.id;
  const colId = picked ?? params.collection ?? lastUsed ?? writable[0]?.id ?? null;
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!colId) return;
    setSaving(true);
    try {
      await store.addItem({ collection_id: colId, kind: 'note', note: text.trim() });
      haptic.success();
      const col = store.collectionById(colId);
      toast(t('toast.saved', { emoji: col?.emoji ?? '', name: col?.name ?? '' }));
      router.back();
    } catch {
      toast(t('save.error'), { tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <ModalHeader title={t('note.title')} onClose={() => router.back()} />
      <SheetKAV>
        <ScrollView contentContainerStyle={{ padding: space.lg }} keyboardShouldPersistTaps="handled">
          <Input value={text} onChangeText={setText} placeholder={t('note.placeholder')} multiline autoFocus style={{ minHeight: 180, textAlignVertical: 'top' }} />
          <Label>{t('save.chooseCollection')}</Label>
          <CollectionChips collections={writable} selected={colId} onSelect={setColId} onNew={() => router.push({ pathname: '/collection-edit', params: { stay: '1' } })} />
        </ScrollView>
        <View style={{ padding: space.lg, paddingTop: space.sm }}>
          <Button title={t('action.save')} onPress={save} loading={saving} disabled={!text.trim() || !colId} />
        </View>
      </SheetKAV>
    </SafeAreaView>
  );
}
