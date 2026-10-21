import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, EmptyState } from '@/components/ui';
import { t } from '@/lib/strings';
import { space, useTheme } from '@/lib/theme';

export default function NotFound() {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: 'center', padding: space.xl }}>
      <EmptyState emoji="🧭" title={t('notFound.title')}>
        <Button title={t('notFound.cta')} onPress={() => router.replace('/')} />
      </EmptyState>
    </View>
  );
}
