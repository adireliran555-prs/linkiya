import * as Haptics from 'expo-haptics';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
  I18nManager,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { radius, space, type as typo, useTheme, type TypeToken } from '@/lib/theme';

export const haptic = {
  success: () => Platform.OS === 'ios' && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  error: () => Platform.OS === 'ios' && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
  light: () => Platform.OS === 'ios' && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  medium: () => Platform.OS === 'ios' && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
  select: () => Platform.OS === 'ios' && Haptics.selectionAsync(),
};

/** Visually-left alignment for LTR content (URLs, codes) — RN flips left/right under RTL. */
export const ltrText: TextStyle = { writingDirection: 'ltr', textAlign: I18nManager.isRTL ? 'right' : 'left' };

type TxtProps = TextProps & { v?: TypeToken; color?: string; center?: boolean };
export function Txt({ v = 'body', color, center, style, ...rest }: TxtProps) {
  const { c } = useTheme();
  return (
    <Text
      {...rest}
      maxFontSizeMultiplier={v === 'caption' || v === 'footnote' ? 1.4 : 1.8}
      style={[typo[v], { color: color ?? c.textPrimary, textAlign: center ? 'center' : undefined }, style]}
    />
  );
}

const FALLBACK: Record<string, string> = {
  house: '⌂', 'house.fill': '⌂', magnifyingglass: '⌕', tag: '🏷', 'tag.fill': '🏷', plus: '+', xmark: '✕',
  'chevron.backward': '›', 'chevron.forward': '‹', ellipsis: '⋯', 'person.2': '👥', 'person.2.fill': '👥',
  'square.and.arrow.up': '⇪', 'doc.on.doc': '⧉', pin: '📌', 'pin.fill': '📌', 'pin.slash': '📌', trash: '🗑',
  link: '🔗', 'note.text': '📝', 'folder.badge.plus': '＋', 'bubble.left.and.bubble.right': '💬', checkmark: '✓',
  'arrow.up.arrow.down': '⇅', 'arrow.clockwise': '↻', 'safari': '🧭', 'person.crop.circle': '👤', 'list.bullet': '☰',
  'square.grid.2x2': '▦', 'exclamationmark.triangle': '⚠︎', 'clipboard': '📋', 'square.and.pencil': '✎', 'person.badge.plus': '＋',
  'rectangle.portrait.and.arrow.right': '⇥', 'questionmark.circle': '?', 'arrow.right.arrow.left': '⇄', 'calendar': '📅', creditcard: '💳',
};

export function Icon({ name, size = 22, color, weight }: { name: string; size?: number; color?: string; weight?: SymbolViewProps['weight'] }) {
  const { c } = useTheme();
  const tint = color ?? c.textPrimary;
  return (
    <SymbolView
      name={name as SymbolViewProps['name']}
      size={size}
      tintColor={tint}
      weight={weight}
      fallback={<Text style={{ fontSize: size * 0.8, color: tint, width: size, textAlign: 'center' }}>{FALLBACK[name] ?? '•'}</Text>}
    />
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Pressable with spring scale feedback. */
export function Press({ children, style, scale = 0.97, onPressIn, onPressOut, ...rest }: PressableProps & { scale?: number; style?: StyleProp<ViewStyle> }) {
  const [v] = useState(() => new Animated.Value(1));
  return (
    <AnimatedPressable
      {...rest}
      style={[style, { transform: [{ scale: v }] }]}
      onPressIn={(e) => {
        Animated.spring(v, { toValue: scale, useNativeDriver: true, speed: 50, bounciness: 0 }).start();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        Animated.spring(v, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 6 }).start();
        onPressOut?.(e);
      }}>
      {children as ReactNode}
    </AnimatedPressable>
  );
}

/** KeyboardAvoidingView for modal sheets: iOS page sheets sit ~this far below the screen top. */
export function SheetKAV({ children }: { children: ReactNode }) {
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
      {children}
    </KeyboardAvoidingView>
  );
}

type BtnProps = {
  title: string;
  onPress?: () => void;
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: string;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
};
export function Button({ title, onPress, kind = 'primary', icon, loading, disabled, style, small }: BtnProps) {
  const { c } = useTheme();
  const bg = kind === 'primary' ? c.primary : kind === 'secondary' ? c.surfaceAlt : 'transparent';
  const fg = kind === 'primary' ? c.onPrimary : kind === 'danger' ? c.danger : kind === 'ghost' ? c.primary : c.textPrimary;
  return (
    <Press
      onPress={disabled || loading ? undefined : onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={[
        {
          height: small ? 40 : 52,
          borderRadius: radius.md,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: space.sm,
          paddingHorizontal: space.lg,
          opacity: disabled ? 0.45 : 1,
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={18} color={fg} /> : null}
          <Txt v="callout" color={fg} numberOfLines={1} style={{ fontFamily: 'Rubik_600SemiBold' }}>
            {title}
          </Txt>
        </>
      )}
    </Press>
  );
}

export function Input({ ltr, style, ...rest }: TextInputProps & { ltr?: boolean }) {
  const { c } = useTheme();
  return (
    <TextInput
      placeholderTextColor={c.textTertiary}
      selectionColor={c.primary}
      {...rest}
      style={[
        typo.body,
        {
          minHeight: 50,
          borderRadius: radius.md,
          backgroundColor: c.surfaceAlt,
          color: c.textPrimary,
          paddingHorizontal: space.lg,
          paddingVertical: space.md,
        },
        ltr ? ltrText : null,
        style,
      ]}
    />
  );
}

export function Label({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return (
    <Txt v="footnote" color={c.textSecondary} style={{ marginBottom: space.xs, marginTop: space.lg, fontFamily: 'Rubik_500Medium' }}>
      {children}
    </Txt>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  dot,
  bg,
  borderColor,
  emoji,
  dashed,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  dot?: string;
  bg?: string;
  borderColor?: string;
  emoji?: string;
  dashed?: boolean;
}) {
  const { c } = useTheme();
  return (
    <Press
      onPress={() => {
        haptic.select();
        onPress?.();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={{
        height: emoji ? 40 : 34,
        paddingHorizontal: space.md,
        borderRadius: radius.full,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: selected && !bg ? c.primarySoft : bg ?? c.surfaceAlt,
        borderWidth: selected || dashed ? 2 : 0,
        borderStyle: dashed ? 'dashed' : 'solid',
        borderColor: dashed ? c.border : borderColor ?? c.primary,
        maxWidth: '100%',
      }}>
      {dot ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot }} /> : null}
      {emoji ? <Text style={{ fontSize: 17 }}>{emoji}</Text> : null}
      <Txt v="callout" color={selected && !bg ? c.primary : c.textPrimary} numberOfLines={1} style={{ flexShrink: 1 }}>
        {label}
      </Txt>
      {selected && bg ? <Icon name="checkmark" size={14} color={borderColor ?? c.primary} weight="bold" /> : null}
    </Press>
  );
}

export function EmojiCircle({ emoji, color, size = 44 }: { emoji: string; color: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color + '26', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.52 }}>{emoji}</Text>
    </View>
  );
}

export function Avatar({ name, size = 36, ring }: { name: string; size?: number; ring?: string }) {
  const { c } = useTheme();
  const initial = (name.trim()[0] ?? '?').toUpperCase();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: c.primarySoft,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: ring ? 2 : 0,
        borderColor: ring,
      }}>
      <Txt v={size > 50 ? 'title1' : 'callout'} color={c.primary} style={{ fontFamily: 'Rubik_600SemiBold' }}>
        {initial}
      </Txt>
    </View>
  );
}

export function ModalHeader({ title, onClose, right }: { title?: string; onClose?: () => void; right?: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.sm }}>
      <View style={{ width: 84, alignItems: 'flex-start' }}>
        {onClose ? (
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="סגירה" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: c.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="xmark" size={13} color={c.textSecondary} weight="bold" />
            </View>
          </Pressable>
        ) : null}
      </View>
      <Txt v="title2" numberOfLines={1} style={{ flex: 1 }} center>
        {title ?? ''}
      </Txt>
      <View style={{ width: 84, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

export function EmptyState({ emoji, title, body, children }: { emoji: string; title: string; body?: string; children?: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingHorizontal: space.xxxl, paddingVertical: space.huge, gap: space.sm }}>
      <Text style={{ fontSize: 56, marginBottom: space.sm }}>{emoji}</Text>
      <Txt v="title2" center>
        {title}
      </Txt>
      {body ? (
        <Txt v="body" color={c.textSecondary} center>
          {body}
        </Txt>
      ) : null}
      {children ? <View style={{ marginTop: space.lg, gap: space.md, alignSelf: 'stretch' }}>{children}</View> : null}
    </View>
  );
}

export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const [v] = useState(() => new Animated.Value(0.5));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.5, duration: 600, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  return <Animated.View style={[{ backgroundColor: c.surfaceAlt, borderRadius: radius.md, opacity: v }, style]} />;
}

export function SectionTitle({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, marginTop: space.xxl, marginBottom: space.md }}>
      <Txt v="title2">{title}</Txt>
      {right}
    </View>
  );
}

/** iOS inset-grouped list section. */
export function Group({ title, children }: { title?: string; children: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ marginHorizontal: space.lg, marginTop: space.xxl }}>
      {title ? (
        <Txt v="footnote" color={c.textSecondary} style={{ marginBottom: space.sm, marginHorizontal: space.sm }}>
          {title}
        </Txt>
      ) : null}
      <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, overflow: 'hidden' }}>{children}</View>
    </View>
  );
}

export function Row({
  icon,
  label,
  value,
  onPress,
  danger,
  chevron = true,
  last,
  right,
}: {
  icon?: string;
  label: string;
  value?: string;
  onPress?: () => void;
  danger?: boolean;
  chevron?: boolean;
  last?: boolean;
  right?: ReactNode;
}) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ backgroundColor: pressed && onPress ? c.surfaceAlt : 'transparent' })}>
      <View style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg }}>
        {icon ? <Icon name={icon} size={20} color={danger ? c.danger : c.primary} /> : null}
        <Txt v="body" color={danger ? c.danger : c.textPrimary} style={{ flex: 1 }} numberOfLines={1}>
          {label}
        </Txt>
        {value ? (
          <Txt v="body" color={c.textSecondary} numberOfLines={1}>
            {value}
          </Txt>
        ) : null}
        {right}
        {onPress && chevron && !danger ? <Icon name="chevron.forward" size={14} color={c.textTertiary} weight="semibold" /> : null}
      </View>
      {!last ? <View style={{ height: 1, backgroundColor: c.border, marginStart: icon ? 48 : space.lg }} /> : null}
    </Pressable>
  );
}
