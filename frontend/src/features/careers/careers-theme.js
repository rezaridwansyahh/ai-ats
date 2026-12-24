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
    highlight: '#E5A93D',
  },
  // Optional per-tenant copy. Anything left null falls back to the company
  // record (description) or the generic i18n strings.
  heroTitle: null,
  intro: null,
  mission: null,
  values: [],
};

const THEMES = {
  // Bumilindo brand guidelines (2022): primary purple RGB 101/1/151, deep
  // purple RGB 85/5/136, "titik biru" blue RGB 72/88/236, yellow secondary.
  'cv-bumilindo': {
    locale: 'id',
    // Cropped from the brand guidelines PDF; served from frontend/public.
    logo: `${import.meta.env.BASE_URL}brand/bumilindo/logo.png`,
    colors: {
      primary: '#650197',
      primaryDark: '#550588',
      accent: '#4858EC',
      soft: '#F1EAF8',
      ink: '#1E1528',
      body: '#3F3848',
      muted: '#6B6478',
      bg: '#F7F6FB',
      line: '#E7E1EE',
      highlight: '#F6CE2E',
    },
    heroTitle: {
      id: 'Melayani dan menjadi berkat bersama',
      en: 'Serve and be a blessing with',
    },
    intro: {
      id: 'Bumi adalah tempat kita berpijak, Lindo berarti Love Indonesia. Kami membangun tim yang melayani pelanggan sebagai satu keluarga — temukan posisi yang sesuai dan kirim CV Anda langsung ke tim rekrutmen kami.',
      en: 'Bumi is the ground we stand on, Lindo means Love Indonesia. We build a team that serves customers as one family — find a role that fits and send your CV straight to our recruitment team.',
    },
    mission: {
      id: 'Melayani dan menjadi berkat buat masyarakat sekitar.',
      en: 'To serve and be a blessing to the communities around us.',
    },
    values: [
      { key: 'pray', title: 'Pray', desc: { id: 'Do our best, the rest is God.', en: 'Do our best, the rest is God.' } },
      { key: 'honest', title: 'Honest', desc: { id: 'Hubungan yang dibangun di atas kejujuran dan integritas.', en: 'Relationships built on honesty and integrity.' } },
      { key: 'detail', title: 'Detail', desc: { id: 'Teliti dalam setiap pekerjaan dan pelayanan.', en: 'Careful in every task and every service.' } },
      { key: 'speed', title: 'Speed', desc: { id: 'Cepat beradaptasi dengan perilaku konsumen yang terus berubah.', en: 'Quick to adapt as customer behaviour keeps changing.' } },
      { key: 'smart', title: 'Smart', desc: { id: 'Kreatif dan cerdas mencari cara kerja yang lebih baik.', en: 'Creative and smart about finding better ways to work.' } },
      { key: 'grow', title: 'Grow', desc: { id: 'Produktif dan terus bertumbuh bersama perusahaan.', en: 'Productive and always growing with the company.' } },
      { key: 'family', title: 'Family', desc: { id: 'Tim dan pelanggan adalah satu keluarga.', en: 'Team and customers are one family.' } },
    ],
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
    '--c-highlight': c.highlight,
    fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
  };
}

// Outfit stands in for the geometric display face most tenant brand books
// use (Bumilindo's Harabara Mais is not available as a web font).
export const displayFont = { fontFamily: "'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif" };

// Picks the right language from a { id, en } pair, or returns plain strings as-is.
export function pick(value, locale) {
  if (value == null) return null;
  if (typeof value === 'string') return value;
  return value[locale] ?? value.en ?? null;
}
