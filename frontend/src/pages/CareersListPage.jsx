import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Search, MapPin, Briefcase, Clock, ArrowRight } from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { getCompanyCareers } from '@/api/careers.api';
import { getCareerTheme, pick, displayFont } from '@/features/careers/careers-theme';
import { timeAgo } from '@/features/careers/careers-i18n';
import { useCareerLocale } from '@/features/careers/hooks/use-career-locale';
import {
  CareerShell, CareerLoading, CareerError, LinkedInBanner,
} from '@/features/careers/components/CareerShell';

export default function CareersListPage() {
  const { slug } = useParams();
  const theme = useMemo(() => getCareerTheme(slug), [slug]);
  const { locale, setLocale, t } = useCareerLocale(theme);

  const [company, setCompany] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('');
  const [workOption, setWorkOption] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const { data } = await getCompanyCareers(slug);
        if (cancelled) return;
        setCompany(data.company);
        setJobs(data.jobs || []);
      } catch (err) {
        if (!cancelled) setError(err.response?.status === 404 ? 'notFoundCompany' : 'loadError');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [slug]);

  const locations = useMemo(() => [...new Set(jobs.map((j) => j.job_location).filter(Boolean))], [jobs]);
  const workOptions = useMemo(() => [...new Set(jobs.map((j) => j.work_option).filter(Boolean))], [jobs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return jobs.filter((j) => {
      const matchesQuery = !q || `${j.job_title} ${j.job_location || ''}`.toLowerCase().includes(q);
      const matchesLocation = !location || j.job_location === location;
      const matchesOption = !workOption || j.work_option === workOption;
      return matchesQuery && matchesLocation && matchesOption;
    });
  }, [jobs, query, location, workOption]);

  if (loading) return <CareerLoading theme={theme} />;
  if (error) return <CareerError theme={theme} message={t[error]} />;

  const intro = pick(theme.intro, locale) || company.description;
  const heroTitle = pick(theme.heroTitle, locale) || t.heroTitle;
  const mission = pick(theme.mission, locale);

  return (
    <CareerShell theme={theme} company={company} slug={slug} t={t} locale={locale} onLocaleChange={setLocale}>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[var(--c-primary)] to-[var(--c-primary-dark)] text-white">
        <HeroDecor />
        <div className="relative max-w-[1080px] mx-auto px-5 pt-12 pb-20 sm:pt-16 sm:pb-24">
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-white/80 mb-4">
            <span className="h-2 w-2 rounded-sm bg-[var(--c-accent)]" /> {t.careers} · {company.name}
          </p>
          <h1 style={displayFont} className="text-[34px] sm:text-[46px] font-semibold leading-[1.08] max-w-[720px]">
            {heroTitle} <span className="text-[var(--c-highlight)]">{company.name}</span>
          </h1>
          {intro && <p className="mt-4 text-white/85 max-w-[620px]">{intro}</p>}
          <div className="mt-6 flex flex-wrap gap-2 text-sm">
            <HeroStat icon={<Briefcase className="h-3.5 w-3.5" />} label={t.openRoles(jobs.length)} />
            {locations.length > 0 && <HeroStat icon={<MapPin className="h-3.5 w-3.5" />} label={t.locationsCount(locations.length)} />}
          </div>
        </div>
      </section>

      {/* Filters overlap the hero edge */}
      <section className="max-w-[1080px] mx-auto px-5 -mt-8 relative z-10" id="lowongan">
        <div className="bg-white border border-[var(--c-line)] rounded-2xl shadow-[0_10px_30px_-12px_rgba(30,21,40,0.25)] p-3 flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--c-muted)]" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="pl-9 h-11 bg-white border-[var(--c-line)] rounded-xl"
            />
          </div>
          <Select value={location || 'all'} onValueChange={(v) => setLocation(v === 'all' ? '' : v)}>
            <SelectTrigger className="sm:w-[200px] !h-11 bg-white border-[var(--c-line)] rounded-xl"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t.allLocations}</SelectItem>
              {locations.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={workOption || 'all'} onValueChange={(v) => setWorkOption(v === 'all' ? '' : v)}>
            <SelectTrigger className="sm:w-[180px] !h-11 bg-white border-[var(--c-line)] rounded-xl"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t.allWorkTypes}</SelectItem>
              {workOptions.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="mt-4"><LinkedInBanner t={t} /></div>
      </section>

      {/* Job list */}
      <section className="max-w-[1080px] mx-auto px-5 pt-5 pb-12">
        <div className="grid gap-3">
          {filtered.length === 0 ? (
            <div className="bg-white border border-[var(--c-line)] rounded-2xl p-6 text-[var(--c-muted)] text-sm text-center">
              {jobs.length === 0 ? t.noJobs : t.noMatch}
            </div>
          ) : filtered.map((job) => (
            <JobCard key={job.id} job={job} slug={slug} t={t} locale={locale} />
          ))}
        </div>
      </section>

      {/* Mission & values — only for tenants whose theme provides them */}
      {(mission || theme.values.length > 0) && (
        <section className="bg-white border-t border-[var(--c-line)]">
          <div className="max-w-[1080px] mx-auto px-5 py-12 grid gap-8 md:grid-cols-[320px_1fr]">
            <div>
              {mission && (
                <>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--c-accent)] mb-2">{t.ourMission}</p>
                  <p style={displayFont} className="text-[26px] font-semibold leading-tight text-[var(--c-primary)]">{mission}</p>
                </>
              )}
            </div>
            {theme.values.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--c-accent)] mb-3">{t.ourValues}</p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {theme.values.map((v) => (
                    <div key={v.key} className="rounded-xl border border-[var(--c-line)] bg-[var(--c-bg)] p-4">
                      <div style={displayFont} className="font-semibold text-[var(--c-primary)] flex items-center gap-2">
                        <span className="h-2 w-2 rounded-sm bg-[var(--c-accent)]" />{v.title}
                      </div>
                      <p className="text-sm text-[var(--c-body)] mt-1">{pick(v.desc, locale)}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </CareerShell>
  );
}

function JobCard({ job, slug, t, locale }) {
  const posted = timeAgo(job.created_at, locale);
  return (
    <Link
      to={`/careers/${slug}/jobs/${job.id}${window.location.search}`}
      className="group bg-white border border-[var(--c-line)] hover:border-[var(--c-accent)] hover:shadow-[0_6px_22px_-10px_rgba(72,88,236,0.35)] rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 transition-all"
    >
      <div className="flex-1 min-w-0">
        <h3 style={displayFont} className="font-semibold text-[17px] text-[var(--c-ink)] group-hover:text-[var(--c-primary)] transition-colors">
          {job.job_title}
        </h3>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--c-muted)] mt-1">
          {job.job_location && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{job.job_location}</span>}
          {job.work_type && <span className="inline-flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" />{job.work_type}</span>}
          {posted && <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{posted}</span>}
        </div>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        {job.work_option && (
          <span className="bg-[var(--c-soft)] text-[var(--c-primary)] rounded-full px-3 py-0.5 text-xs font-semibold">{job.work_option}</span>
        )}
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--c-primary)]">
          {t.viewDetail} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}

function HeroStat({ icon, label }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 border border-white/20 px-3 py-1 font-medium">
      {icon} {label}
    </span>
  );
}

// Soft accent shapes echoing the brand mark's blue "candle" blocks.
function HeroDecor() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="absolute -right-16 -top-20 h-72 w-72 rounded-full bg-[var(--c-accent)] opacity-30 blur-3xl" />
      <div className="absolute right-10 bottom-10 hidden md:flex gap-3 opacity-80">
        <span className="h-16 w-6 rounded-t-xl rounded-b-sm bg-[var(--c-accent)]" />
        <span className="h-16 w-6 rounded-t-xl rounded-b-sm bg-[var(--c-accent)]" />
      </div>
    </div>
  );
}
