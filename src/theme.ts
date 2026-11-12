// ============================================================
// src/theme.ts
// Budget Tool — Shared Design System
// ============================================================

export const Colors = {
  // ── Backgrounds ────────────────────────────────────────────
  bg:           '#07101f',  // deep navy
  bgAlt:        '#0a1628',  // slightly lighter for cards/modals
  surface:      '#0f1f35',  // primary card surface
  surface2:     '#162944',  // raised surface (input, pills)
  surface3:     '#1c3454',  // highlighted surface
  border:       '#1e3a5f',  // hairline borders
  borderMid:    '#2a4a73',  // visible borders

  // ── Text ───────────────────────────────────────────────────
  text:         '#e8f0fe',  // primary text
  textSub:      '#7a9cc8',  // secondary text
  textMuted:    '#3d6080',  // very muted / hints
  textDisabled: '#254060',

  // ── Accent (Indigo) ────────────────────────────────────────
  accent:       '#6366f1',
  accentLight:  '#818cf8',
  accentDark:   '#312e81',
  accentDim:    'rgba(99,102,241,0.12)',
  accentGlow:   'rgba(99,102,241,0.25)',

  // ── Income (Green) ─────────────────────────────────────────
  income:       '#10d97e',
  incomeMid:    '#059669',
  incomeDark:   '#064e3b',
  incomeDim:    'rgba(16,217,126,0.10)',
  incomeGlow:   'rgba(16,217,126,0.20)',

  // ── Expense (Coral Red) ────────────────────────────────────
  expense:      '#ff6b6b',
  expenseMid:   '#e53e3e',
  expenseDark:  '#7f1d1d',
  expenseDim:   'rgba(255,107,107,0.10)',
  expenseGlow:  'rgba(255,107,107,0.20)',

  // ── Semantic ───────────────────────────────────────────────
  positive:     '#10d97e',
  negative:     '#ff6b6b',
  warning:      '#f59e0b',
  info:         '#38bdf8',

  // ── Category colours ───────────────────────────────────────
  categories: {
    Food:          '#f97316',
    Transport:     '#3b82f6',
    Shopping:      '#a855f7',
    Entertainment: '#ec4899',
    Health:        '#22c55e',
    Utilities:     '#eab308',
    Education:     '#06b6d4',
    Finance:       '#38bdf8',
    Income:        '#10d97e',
    Uncategorized: '#4a6080',
  } as Record<string, string>,
};

// ── Typography ───────────────────────────────────────────────────
export const Typography = {
  xs:   { fontSize: 10, letterSpacing: 0.3 },
  sm:   { fontSize: 12, letterSpacing: 0.2 },
  base: { fontSize: 14, letterSpacing: 0.1 },
  md:   { fontSize: 16, letterSpacing: 0.0 },
  lg:   { fontSize: 20, letterSpacing: -0.3 },
  xl:   { fontSize: 28, letterSpacing: -0.5 },
  xxl:  { fontSize: 40, letterSpacing: -1.0 },

  mono: { fontFamily: 'monospace' },
} as const;

// ── Shadows / Elevation ──────────────────────────────────────────
export const Shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 4,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  accent: {
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 10,
  },
  income: {
    shadowColor: Colors.income,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  expense: {
    shadowColor: Colors.expense,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
} as const;

// ── Border Radius ────────────────────────────────────────────────
export const Radius = {
  sm:   8,
  md:   12,
  lg:   16,
  xl:   20,
  xxl:  28,
  full: 999,
} as const;

// ── Category helpers ─────────────────────────────────────────────
export const CATEGORY_ICONS: Record<string, string> = {
  Transport:     'truck',
  Food:          'coffee',
  Shopping:      'shopping-cart',
  Entertainment: 'film',
  Health:        'activity',
  Utilities:     'zap',
  Finance:       'briefcase',
  Income:        'dollar-sign',
  Education:     'book',
  Uncategorized: 'tag',
};

export function categoryColor(cat: string): string {
  return Colors.categories[cat] ?? Colors.categories.Uncategorized;
}

// ── Custom Category Presets ───────────────────────────────────────────────
export const ICON_PRESETS = [
  'coffee', 'truck', 'zap', 'film', 'dollar-sign', 'shopping-cart', 'activity', 'book', 'navigation', 
  'home', 'briefcase', 'grid', 'smile', 'heart', 'feather', 'gift', 'scissors', 'monitor', 'music', 
  'camera', 'smartphone', 'tag', 'star'
];

export const COLOR_PRESETS = [
  '#EF4444', // Red
  '#3B82F6', // Blue
  '#F59E0B', // Orange
  '#10B981', // Emerald
  '#A855F7', // Purple
  '#EC4899', // Pink
  '#06B6D4', // Cyan
  '#10D97E', // Mint Green
  '#6B7280', // Gray
  '#F43F5E', // Rose
  '#84CC16', // Lime
  '#14B8A6', // Teal
];

export const DEFAULT_CATEGORY_ICON = 'tag';
export const DEFAULT_CATEGORY_COLOR = '#6B7280';

// ── Avatar helpers ───────────────────────────────────────────────
const AVATAR_POOL = [
  '#3b82f6', '#8b5cf6', '#ec4899', '#f97316',
  '#22c55e', '#06b6d4', '#a855f7', '#eab308',
];

export function avatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_POOL[Math.abs(hash) % AVATAR_POOL.length];
}

export function getInitials(name: string): string {
  if (!name) return '?';
  const parts = name.trim().split(' ');
  return parts.length > 1
    ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    : parts[0][0].toUpperCase();
}

// ── Currency formatting ──────────────────────────────────────────
export function formatNGN(amount: number, abs = false): string {
  return new Intl.NumberFormat('en-NG', {
    style:                 'currency',
    currency:              'NGN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(abs ? Math.abs(amount) : amount);
}
