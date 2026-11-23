import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { confirm } from '@/components/item-actions';
import { useToast } from '@/components/toast';
import { Avatar, EmojiCircle, Group, Row, Txt } from '@/components/ui';
import { useStore } from '@/lib/store';
import { countItems, t } from '@/lib/strings';
import { collectionColors, palette, space, useTheme, type PaletteKey } from '@/lib/theme';

export default function CollectionSettings() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c, isDark } = useTheme();
  const store = useStore();
  const toast = useToast();
  const col = store.collectionById(id);
  if (!col) return null;
  const role = store.myRole(id);
  const members = store.membersOf(id);
  const uid = store.session?.user.id;
  const count = store.itemsDeep(id).length; // deleting a folder deletes its subfolders too
  const cc = collectionColors(col.color, isDark);

  const remove = () =>
    role === 'owner'
      ? confirm(t('collection.delete.confirm.title', { name: col.name }), t('collection.delete.confirm.body', { count: countItems(count) }), t('action.delete'), async () => {
          try {
            await store.deleteCollection(id);
            router.dismissTo('/');
          } catch {
            toast(t('error.generic.title'), { tone: 'error' });
          }
        })
      : confirm(t('collection.leave.confirm.title', { name: col.name }), t('collection.leave.confirm.body'), t('collection.leave'), async () => {
          await store.leaveCollection(id).catch(() => toast(t('error.generic.title'), { tone: 'error' }));
          router.dismissTo('/');
        });

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingBottom: 60 }}>
      <Stack.Screen options={{ title: t('collection.settings') }} />
      <View style={{ alignItems: 'center', gap: space.sm, marginTop: space.lg }}>
        <EmojiCircle emoji={col.emoji} color={cc.solid} size={80} />
        <Txt v="title1">{col.name}</Txt>
        <Txt v="footnote" color={c.textSecondary}>
          {countItems(count)}
        </Txt>
      </View>

      {role !== 'viewer' ? (
        <Group title={t('collection.details')}>
          <Row icon="square.and.pencil" label={t('menu.edit')} value={palette[col.color as PaletteKey]?.name} onPress={() => router.push({ pathname: '/collection-edit', params: { id } })} last />
        </Group>
      ) : null}

      <Group title={t('settings.sharing')}>
        {role !== 'viewer' ? <Row icon="person.badge.plus" label={t('invite.title')} onPress={() => router.push({ pathname: '/invite/[id]', params: { id } })} /> : null}
        {members.map((m, i) => {
          const name = m.profile?.display_name || (m.user_id === uid ? m.profile?.email : null) || t('members.noName');
          const isMe = m.user_id === uid;
          const canRemove = role === 'owner' && !isMe;
          return (
            <Row
              key={m.user_id}
              label={`${name}${isMe ? ` ${t('members.you')}` : ''}`}
              value={t(`role.${m.role}`)}
              chevron={false}
              last={i === members.length - 1}
              right={<Avatar name={name} size={30} />}
              onPress={
                canRemove
                  ? () =>
                      confirm(t('members.remove.confirm', { name }), '', t('members.remove'), () =>
                        store.removeMember(id, m.user_id).catch(() => toast(t('error.generic.title'), { tone: 'error' })),
                      )
                  : undefined
              }
            />
          );
        })}
      </Group>

      <Group>
        <Row icon={role === 'owner' ? 'trash' : 'rectangle.portrait.and.arrow.right'} label={role === 'owner' ? t('collection.delete') : t('collection.leave')} danger onPress={remove} last />
      </Group>
    </ScrollView>
  );
}
