import { useColorScheme } from 'react-native';

const light = {
  bg: '#FAF7F4',
  surface: '#FFFFFF',
  surfaceAlt: '#F2EDE8',
  border: '#E6DFD8',
  textPrimary: '#1F1B24',
  textSecondary: '#6B6470',
  textTertiary: '#9C95A0',
  primary: '#D6453D',
  primaryPressed: '#B8372F',
  primarySoft: '#FCE7E4',
  onPrimary: '#FFFFFF',
  success: '#1F9D63',
  successSoft: '#DDF5EA',
  warning: '#D98A00',
  warningSoft: '#FFF1D6',
  danger: '#C9302C',
  dangerSoft: '#FBE2E1',
  overlay: 'rgba(20,16,24,0.40)',
  pin: '#F5B400',
};

const dark: typeof light = {
  bg: '#141216',
  surface: '#1E1B21',
  surfaceAlt: '#29252C',
  border: '#38333C',
  textPrimary: '#F5F1EE',
  textSecondary: '#A8A1AC',
  textTertiary: '#77717B',
  primary: '#FF6B5E',
  primaryPressed: '#E85A4E',
  primarySoft: '#3A2220',
  onPrimary: '#1A0F0E',
  success: '#3DD68C',
  successSoft: '#1D3329',
  warning: '#FFB84D',
  warningSoft: '#3A2E19',
  danger: '#FF5C57',
  dangerSoft: '#3B2120',
  overlay: 'rgba(0,0,0,0.60)',
  pin: '#FFC93D',
};

export type Colors = typeof light;

export const palette = {
  coral: { name: 'אלמוג', tint: '#FDE4E1', tintDark: '#3B2321', solid: '#E5574F' },
  tangerine: { name: 'מנדרינה', tint: '#FEEBD9', tintDark: '#3B2A1C', solid: '#F08A24' },
  sun: { name: 'שמש', tint: '#FFF4CC', tintDark: '#3A3319', solid: '#E0B000' },
  olive: { name: 'זית', tint: '#ECF1D9', tintDark: '#2C3220', solid: '#7D9A2F' },
  mint: { name: 'מנטה', tint: '#DDF5EA', tintDark: '#1D3329', solid: '#2FA36F' },
  teal: { name: 'טורקיז', tint: '#D9F1F2', tintDark: '#1B3133', solid: '#1E9AA0' },
  sky: { name: 'שמיים', tint: '#DDEBFD', tintDark: '#1D2A3B', solid: '#3B82F6' },
  lavender: { name: 'לבנדר', tint: '#EAE3FB', tintDark: '#2A2439', solid: '#7C5CC4' },
  rose: { name: 'ורד', tint: '#FBE1EE', tintDark: '#3A2130', solid: '#D9468F' },
  stone: { name: 'אבן', tint: '#ECE8E4', tintDark: '#2B2826', solid: '#7A706A' },
} as const;

export type PaletteKey = keyof typeof palette;
export const paletteKeys = Object.keys(palette) as PaletteKey[];

export function collectionColors(key: string, isDark: boolean) {
  const p = palette[(key in palette ? key : 'lavender') as PaletteKey];
  return { tint: isDark ? p.tintDark : p.tint, solid: p.solid };
}

export const platformColors = {
  instagram: '#E1306C',
  facebook: '#1877F2',
  tiktok: '#111111',
  youtube: '#FF0000',
  web: '#6B6470',
  coupon: '#D98A00',
  note: '#7C5CC4',
};

export const fonts = {
  regular: 'Rubik_400Regular',
  medium: 'Rubik_500Medium',
  semibold: 'Rubik_600SemiBold',
  bold: 'Rubik_700Bold',
};

export const type = {
  display: { fontSize: 28, lineHeight: 34, fontFamily: fonts.bold },
  title1: { fontSize: 22, lineHeight: 28, fontFamily: fonts.bold },
  title2: { fontSize: 18, lineHeight: 24, fontFamily: fonts.semibold },
  headline: { fontSize: 16, lineHeight: 22, fontFamily: fonts.semibold },
  body: { fontSize: 16, lineHeight: 24, fontFamily: fonts.regular },
  callout: { fontSize: 15, lineHeight: 20, fontFamily: fonts.medium },
  footnote: { fontSize: 13, lineHeight: 18, fontFamily: fonts.regular },
  caption: { fontSize: 11, lineHeight: 14, fontFamily: fonts.medium },
  code: { fontSize: 20, lineHeight: 24, fontFamily: fonts.bold, letterSpacing: 1.5 },
} as const;

export type TypeToken = keyof typeof type;

export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 };
export const radius = { sm: 8, md: 12, lg: 16, xl: 24, full: 999 };

export function useTheme() {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const c = isDark ? dark : light;
  const shadow = (kind: 'card' | 'raised') =>
    isDark
      ? { borderWidth: 1, borderColor: c.border }
      : kind === 'card'
        ? { shadowColor: '#1F1B24', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 }
        : { shadowColor: '#1F1B24', shadowOpacity: 0.14, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 6 };
  return { c, isDark, shadow };
}

// Topic keyword → emoji + color, suggested while naming a collection.
const topics: { words: string[]; emoji: string; color: PaletteKey }[] = [
  { words: ['מתכונ', 'אוכל', 'בישול', 'אפייה', 'אפיה', 'עוגה', 'עוגות', 'ארוח'], emoji: '🍲', color: 'tangerine' },
  { words: ['קניות', 'שופינג', 'בגד', 'אופנה', 'שמלות', 'נעליים'], emoji: '🛍️', color: 'rose' },
  { words: ['קופון', 'הנחה', 'הנחות', 'מבצע', 'קודים'], emoji: '🏷️', color: 'sun' },
  { words: ['ילד', 'הורות', 'פעילויות', 'תינוק', 'גן'], emoji: '🧸', color: 'sky' },
  { words: ['בית', 'עיצוב', 'ניקיון', 'diy', 'סלון', 'מטבח'], emoji: '🏡', color: 'olive' },
  { words: ['טיול', 'חופש', 'נופש', 'טיסה', 'מלון', 'חול'], emoji: '✈️', color: 'teal' },
  { words: ['בריאות', 'כושר', 'ספורט', 'יוגה', 'דיאטה'], emoji: '🧘‍♀️', color: 'mint' },
  { words: ['יופי', 'טיפוח', 'איפור', 'שיער', 'ציפורניים'], emoji: '💄', color: 'coral' },
  { words: ['מתנ', 'יום הולדת', 'ימי הולדת', 'הפתעה'], emoji: '🎁', color: 'lavender' },
  { words: ['ספר', 'סדרה', 'סדרות', 'סרט'], emoji: '📚', color: 'stone' },
];

export function suggestStyle(name: string): { emoji: string; color: PaletteKey } | null {
  const n = name.trim().toLowerCase();
  if (!n) return null;
  const t = topics.find((x) => x.words.some((w) => n.includes(w)));
  return t ? { emoji: t.emoji, color: t.color } : null;
}

export const emojiChoices = [
  '🍲', '🧁', '🛍️', '🏷️', '🧸', '🏡', '✈️', '🧘‍♀️', '💄', '🎁', '📚', '🔖', '🌿', '🐶', '💡', '🎉', '🍷', '☕️',
  '💍', '👶', '🏖️', '🧺', '🪴', '📌', '💰', '🎨', '🎵', '🧠', '🥗', '🍰', '🛒', '👗', '👟', '🏠', '🧹', '🚗',
  '🗺️', '⛺️', '🎂', '📝', '❤️', '⭐️',
];
