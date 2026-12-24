// Branding for the public careers page. core_company has no brand columns
// yet, so tenants that need their own look get an entry here keyed by slug;
// everyone else gets the Myralix default.

const DEFAULT_THEME = {
  locale: 'en',
  logo: null,
  colors: {
    primary: '#0A6E5C',
    primaryDark: '#08584A',
    accent: '#14B8A6',
    soft: '#E6F2EF',
    ink: '#1A1A1F',
    body: '#3D3A33',
    muted: '#6E6A5E',
    bg: '#FAF9F5',
    line: '#E9E3D5',
    focus: '#B7E0D8',
    dropLine: '#C9DDD8',
    dropBg: '#FBFDFC',
    consentBg: '#FAF8F2',
    danger: '#C0392B',
  },
  // Hero intro paragraph; falls back to the company description.
  intro: null,
};

const THEMES = {
  // Bumilindo brand guidelines (2022): primary purple RGB 101/1/151 and the
  // "titik biru" blue RGB 72/88/236; neutrals follow the careers prototype.
  'cv-bumilindo': {
    locale: 'id',
    // Cropped from the brand guidelines PDF; served from frontend/public.
    logo: `${import.meta.env.BASE_URL}brand/bumilindo/logo.png`,
    colors: {
      primary: '#650197',
      primaryDark: '#4F0179',
      accent: '#4858EC',
      soft: '#F1EAF8',
      ink: '#1B2420',
      body: '#3D4742',
      muted: '#66706B',
      bg: '#F7F6FB',
      line: '#E6E2D8',
      focus: '#D9C7F0',
      dropLine: '#D3C7E3',
      dropBg: '#FCFBFE',
      consentBg: '#FAF8F2',
      danger: '#C0392B',
    },
    intro: {
      id: 'Bumi adalah tempat kita berpijak, Lindo berarti Love Indonesia. Kami membangun tim yang melayani pelanggan sebagai satu keluarga.',
      en: 'Bumi is the ground we stand on, Lindo means Love Indonesia. We build a team that serves customers as one family.',
    },
  },
};

export function getCareerTheme(slug) {
  const custom = THEMES[slug];
  if (!custom) return DEFAULT_THEME;
  return { ...DEFAULT_THEME, ...custom, colors: { ...DEFAULT_THEME.colors, ...custom.colors } };
}

// Exposes the palette as CSS variables so components can use
// `bg-[var(--c-primary)]` instead of hardcoding a tenant's hex values.
export function themeStyle(theme) {
  const c = theme.colors;
  return {
    '--c-primary': c.primary,
    '--c-primary-dark': c.primaryDark,
    '--c-accent': c.accent,
    '--c-soft': c.soft,
    '--c-ink': c.ink,
    '--c-body': c.body,
    '--c-muted': c.muted,
    '--c-bg': c.bg,
    '--c-line': c.line,
    '--c-focus': c.focus,
    '--c-drop-line': c.dropLine,
    '--c-drop-bg': c.dropBg,
    '--c-consent-bg': c.consentBg,
    '--c-danger': c.danger,
    fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
  };
}

export const serifFont = { fontFamily: "'Fraunces', Georgia, serif", fontWeight: 500 };

// Picks the right language from a { id, en } pair, or returns plain strings as-is.
export function pick(value, locale) {
  if (value == null) return null;
  if (typeof value === 'string') return value;
  return value[locale] ?? value.en ?? null;
}
