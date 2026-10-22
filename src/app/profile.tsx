import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useToast } from '@/components/toast';
import { Avatar, Group, Input, ModalHeader, Row, Txt, ltrText } from '@/components/ui';
import { useStore } from '@/lib/store';
import { t } from '@/lib/strings';
import { space, useTheme } from '@/lib/theme';

export default function Profile() {
  const { c } = useTheme();
  const store = useStore();
  const toast = useToast();
  const [name, setName] = useState(store.me?.display_name ?? '');

  const saveName = () => {
    if (name.trim() !== (store.me?.display_name ?? '')) store.updateProfile(name.trim()).catch(() => toast(t('error.generic.title'), { tone: 'error' }));
  };

  const logout = () =>
    Alert.alert(t('settings.logout.confirm'), '', [
      { text: t('action.cancel'), style: 'cancel' },
      { text: t('action.logout'), style: 'destructive', onPress: () => store.signOut() },
    ]);

  const deleteAccount = () =>
    Alert.alert(t('settings.deleteAccount.confirm.title'), t('settings.deleteAccount.confirm.body'), [
      { text: t('action.cancel'), style: 'cancel' },
      {
        text: t('action.delete'),
        style: 'destructive',
        onPress: () =>
          Alert.alert(t('settings.deleteAccount.confirm.title'), '', [
            { text: t('action.cancel'), style: 'cancel' },
            { text: t('settings.deleteAccount'), style: 'destructive', onPress: () => store.deleteAccount().catch(() => toast(t('error.generic.title'), { tone: 'error' })) },
          ]),
      },
    ]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <ModalHeader title={t('profile.title')} onClose={() => router.back()} />
      <ScrollView contentContainerStyle={{ paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', gap: space.md, marginTop: space.lg, paddingHorizontal: space.xl }}>
          <Avatar name={name || store.me?.email || '?'} size={72} />
          <Input value={name} onChangeText={setName} onBlur={saveName} onSubmitEditing={saveName} placeholder={t('profile.name.placeholder')} style={{ alignSelf: 'stretch', textAlign: 'center', fontSize: 18 }} />
          <Txt v="footnote" color={c.textSecondary} style={ltrText}>
            {store.me?.email}
          </Txt>
        </View>
        <Group title={t('settings.actions')}>
          <Row icon="creditcard" label={t('settings.clubs')} onPress={() => router.push('/clubs')} />
          <Row icon="person.badge.plus" label={t('join.title')} onPress={() => router.push('/join')} />
          <Row icon="bubble.left.and.bubble.right" label={t('add.import')} onPress={() => router.push('/import')} />
          <Row icon="questionmark.circle" label={t('settings.howShare')} onPress={() => router.push('/how-share')} last />
        </Group>
        <Group>
          <Row icon="rectangle.portrait.and.arrow.right" label={t('settings.logout')} onPress={logout} chevron={false} />
          <Row icon="trash" label={t('settings.deleteAccount')} danger onPress={deleteAccount} last />
        </Group>
        <Txt v="footnote" color={c.textTertiary} center style={{ marginTop: space.xl }}>
          {t('app.name')} · {t('settings.version', { v: Constants.expoConfig?.version ?? '1.0.0' })}
          {Updates.updateId ? ` · ${Updates.updateId.slice(0, 8)}` : ''}
        </Txt>
      </ScrollView>
    </SafeAreaView>
  );
}
