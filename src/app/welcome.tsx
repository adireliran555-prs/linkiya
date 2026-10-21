import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Txt } from '@/components/ui';
import { t } from '@/lib/strings';
import { collectionColors, radius, space, useTheme } from '@/lib/theme';

function Tile({ emoji, color, rotate, offset }: { emoji: string; color: string; rotate: string; offset: number }) {
  const { isDark, shadow } = useTheme();
  const cc = collectionColors(color, isDark);
  return (
    <View
      style={[
        {
          position: 'absolute',
          width: 118,
          height: 118,
          borderRadius: radius.xl,
          backgroundColor: cc.tint,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ translateX: offset }, { rotate }],
        },
        shadow('raised'),
      ]}>
      <Text style={{ fontSize: 52 }}>{emoji}</Text>
    </View>
  );
}

export default function Welcome() {
  const { c } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg, paddingHorizontal: space.xxl }}>
      <View style={{ height: 260, alignItems: 'center', justifyContent: 'center', marginTop: space.huge }}>
        <Tile emoji="✈️" color="teal" rotate="10deg" offset={-84} />
        <Tile emoji="🛍️" color="rose" rotate="-8deg" offset={84} />
        <Tile emoji="🍲" color="tangerine" rotate="0deg" offset={0} />
      </View>
      <Txt v="display" center style={{ marginTop: space.xxxl }}>
        {t('onb.title')}
      </Txt>
      <Txt v="body" color={c.textSecondary} center style={{ marginTop: space.sm }}>
        {t('onb.subtitle')}
      </Txt>
      <View style={{ flex: 1 }} />
      <Button title={t('onb.cta')} onPress={() => router.push({ pathname: '/auth', params: { mode: 'signup' } })} />
      <Button kind="ghost" title={t('onb.haveAccount')} onPress={() => router.push({ pathname: '/auth', params: { mode: 'login' } })} style={{ marginTop: space.sm, marginBottom: space.lg }} />
    </SafeAreaView>
  );
}
