import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useToast } from '@/components/toast';
import { SheetKAV, Button, Chip, haptic, Icon, Input, Label, ModalHeader } from '@/components/ui';
import { useStore } from '@/lib/store';
import { t } from '@/lib/strings';
import { collectionColors, emojiChoices, palette, paletteKeys, radius, space, suggestStyle, useTheme, type PaletteKey } from '@/lib/theme';

export default function CollectionEdit() {
  const { id, stay, parent: parentParam } = useLocalSearchParams<{ id?: string; stay?: string; parent?: string }>();
  const { c, isDark } = useTheme();
  const store = useStore();
  const toast = useToast();
  const existing = id ? store.collectionById(id) : undefined;
  const [parent, setParent] = useState<string | null>(existing ? existing.parent_id ?? null : parentParam ?? null);
  // Possible parents: folders the user can edit, never the folder itself or its own subfolders.
  const blocked = existing ? store.descendantIds(existing.id) : new Set<string>();
  const parents = store.collections.filter((x) => !blocked.has(x.id) && store.myRole(x.id) !== 'viewer');
  const parentLabel = (x: (typeof parents)[number]) => store.pathOf(x.id).map((p) => p.name).join(' › ');
  const [name, setName] = useState(existing?.name ?? '');
  const [emoji, setEmoji] = useState(existing?.emoji ?? '🔖');
  const [color, setColor] = useState<PaletteKey>((existing?.color as PaletteKey) ?? paletteKeys[store.collections.length % paletteKeys.length]);
  const [touched, setTouched] = useState(!!existing);
  const [saving, setSaving] = useState(false);

  const onName = (v: string) => {
    setName(v);
    if (!touched) {
      const s = suggestStyle(v);
      if (s) {
        setEmoji(s.emoji);
        setColor(s.color);
      }
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      if (existing) {
        await store.updateCollection(existing.id, { name: name.trim(), emoji, color, ...(parent !== (existing.parent_id ?? null) ? { parent_id: parent } : {}) });
        router.back();
      } else {
        const col = await store.createCollection({ name: name.trim(), emoji, color, parent_id: parent });
        haptic.success();
        toast(t('toast.collectionCreated', { name: col.name }));
        if (stay) router.back();
        else router.replace({ pathname: '/collection/[id]', params: { id: col.id } });
      }
    } catch {
      toast(t('error.generic.title'), { tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const cc = collectionColors(color, isDark);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <ModalHeader title={existing ? t('collection.edit.title') : parentParam ? t('folder.newSub') : t('collection.new.title')} onClose={() => router.back()} />
      <SheetKAV>
        <ScrollView contentContainerStyle={{ padding: space.lg }} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: 'center', marginBottom: space.lg }}>
            <View style={{ width: 96, height: 96, borderRadius: radius.xl, backgroundColor: cc.tint, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 52 }}>{emoji}</Text>
            </View>
          </View>
          <Input value={name} onChangeText={onName} placeholder={t('collection.name.placeholder')} autoFocus={!existing} maxLength={60} style={{ fontSize: 18 }} />

          {parents.length ? (
            <>
              <Label>{t('folder.inside')}</Label>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                <Chip label={t('folder.root')} selected={!parent} onPress={() => setParent(null)} />
                {parents.map((x) => (
                  <Chip key={x.id} emoji={x.emoji} label={parentLabel(x)} selected={parent === x.id} onPress={() => setParent(x.id)} />
                ))}
              </View>
            </>
          ) : null}

          <Label>{t('collection.color')}</Label>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
            {paletteKeys.map((k) => (
              <Pressable
                key={k}
                accessibilityLabel={palette[k].name}
                accessibilityState={{ selected: color === k }}
                onPress={() => {
                  haptic.select();
                  setTouched(true);
                  setColor(k);
                }}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: palette[k].solid,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: color === k ? 3 : 0,
                  borderColor: c.textPrimary,
                }}>
                {color === k ? <Icon name="checkmark" size={16} color="#fff" weight="bold" /> : null}
              </Pressable>
            ))}
          </View>

          <Label>{t('collection.emoji')}</Label>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
            {emojiChoices.map((e) => (
              <Pressable
                key={e}
                onPress={() => {
                  haptic.select();
                  setTouched(true);
                  setEmoji(e);
                }}
                style={{ width: 46, height: 46, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: emoji === e ? cc.tint : 'transparent' }}>
                <Text style={{ fontSize: 26 }}>{e}</Text>
              </Pressable>
            ))}
            {/* Any emoji from the keyboard */}
            <Input
              value=""
              onChangeText={(v) => {
                const ch = [...v].slice(-1)[0];
                if (ch && /\p{Extended_Pictographic}/u.test(v)) {
                  setTouched(true);
                  setEmoji(v.trim());
                }
              }}
              placeholder="＋"
              style={{ width: 46, height: 46, minHeight: 46, paddingHorizontal: 0, textAlign: 'center', fontSize: 20 }}
            />
          </View>
        </ScrollView>
        <View style={{ padding: space.lg, paddingTop: space.sm }}>
          <Button title={existing ? t('action.saveChanges') : t('collection.create')} onPress={save} loading={saving} disabled={!name.trim()} />
        </View>
      </SheetKAV>
    </SafeAreaView>
  );
}
