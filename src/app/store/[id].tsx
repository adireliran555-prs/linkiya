import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView } from 'react-native';

import { DealsPanel } from '@/components/deals';
import { SheetKAV, Txt } from '@/components/ui';
import { useStoreDeals } from '@/lib/deals';
import { space, useTheme } from '@/lib/theme';

export default function StoreScreen() {
  const { id, price } = useLocalSearchParams<{ id: string; price?: string }>();
  const { c } = useTheme();
  const deals = useStoreDeals({ storeId: id });
  return (
    <SheetKAV>
      <Stack.Screen options={{ title: deals.store?.name_he ?? '' }} />
      <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ padding: space.lg, paddingBottom: 80 }} keyboardShouldPersistTaps="handled">
        {deals.store ? (
          <Txt v="title1" style={{ marginBottom: space.lg }}>
            {deals.store.name_he}
          </Txt>
        ) : null}
        <DealsPanel deals={deals} initialPrice={price ? Number(price) : null} />
      </ScrollView>
    </SheetKAV>
  );
}
