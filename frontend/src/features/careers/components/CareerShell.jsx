import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { themeStyle, displayFont } from '../careers-theme';

// Scoped to the public careers page only — the staff app has its own font stack.
const FONT_HREF = 'https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap';

export function CareerShell({ theme, company, slug, t, locale, onLocaleChange, children }) {
  // The uploaded company logo wins; the theme's bundled logo is the fallback.
  const logo = company?.logo_url || theme.logo;
  return (
    <div className="min-h-screen flex flex-col bg-[var(--c-bg)] text-[var(--c-ink)] text-[15px] leading-relaxed" style={themeStyle(theme)}>
      <link rel="stylesheet" href={FONT_HREF} />

      <header className="bg-white/90 backdrop-blur border-b border-[var(--c-line)] sticky top-0 z-20">
        <div className="max-w-[1080px] mx-auto px-5 h-16 flex items-center gap-3">
          <Link to={`/careers/${slug}`} className="flex items-center gap-3 min-w-0">
            <CompanyMark company={company} logo={logo} />
            {logo ? (
              <span className="text-sm font-semibold text-[var(--c-muted)] border-l border-[var(--c-line)] pl-3">{t.careers}</span>
            ) : (
              <div className="min-w-0">
                <div className="font-bold truncate" style={displayFont}>{company?.name}</div>
                <div className="text-xs text-[var(--c-muted)] -mt-0.5">{t.careers}</div>
              </div>
            )}
          </Link>
          <span className="flex-1" />
          <Link to={`/careers/${slug}`} className="hidden sm:inline text-sm text-[var(--c-muted)] hover:text-[var(--c-primary)]">
            {t.allOpenings}
          </Link>
          <LocaleToggle locale={locale} onChange={onLocaleChange} />
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-[var(--c-line)] bg-white text-[var(--c-muted)] text-xs py-5">
        <div className="max-w-[1080px] mx-auto px-5 flex items-center justify-between flex-wrap gap-2">
          <span>
            © {new Date().getFullYear()} {company?.name}
            {company?.website && (
              <>
                {' · '}
                <a href={normalizeUrl(company.website)} target="_blank" rel="noreferrer" className="hover:text-[var(--c-primary)]">
                  {company.website.replace(/^https?:\/\//, '')}
                </a>
              </>
            )}
          </span>
          <span>{t.poweredBy} <b className="text-[var(--c-primary)]">Myralix</b></span>
        </div>
      </footer>
    </div>
  );
}

function CompanyMark({ company, logo }) {
  if (logo) {
    return <img src={logo} alt={company?.name} className="h-9 w-auto max-w-[150px] object-contain" />;
  }
  return (
    <div className="relative h-10 w-10 rounded-xl bg-[var(--c-primary)] text-white grid place-items-center font-bold shrink-0" style={displayFont}>
      {company?.name?.charAt(0)}
      <span className="absolute -top-1 -left-1 h-3 w-3 rounded-sm bg-[var(--c-accent)]" />
    </div>
  );
}

function LocaleToggle({ locale, onChange }) {
  return (
    <div className="flex rounded-lg border border-[var(--c-line)] p-0.5 text-xs font-semibold shrink-0">
      {['id', 'en'].map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => onChange(l)}
          className={`px-2 py-1 rounded-md uppercase transition-colors ${
            locale === l ? 'bg-[var(--c-primary)] text-white' : 'text-[var(--c-muted)] hover:text-[var(--c-ink)]'
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

export function LinkedInBanner({ t, jobTitle }) {
  const fromLinkedIn = new URLSearchParams(window.location.search).get('src') === 'linkedin';
  if (!fromLinkedIn) return null;
  return (
    <div className="flex items-center gap-2.5 bg-[var(--c-soft)] border border-[var(--c-line)] text-[var(--c-ink)] rounded-xl px-3.5 py-2.5 text-sm">
      <span className="bg-[var(--c-accent)] text-white font-bold rounded px-1.5 text-xs shrink-0">in</span>
      <span>{t.linkedinBanner(jobTitle)}</span>
    </div>
  );
}

export function CareerLoading({ theme }) {
  return (
    <div className="min-h-screen bg-[var(--c-bg)]" style={themeStyle(theme)}>
      <div className="h-56 bg-[var(--c-primary)] opacity-90" />
      <div className="max-w-[1080px] mx-auto px-5 space-y-3 -mt-8">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    </div>
  );
}

export function CareerError({ theme, message, backTo, backLabel }) {
  return (
    <div className="min-h-screen bg-[var(--c-bg)] flex flex-col items-center justify-center gap-3 text-center px-6" style={themeStyle(theme)}>
      <AlertTriangle className="h-10 w-10 text-[var(--c-highlight)]" />
      <p className="text-[var(--c-ink)] font-medium">{message}</p>
      {backTo && <Link to={backTo} className="text-[var(--c-primary)] text-sm font-medium">← {backLabel}</Link>}
    </div>
  );
}

function normalizeUrl(url) {
  return /^https?:\/\//.test(url) ? url : `https://${url}`;
}
