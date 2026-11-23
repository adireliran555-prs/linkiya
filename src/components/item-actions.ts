import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { ActionSheetIOS, Alert, Platform, Share } from 'react-native';

import { itemTitle } from '@/lib/format';
import { useStore } from '@/lib/store';
import { t } from '@/lib/strings';
import type { Item } from '@/lib/supabase';
import { useToast } from './toast';
import { haptic } from './ui';

type Option = { label: string; run: () => void; destructive?: boolean };

export function showMenu(title: string | undefined, options: Option[]) {
  haptic.medium();
  if (Platform.OS === 'ios') {
    const labels = [...options.map((o) => o.label), t('action.cancel')];
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: labels,
        cancelButtonIndex: labels.length - 1,
        destructiveButtonIndex: options.map((o, i) => (o.destructive ? i : -1)).filter((i) => i >= 0),
      },
      (i) => options[i]?.run(),
    );
  } else {
    Alert.alert(title ?? '', undefined, [...options.map((o) => ({ text: o.label, onPress: o.run, style: o.destructive ? ('destructive' as const) : ('default' as const) })), { text: t('action.cancel'), style: 'cancel' as const }]);
  }
}

export function confirm(title: string, body: string, okLabel: string, onOk: () => void) {
  Alert.alert(title, body, [
    { text: t('action.cancel'), style: 'cancel' },
    { text: okLabel, style: 'destructive', onPress: onOk },
  ]);
}

export async function shareItem(item: Item) {
  const title = itemTitle(item);
  const message =
    item.kind === 'coupon'
      ? `‏${item.coupon_store ?? ''} — ${t('coupon.code')}: ${item.coupon_code ?? ''}${item.url ? `\n${item.url}` : ''}`
      : item.kind === 'note'
        ? `‏${item.note ?? ''}`
        : `‏${t('share.item.message', { title, url: item.url ?? '' })}`;
  await Share.share(Platform.OS === 'ios' && item.url && item.kind === 'link' ? { message: `‏${title}`, url: item.url } : { message });
}

export function useItemActions() {
  const store = useStore();
  const toast = useToast();

  const remove = async (item: Item) => {
    try {
      const prev = await store.deleteItem(item.id);
      haptic.light();
      toast(t('toast.deleted'), { action: prev ? { label: t('action.cancel'), onPress: () => store.restoreItem(prev).catch(() => {}) } : undefined });
    } catch {
      toast(t('error.generic.title'), { tone: 'error' });
    }
  };

  const togglePin = async (item: Item) => {
    haptic.light();
    try {
      await store.updateItem(item.id, { pinned: !item.pinned });
      toast(item.pinned ? t('toast.unpinned') : t('toast.pinned'));
    } catch {
      toast(t('error.generic.title'), { tone: 'error' });
    }
  };

  const move = (item: Item) => {
    // Nested folders show their full path, so two folders with the same name can be told apart.
    const others = store.collections
      .filter((c) => c.id !== item.collection_id && store.myRole(c.id) !== 'viewer')
      .map((c) => ({ c, path: store.pathOf(c.id).map((p) => p.name).join(' › ') }))
      .sort((a, b) => a.path.localeCompare(b.path, 'he'));
    if (!others.length) {
      toast(t('item.moveNone'));
      return;
    }
    showMenu(
      t('item.moveTo'),
      others.map(({ c, path }) => ({
        label: `${c.emoji} ${path}`,
        run: async () => {
          try {
            await store.updateItem(item.id, { collection_id: c.id });
            toast(t('toast.moved', { name: c.name }));
          } catch {
            toast(t('error.generic.title'), { tone: 'error' });
          }
        },
      })),
    );
  };

  const copyLink = async (item: Item) => {
    const text = item.kind === 'coupon' ? item.coupon_code : item.kind === 'note' ? item.note : item.url ?? item.note;
    if (!text) return;
    await Clipboard.setStringAsync(text);
    haptic.light();
    toast(item.kind === 'coupon' ? t('toast.codeCopied') : item.kind === 'note' || !item.url ? t('toast.copied') : t('toast.linkCopied'));
  };

  const menu = (item: Item) => {
    const canEdit = store.myRole(item.collection_id) !== 'viewer';
    const opts: Option[] = [
      { label: t('item.share'), run: () => shareItem(item) },
      { label: item.kind === 'coupon' ? t('menu.copyCode') : item.kind === 'note' ? t('menu.copyText') : t('menu.copyLink'), run: () => copyLink(item) },
    ];
    if (canEdit) {
      opts.push(
        { label: item.pinned ? t('menu.unpin') : t('menu.pin'), run: () => togglePin(item) },
        { label: t('menu.move'), run: () => move(item) },
        { label: t('menu.delete'), destructive: true, run: () => remove(item) },
      );
    }
    showMenu(itemTitle(item).slice(0, 80), opts);
  };

  const open = (item: Item) => router.push({ pathname: '/item/[id]', params: { id: item.id } });

  return { menu, open, remove, togglePin, move, copyLink };
}
