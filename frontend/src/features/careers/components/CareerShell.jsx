import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { themeStyle } from '../careers-theme';
import { WRAP } from '../careers-ui';

// Scoped to the public careers page only — the staff app has its own font stack.
const FONT_HREF = 'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,600;1,9..144,500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap';

export function CareerShell({ theme, company, slug, t, children }) {
  // The uploaded company logo wins; the theme's bundled logo is the fallback.
  const logo = company?.logo_url || theme.logo;
  const listUrl = `/careers/${slug}${window.location.search}`;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--c-bg)] text-[var(--c-ink)] text-[15px] leading-[1.55]" style={themeStyle(theme)}>
      <link rel="stylesheet" href={FONT_HREF} />

      <header className="bg-white border-b border-[var(--c-line)]">
        <div className={`${WRAP} h-16 flex items-center gap-3`}>
          <Link to={listUrl} className="flex items-center gap-3 min-w-0">
            {logo ? (
              <img src={logo} alt={company?.name} className="h-10 w-auto max-w-[160px] object-contain" />
            ) : (
              <div className="h-[38px] w-[38px] rounded-[10px] bg-[var(--c-primary)] text-white grid place-items-center font-bold shrink-0">
                {company?.name?.charAt(0)}
              </div>
            )}
            <div className="font-bold leading-tight min-w-0">
              <span className="block truncate">{company?.name}</span>
              <small className="block font-medium text-xs text-[var(--c-muted)]">{t.careers}</small>
            </div>
          </Link>
          <span className="flex-1" />
          <Link to={listUrl} className="text-sm text-[var(--c-muted)] hover:text-[var(--c-ink)] shrink-0">{t.allOpenings}</Link>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-[var(--c-line)] bg-white text-[var(--c-muted)] text-[12.5px] py-[18px]">
        <div className={`${WRAP} flex gap-2.5 flex-wrap`}>
          <span>© {new Date().getFullYear()} {company?.name}</span>
          <span className="flex-1" />
          <span className="flex items-center gap-1.5">Powered by <b className="text-[var(--c-primary)]">Myralix</b></span>
        </div>
      </footer>
    </div>
  );
}

export function LinkedInBanner({ t, jobTitle, className = '' }) {
  const fromLinkedIn = new URLSearchParams(window.location.search).get('src') === 'linkedin';
  if (!fromLinkedIn) return null;
  return (
    <div className={`flex items-center gap-2.5 bg-[var(--c-soft)] border border-[var(--c-line)] text-[var(--c-ink)] rounded-[10px] px-3.5 py-2.5 text-sm ${className}`}>
      <span className="bg-[var(--c-accent)] text-white font-bold rounded px-1.5 text-xs shrink-0">in</span>
      <span>{t.linkedinBanner(jobTitle)}</span>
    </div>
  );
}

export function CareerLoading({ theme }) {
  return (
    <div className="min-h-screen bg-[var(--c-bg)]" style={themeStyle(theme)}>
      <div className="h-16 bg-white border-b border-[var(--c-line)]" />
      <div className={`${WRAP} space-y-3 pt-11`}>
        <Skeleton className="h-10 w-80" />
        <Skeleton className="h-5 w-full max-w-lg" />
        <Skeleton className="h-20 w-full mt-6" />
        <Skeleton className="h-20 w-full" />
      </div>
    </div>
  );
}

export function CareerError({ theme, message, backTo, backLabel }) {
  return (
    <div className="min-h-screen bg-[var(--c-bg)] flex flex-col items-center justify-center gap-3 text-center px-6" style={themeStyle(theme)}>
      <AlertTriangle className="h-10 w-10 text-[var(--c-primary)]" />
      <p className="text-[var(--c-ink)] font-medium">{message}</p>
      {backTo && <Link to={backTo} className="text-[var(--c-primary)] text-sm font-medium">← {backLabel}</Link>}
    </div>
  );
}
