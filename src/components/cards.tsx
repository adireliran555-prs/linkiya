import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { dirOf, expiryLabel, itemTitle, itemType, relativeDate } from '@/lib/format';
import { faviconUrl, type ItemType } from '@/lib/links';
import { countItems, t, type StringKey } from '@/lib/strings';
import type { Collection, Item } from '@/lib/supabase';
import { collectionColors, platformColors, radius, space, useTheme } from '@/lib/theme';
import { useToast } from './toast';
import { Avatar, Chip, haptic, Icon, ltrText, Press, Txt } from './ui';

const TYPE_EMOJI: Record<ItemType, string> = { instagram: '📸', facebook: '👥', tiktok: '🎵', youtube: '▶️', web: '🔗', coupon: '🏷️', note: '📝' };

export function ItemThumb({ item, size = 72 }: { item: Item; size?: number }) {
  const { c, isDark } = useTheme();
  const ty = itemType(item);
  if (item.image_url && ty !== 'coupon' && ty !== 'note') {
    return (
      <Image
        source={{ uri: item.image_url }}
        style={{ width: size, height: size, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}
        contentFit="cover"
        transition={200}
        recyclingKey={item.id}
      />
    );
  }
  const bg = ty === 'coupon' ? collectionColors('sun', isDark).tint : ty === 'note' ? collectionColors('lavender', isDark).tint : c.surfaceAlt;
  const fav = faviconUrl(item.url);
  return (
    <View style={{ width: size, height: size, borderRadius: radius.md, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      {ty === 'web' && fav ? (
        <Image source={{ uri: fav }} style={{ width: size * 0.4, height: size * 0.4, borderRadius: 6 }} />
      ) : (
        <Text style={{ fontSize: size * 0.4 }}>{TYPE_EMOJI[ty]}</Text>
      )}
    </View>
  );
}

function SiteLine({ item }: { item: Item }) {
  const { c } = useTheme();
  const ty = itemType(item);
  const label = ty === 'instagram' || ty === 'facebook' || ty === 'tiktok' || ty === 'youtube' ? t(`type.${ty}` as StringKey) : item.site_name || item.domain || '';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {ty !== 'web' ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: platformColors[ty] }} /> : faviconUrl(item.url) ? <Image source={{ uri: faviconUrl(item.url) }} style={{ width: 14, height: 14, borderRadius: 3 }} /> : null}
      <Txt v="footnote" color={c.textSecondary} numberOfLines={1} style={{ flexShrink: 1 }}>
        {label}
        {label ? ' · ' : ''}
        {relativeDate(item.shared_at ?? item.created_at)}
      </Txt>
    </View>
  );
}

export function CodePill({ code, size = 15, struck }: { code: string; size?: number; struck?: boolean }) {
  const { c } = useTheme();
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  return (
    <Press
      onPress={async () => {
        await Clipboard.setStringAsync(code);
        haptic.light();
        setCopied(true);
        toast(t('toast.codeCopied'));
        setTimeout(() => setCopied(false), 1500);
      }}
      accessibilityLabel={`${t('item.coupon.copy')} ${code}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: space.md,
        paddingVertical: 6,
        borderRadius: radius.sm,
        borderWidth: 1.5,
        borderStyle: 'dashed',
        borderColor: copied ? c.success : c.warning,
        backgroundColor: copied ? c.successSoft : c.surfaceAlt,
        alignSelf: 'flex-start',
        direction: 'ltr',
      }}>
      <Text
        style={[
          { fontFamily: 'Rubik_700Bold', fontSize: size, letterSpacing: 1.2, color: c.textPrimary, textDecorationLine: struck ? 'line-through' : 'none' },
          ltrText,
        ]}>
        {code}
      </Text>
      <Icon name={copied ? 'checkmark' : 'doc.on.doc'} size={size - 2} color={copied ? c.success : c.textSecondary} />
    </Press>
  );
}

export function ExpiryBadge({ expires_on }: { expires_on: string | null }) {
  const { c } = useTheme();
  const l = expiryLabel(expires_on);
  if (!l) return null;
  const bg = l.tone === 'danger' ? c.dangerSoft : l.tone === 'warning' ? c.warningSoft : c.surfaceAlt;
  const fg = l.tone === 'danger' ? c.danger : l.tone === 'warning' ? c.warning : c.textSecondary;
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.sm, backgroundColor: bg, alignSelf: 'flex-start' }}>
      <Txt v="caption" color={fg}>
        {l.text}
      </Txt>
    </View>
  );
}

export function ItemRow({ item, onPress, onLongPress, collection }: { item: Item; onPress: () => void; onLongPress?: () => void; collection?: Collection }) {
  const { c } = useTheme();
  const ty = itemType(item);
  const title = itemTitle(item);
  return (
    <Press onPress={onPress} onLongPress={onLongPress} delayLongPress={350} scale={0.98}>
      <View style={{ flexDirection: 'row', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm + 2, alignItems: 'center' }}>
        <ItemThumb item={item} />
        <View style={{ flex: 1, gap: 4 }}>
          <Txt v="headline" numberOfLines={2} style={{ writingDirection: dirOf(title) }}>
            {title || item.domain}
          </Txt>
          {ty === 'coupon' && item.coupon_code ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' }}>
              <CodePill code={item.coupon_code} size={13} struck={(expiryLabel(item.expires_on)?.tone ?? '') === 'danger'} />
              <ExpiryBadge expires_on={item.expires_on} />
            </View>
          ) : ty === 'note' ? (
            <Txt v="footnote" color={c.textSecondary} numberOfLines={1}>
              {item.note?.split('\n').slice(1).join(' ') || relativeDate(item.created_at)}
            </Txt>
          ) : (
            <SiteLine item={item} />
          )}
          {collection ? (
            <Txt v="caption" color={c.textTertiary} numberOfLines={1}>
              {collection.emoji} {collection.name}
            </Txt>
          ) : null}
        </View>
        {item.pinned ? <Icon name="pin.fill" size={14} color={c.pin} /> : null}
      </View>
    </Press>
  );
}

export function ItemCard({ item, onPress, onLongPress, width }: { item: Item; onPress: () => void; onLongPress?: () => void; width: number }) {
  const { c, shadow } = useTheme();
  const title = itemTitle(item);
  const ty = itemType(item);
  return (
    <Press onPress={onPress} onLongPress={onLongPress} delayLongPress={350} style={[{ width, backgroundColor: c.surface, borderRadius: radius.lg, overflow: 'hidden' }, shadow('card')]}>
      {item.image_url && ty !== 'coupon' && ty !== 'note' ? (
        <Image source={{ uri: item.image_url }} style={{ width, height: width * 0.68, backgroundColor: c.surfaceAlt }} contentFit="cover" transition={200} recyclingKey={item.id} />
      ) : (
        <View style={{ width, height: width * 0.68, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceAlt }}>
          <ItemThumb item={item} size={56} />
        </View>
      )}
      {item.pinned ? (
        <View style={{ position: 'absolute', top: 8, end: 8, backgroundColor: c.surface, borderRadius: 12, padding: 4 }}>
          <Icon name="pin.fill" size={12} color={c.pin} />
        </View>
      ) : null}
      <View style={{ padding: space.md, gap: 4 }}>
        <Txt v="callout" numberOfLines={2} style={{ writingDirection: dirOf(title), fontFamily: 'Rubik_600SemiBold' }}>
          {title || item.domain}
        </Txt>
        {ty === 'coupon' && item.coupon_code ? <CodePill code={item.coupon_code} size={12} /> : <SiteLine item={item} />}
      </View>
    </Press>
  );
}

export function CouponCard({ item, collection, onPress, onLongPress }: { item: Item; collection?: Collection; onPress: () => void; onLongPress?: () => void }) {
  const { c, shadow } = useTheme();
  const exp = expiryLabel(item.expires_on);
  const expired = exp?.tone === 'danger';
  const notch = { position: 'absolute' as const, width: 20, height: 20, borderRadius: 10, backgroundColor: c.bg, top: '50%' as const, marginTop: -10 };
  return (
    <Press onPress={onPress} onLongPress={onLongPress} delayLongPress={350} scale={0.98} style={{ marginHorizontal: space.lg, marginBottom: space.md }}>
      <View style={[{ backgroundColor: c.surface, borderRadius: radius.lg, padding: space.lg, minHeight: 104, opacity: expired ? 0.55 : 1 }, shadow('card')]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: space.sm }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt v="headline" numberOfLines={1}>
              {item.coupon_store || item.title || t('type.coupon')}
            </Txt>
            {item.description || item.note ? (
              <Txt v="footnote" color={c.textSecondary} numberOfLines={2}>
                {item.description || item.note}
              </Txt>
            ) : null}
          </View>
          <ExpiryBadge expires_on={item.expires_on} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.md }}>
          {item.coupon_code ? <CodePill code={item.coupon_code} size={17} struck={expired} /> : <View />}
          {collection ? (
            <Txt v="footnote" color={c.textTertiary} numberOfLines={1}>
              {collection.emoji} {collection.name}
            </Txt>
          ) : null}
        </View>
      </View>
      <View style={[notch, { start: -10 }]} />
      <View style={[notch, { end: -10 }]} />
    </Press>
  );
}

/** Up to 3 of the folder's newest link pictures as a mosaic; falls back to the emoji on its tint. */
export function FolderCover({ collection, images, width, height, rounded = radius.xl }: { collection: Collection; images: string[]; width: number; height: number; rounded?: number }) {
  const { isDark } = useTheme();
  const col = collectionColors(collection.color, isDark);
  const pics = images.slice(0, 3);
  const gap = 2;
  const box = { width, height, borderTopStartRadius: rounded, borderTopEndRadius: rounded, overflow: 'hidden' as const, backgroundColor: col.tint };
  if (!pics.length) {
    return (
      <View style={[box, { alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ fontSize: Math.min(width, height) * 0.42 }}>{collection.emoji}</Text>
      </View>
    );
  }
  const img = (uri: string, w: number, h: number) => <Image key={uri} source={{ uri }} style={{ width: w, height: h, backgroundColor: col.tint }} contentFit="cover" transition={200} />;
  return (
    <View style={[box, { flexDirection: 'row', gap }]}>
      {pics.length === 1
        ? img(pics[0], width, height)
        : pics.length === 2
          ? [img(pics[0], (width - gap) / 2, height), img(pics[1], (width - gap) / 2, height)]
          : [
              img(pics[0], (width * 2) / 3 - gap / 2, height),
              <View key="side" style={{ gap }}>
                {img(pics[1], width / 3 - gap / 2, (height - gap) / 2)}
                {img(pics[2], width / 3 - gap / 2, (height - gap) / 2)}
              </View>,
            ]}
    </View>
  );
}

function folderMeta(count: number, subfolders: number) {
  return subfolders ? `${countItems(count)} · ${t('folder.subCount', { n: subfolders })}` : countItems(count);
}

export function CollectionTile({
  collection,
  count,
  subfolders = 0,
  images = [],
  members,
  onPress,
  onLongPress,
  width,
}: {
  collection: Collection;
  count: number;
  subfolders?: number;
  images?: string[];
  members: string[];
  onPress: () => void;
  onLongPress?: () => void;
  width: number;
}) {
  const { isDark, c, shadow } = useTheme();
  const col = collectionColors(collection.color, isDark);
  const coverH = width * 0.62;
  return (
    <Press
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      accessibilityLabel={`${collection.name}, ${folderMeta(count, subfolders)}`}
      style={[{ width, borderRadius: radius.xl, backgroundColor: c.surface }, shadow('card')]}>
      <FolderCover collection={collection} images={images} width={width} height={coverH} />
      {/* emoji badge overlaps the cover's bottom edge (the cover already shows it when there are no pictures) */}
      <View style={{ position: 'absolute', top: coverH - 22, start: space.md, opacity: images.length ? 1 : 0 }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: col.tint, borderWidth: 3, borderColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 20 }}>{collection.emoji}</Text>
        </View>
      </View>
      {members.length > 1 ? (
        <View style={{ position: 'absolute', top: space.sm, end: space.sm, flexDirection: 'row' }}>
          {members.slice(0, 3).map((n, i) => (
            <View key={i} style={{ marginStart: i ? -10 : 0 }}>
              <Avatar name={n || '?'} size={24} ring={c.surface} />
            </View>
          ))}
        </View>
      ) : null}
      <View style={{ paddingHorizontal: space.md, paddingTop: space.xl, paddingBottom: space.md }}>
        <Txt v="headline" numberOfLines={1}>
          {collection.name}
        </Txt>
        <Txt v="footnote" color={c.textSecondary} numberOfLines={1}>
          {folderMeta(count, subfolders)}
        </Txt>
      </View>
      <View style={{ position: 'absolute', bottom: 0, start: 0, end: 0, height: 4, backgroundColor: col.solid, borderBottomStartRadius: radius.xl, borderBottomEndRadius: radius.xl }} />
    </Press>
  );
}

/** List-view row for a folder. */
export function CollectionRow({
  collection,
  count,
  subfolders = 0,
  images = [],
  members,
  onPress,
  onLongPress,
}: {
  collection: Collection;
  count: number;
  subfolders?: number;
  images?: string[];
  members: string[];
  onPress: () => void;
  onLongPress?: () => void;
}) {
  const { c } = useTheme();
  return (
    <Press onPress={onPress} onLongPress={onLongPress} delayLongPress={350} scale={0.98}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm }}>
        <View style={{ borderRadius: radius.md, overflow: 'hidden' }}>
          <FolderCover collection={collection} images={images} width={64} height={64} rounded={radius.md} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt v="headline" numberOfLines={1}>
            {collection.emoji} {collection.name}
          </Txt>
          <Txt v="footnote" color={c.textSecondary} numberOfLines={1}>
            {folderMeta(count, subfolders)}
            {members.length > 1 ? ` · ${t('collection.members', { members: members.length })}` : ''}
          </Txt>
        </View>
        <Icon name="chevron.forward" size={14} color={c.textTertiary} />
      </View>
    </Press>
  );
}

export function NewCollectionTile({ width, onPress, label }: { width: number; onPress: () => void; label?: string }) {
  const { c } = useTheme();
  return (
    <Press
      onPress={onPress}
      style={{
        width,
        height: width * 0.62 + 76,
        borderRadius: radius.xl,
        borderWidth: 2,
        borderStyle: 'dashed',
        borderColor: c.border,
        alignItems: 'center',
        justifyContent: 'center',
        gap: space.sm,
      }}>
      <Icon name="plus" size={26} color={c.textSecondary} />
      <Txt v="callout" color={c.textSecondary}>
        {label ?? t('home.newCollection')}
      </Txt>
    </Press>
  );
}

export function CollectionChips({
  collections,
  selected,
  onSelect,
  onNew,
}: {
  collections: Collection[];
  selected: string | null;
  onSelect: (id: string) => void;
  onNew?: () => void;
}) {
  const { isDark } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {collections.map((col) => {
        const cc = collectionColors(col.color, isDark);
        return <Chip key={col.id} emoji={col.emoji} label={col.name} bg={cc.tint} borderColor={cc.solid} selected={selected === col.id} onPress={() => onSelect(col.id)} />;
      })}
      {onNew ? <Chip emoji="＋" label={t('save.newCollection')} dashed bg="transparent" onPress={onNew} /> : null}
    </View>
  );
}

export const TYPE_ORDER: ItemType[] = ['instagram', 'facebook', 'tiktok', 'youtube', 'web', 'coupon', 'note'];

export function TypeFilters({ present, value, onChange }: { present: Set<ItemType>; value: ItemType | null; onChange: (v: ItemType | null) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg }}>
      <Chip label={t('filter.all')} selected={!value} onPress={() => onChange(null)} />
      {TYPE_ORDER.filter((k) => present.has(k)).map((k) => (
        <Chip key={k} label={t(`type.${k}` as StringKey)} dot={platformColors[k]} selected={value === k} onPress={() => onChange(value === k ? null : k)} />
      ))}
    </ScrollView>
  );
}

export function PreviewCard({ url, title, image, site, loading }: { url: string; title?: string; image?: string; site?: string; loading?: boolean }) {
  const { c, shadow } = useTheme();
  return (
    <View style={[{ flexDirection: 'row', gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: c.surface, alignItems: 'center' }, shadow('card')]}>
      {image ? (
        <Image source={{ uri: image }} style={{ width: 80, height: 80, borderRadius: radius.md, backgroundColor: c.surfaceAlt }} contentFit="cover" />
      ) : (
        <View style={{ width: 80, height: 80, borderRadius: radius.md, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
          {loading ? null : faviconUrl(url) ? <Image source={{ uri: faviconUrl(url) }} style={{ width: 32, height: 32, borderRadius: 6 }} /> : <Text style={{ fontSize: 30 }}>🔗</Text>}
        </View>
      )}
      <View style={{ flex: 1, gap: 4 }}>
        {loading ? (
          <>
            <View style={{ height: 14, borderRadius: 6, backgroundColor: c.surfaceAlt, width: '90%' }} />
            <View style={{ height: 14, borderRadius: 6, backgroundColor: c.surfaceAlt, width: '60%' }} />
          </>
        ) : (
          <Txt v="headline" numberOfLines={2} style={{ writingDirection: dirOf(title) }}>
            {title || site || url}
          </Txt>
        )}
        <Txt v="footnote" color={c.textSecondary} numberOfLines={1} style={ltrText}>
          {url.replace(/^https?:\/\/(www\.)?/, '')}
        </Txt>
      </View>
    </View>
  );
}
