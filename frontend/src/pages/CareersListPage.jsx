import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getCompanyCareers } from '@/api/careers.api';
import { getCareerTheme, pick, serifFont } from '@/features/careers/careers-theme';
import { timeAgo } from '@/features/careers/careers-i18n';
import { WRAP, PANEL, CHIP, BTN_GHOST } from '@/features/careers/careers-ui';
import { useCareerLocale } from '@/features/careers/hooks/use-career-locale';
import {
  CareerShell, CareerLoading, CareerError, LinkedInBanner,
} from '@/features/careers/components/CareerShell';

const FILTER = 'px-3 py-2.5 border border-[var(--c-line)] rounded-[10px] bg-white text-sm text-[var(--c-ink)] outline-none focus:border-[var(--c-accent)] focus:ring-2 focus:ring-[var(--c-focus)]';

export default function CareersListPage() {
  const { slug } = useParams();
  const theme = useMemo(() => getCareerTheme(slug), [slug]);
  const { locale, t } = useCareerLocale(theme);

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

  return (
    <CareerShell theme={theme} company={company} slug={slug} t={t}>
      <section className={`${WRAP} pt-11 pb-7`}>
        <h1 style={serifFont} className="text-[30px] sm:text-[40px] leading-[1.1] mb-2.5">
          {t.heroTitle} <em className="text-[var(--c-primary)]">{company.name}</em>
        </h1>
        <p className="text-[var(--c-muted)] max-w-[580px]">
          {intro && <>{intro} </>}
          {t.openRolesSentence(jobs.length)}
        </p>
        <LinkedInBanner t={t} className="mt-[18px]" />
      </section>

      <section className={WRAP} id="lowongan">
        <div className="flex flex-wrap gap-2.5 mt-[22px] mb-4">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className={`${FILTER} flex-1 min-w-[220px]`}
          />
          <select value={location} onChange={(e) => setLocation(e.target.value)} className={FILTER}>
            <option value="">{t.allLocations}</option>
            {locations.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
          <select value={workOption} onChange={(e) => setWorkOption(e.target.value)} className={FILTER}>
            <option value="">{t.allWorkTypes}</option>
            <option value="On-site">On-site</option>
            <option value="Hybrid">Hybrid</option>
            <option value="Remote">Remote</option>
          </select>
        </div>

        <div className="grid gap-3 pb-12">
          {filtered.length === 0 ? (
            <div className={`${PANEL} p-6 text-sm`}>{jobs.length === 0 ? t.noJobs : t.noMatch}</div>
          ) : filtered.map((job) => (
            <JobCard key={job.id} job={job} slug={slug} t={t} locale={locale} />
          ))}
        </div>
      </section>
    </CareerShell>
  );
}

function JobCard({ job, slug, t, locale }) {
  const navigate = useNavigate();
  const meta = [job.job_location, job.work_type, timeAgo(job.created_at, locale)].filter(Boolean);
  const open = () => navigate(`/careers/${slug}/jobs/${job.id}${window.location.search}`);

  return (
    <div
      role="link"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => { if (e.key === 'Enter') open(); }}
      className={`${PANEL} px-5 py-[18px] flex flex-col sm:flex-row items-start sm:items-center gap-4 cursor-pointer transition-all hover:border-[var(--c-accent)] hover:shadow-[0_4px_18px_rgba(10,110,92,0.08)]`}
    >
      <div className="min-w-0">
        <h3 className="m-0 mb-1 text-[17px] font-bold">{job.job_title}</h3>
        <div className="flex flex-wrap gap-2 text-[13px] text-[var(--c-muted)]">
          {meta.map((m, i) => (
            <span key={i} className="contents">
              {i > 0 && <span>·</span>}
              <span>{m}</span>
            </span>
          ))}
        </div>
      </div>
      <span className="hidden sm:block flex-1" />
      {job.work_option && <span className={CHIP}>{job.work_option}</span>}
      <button type="button" className={BTN_GHOST}>{t.viewDetail}</button>
    </div>
  );
}
