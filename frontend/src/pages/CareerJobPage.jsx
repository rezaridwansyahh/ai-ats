import { useState, useEffect, useRef, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft, MapPin, Briefcase, Clock, Layers, UploadCloud, FileText, X, Check, AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import ReCAPTCHA from 'react-google-recaptcha';
import { getJobDetail, submitApplication, getRecaptchaConfig } from '@/api/careers.api';
import { getCareerTheme, displayFont } from '@/features/careers/careers-theme';
import { timeAgo } from '@/features/careers/careers-i18n';
import { useCareerLocale } from '@/features/careers/hooks/use-career-locale';
import {
  CareerShell, CareerLoading, CareerError, LinkedInBanner,
} from '@/features/careers/components/CareerShell';

const ALLOWED_EXT = /\.(pdf|docx?)$/i;
const MAX_SIZE = 10 * 1024 * 1024; // matches the shared upload middleware's real-world ceiling
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^(\+62|62|0)8\d{7,12}$/;

const primaryBtn = 'bg-[var(--c-primary)] hover:bg-[var(--c-primary-dark)] text-white rounded-xl font-semibold';
const fieldInput = 'h-11 rounded-xl border-[var(--c-line)] bg-white focus-visible:border-[var(--c-accent)] focus-visible:ring-[var(--c-accent)]/20';

export default function CareerJobPage() {
  const { slug, jobId } = useParams();
  const theme = useMemo(() => getCareerTheme(slug), [slug]);
  const { locale, setLocale, t } = useCareerLocale(theme);

  const [company, setCompany] = useState(null);
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [view, setView] = useState('detail'); // detail | apply | done
  const [reference, setReference] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const { data } = await getJobDetail(slug, jobId);
        if (cancelled) return;
        setCompany(data.company);
        setJob(data.job);
      } catch (err) {
        if (!cancelled) setError(err.response?.status === 404 ? 'notFoundJob' : 'loadError');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [slug, jobId]);

  const go = (next) => { setView(next); window.scrollTo(0, 0); };

  if (loading) return <CareerLoading theme={theme} />;
  if (error || !job) {
    return <CareerError theme={theme} message={t[error || 'notFoundJob']} backTo={`/careers/${slug}`} backLabel={t.backToAll} />;
  }

  const isOpen = job.status === 'Active';
  const listUrl = `/careers/${slug}${window.location.search}`;

  return (
    <CareerShell theme={theme} company={company} slug={slug} t={t} locale={locale} onLocaleChange={setLocale}>
      {view === 'detail' && <JobDetail job={job} isOpen={isOpen} listUrl={listUrl} t={t} locale={locale} onApply={() => go('apply')} />}
      {view === 'apply' && (
        <ApplyForm
          job={job}
          company={company}
          slug={slug}
          t={t}
          onBack={() => go('detail')}
          onDone={(ref) => { setReference(ref); go('done'); }}
        />
      )}
      {view === 'done' && <Done job={job} listUrl={listUrl} reference={reference} t={t} />}
    </CareerShell>
  );
}

function JobDetail({ job, isOpen, listUrl, t, locale, onApply }) {
  const posted = timeAgo(job.created_at, locale);
  const skills = toSkillList(job.required_skills);
  const pay = job.pay_min && job.pay_max
    ? `${job.currency || ''} ${formatNumber(job.pay_min, locale)} – ${formatNumber(job.pay_max, locale)}`.trim()
    : t.notDisclosed;

  return (
    <>
      <section className="bg-gradient-to-br from-[var(--c-primary)] to-[var(--c-primary-dark)] text-white">
        <div className="max-w-[1080px] mx-auto px-5 pt-6 pb-10">
          <Link to={listUrl} className="inline-flex items-center gap-1.5 text-white/80 text-sm hover:text-white">
            <ArrowLeft className="h-3.5 w-3.5" /> {t.backToAll}
          </Link>
          <h1 style={displayFont} className="text-[30px] sm:text-[38px] font-semibold leading-tight mt-5">{job.job_title}</h1>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-white/85 mt-3">
            {job.job_location && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" />{job.job_location}</span>}
            {job.work_option && <span className="inline-flex items-center gap-1.5"><Layers className="h-4 w-4" />{job.work_option}</span>}
            {job.work_type && <span className="inline-flex items-center gap-1.5"><Briefcase className="h-4 w-4" />{job.work_type}</span>}
            {posted && <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4" />{posted}</span>}
          </div>
        </div>
      </section>

      <div className="max-w-[1080px] mx-auto px-5 py-7 pb-24 md:pb-12">
        <div className="mb-4"><LinkedInBanner t={t} jobTitle={job.job_title} /></div>
        <div className="grid grid-cols-1 md:grid-cols-[1fr_320px] gap-6 items-start">
          <article className="bg-white border border-[var(--c-line)] rounded-2xl p-6 sm:p-7">
            {!isOpen && (
              <div className="bg-[var(--c-soft)] border border-[var(--c-line)] text-[var(--c-primary)] rounded-xl px-3.5 py-3 mb-5 text-sm font-medium">
                {t.closedNotice}
              </div>
            )}
            {job.job_desc && <Section title={t.aboutRole}>{job.job_desc}</Section>}
            {job.qualifications && <Section title={t.qualifications}>{job.qualifications}</Section>}
            {skills.length > 0 && (
              <div className="mt-7">
                <SectionTitle>{t.skills}</SectionTitle>
                <div className="flex flex-wrap gap-2">
                  {skills.map((s) => (
                    <span key={s} className="bg-[var(--c-soft)] text-[var(--c-primary)] rounded-full px-3 py-1 text-xs font-semibold">{s}</span>
                  ))}
                </div>
              </div>
            )}
          </article>

          <aside className="md:sticky md:top-20">
            <div className="bg-white border border-[var(--c-line)] rounded-2xl p-6">
              <Row label={t.location} value={job.job_location} />
              <Row label={t.workType} value={job.work_option} />
              <Row label={t.employment} value={job.work_type} />
              <Row label={t.seniority} value={job.seniority_level} />
              <Row label={t.pay} value={pay} last />
              <Button className={`w-full mt-5 h-11 ${primaryBtn}`} disabled={!isOpen} onClick={onApply}>
                {isOpen ? t.applyNow : t.closed}
              </Button>
              <p className="text-center text-xs text-[var(--c-muted)] mt-2">{t.applyHint}</p>
            </div>
          </aside>
        </div>
      </div>

      {/* Mobile: keep the apply action in reach while reading a long description */}
      {isOpen && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-20 bg-white border-t border-[var(--c-line)] p-3">
          <Button className={`w-full h-11 ${primaryBtn}`} onClick={onApply}>{t.applyNow}</Button>
        </div>
      )}
    </>
  );
}

function SectionTitle({ children }) {
  return (
    <h2 style={displayFont} className="flex items-center gap-2 font-semibold text-[18px] text-[var(--c-ink)] mb-2">
      <span className="h-2.5 w-2.5 rounded-sm bg-[var(--c-accent)]" />{children}
    </h2>
  );
}

function Section({ title, children }) {
  return (
    <div className="mt-7 first:mt-0">
      <SectionTitle>{title}</SectionTitle>
      <p className="text-[var(--c-body)] whitespace-pre-line">{children}</p>
    </div>
  );
}

function Row({ label, value, last }) {
  return (
    <div className={`flex justify-between gap-4 py-2.5 text-sm ${last ? '' : 'border-b border-dashed border-[var(--c-line)]'}`}>
      <span className="text-[var(--c-muted)]">{label}</span>
      <span className="text-[var(--c-ink)] font-medium text-right">{value || '—'}</span>
    </div>
  );
}

function ApplyForm({ job, company, slug, t, onBack, onDone }) {
  const [file, setFile] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [fields, setFields] = useState({ name: '', email: '', phone: '', city: '', linkedin_url: '', salary_expectation: '' });
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [recaptchaConfig, setRecaptchaConfig] = useState({ enabled: false, siteKey: null });
  const [recaptchaToken, setRecaptchaToken] = useState(null);
  const fileInput = useRef(null);
  const honeypotRef = useRef(null);
  const recaptchaRef = useRef(null);

  useEffect(() => {
    getRecaptchaConfig()
      .then(({ data }) => setRecaptchaConfig(data))
      .catch(() => setRecaptchaConfig({ enabled: false, siteKey: null })); // fail open — never block applying over a config-fetch hiccup
  }, []);

  const setField = (k, v) => setFields((f) => ({ ...f, [k]: v }));

  const pickFile = (f) => {
    if (!f) return;
    const ok = ALLOWED_EXT.test(f.name) && f.size <= MAX_SIZE;
    setFile(ok ? f : null);
    setErrors((e) => ({ ...e, cv: !ok }));
  };

  const validate = () => {
    const next = {
      cv: !file,
      name: fields.name.trim().length < 2,
      email: !EMAIL_RE.test(fields.email.trim()),
      phone: !PHONE_RE.test(fields.phone.trim().replace(/[\s-]/g, '')),
      consent: !consent,
      recaptcha: recaptchaConfig.enabled && !recaptchaToken,
    };
    setErrors(next);
    const firstBad = Object.keys(next).find((k) => next[k]);
    if (firstBad) document.getElementById(`f-${firstBad}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return !firstBad;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (honeypotRef.current?.value) return; // bot tripped the honeypot — fail silently
    if (!validate()) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      const params = new URLSearchParams(window.location.search);
      const formData = new FormData();
      formData.append('cv', file);
      formData.append('name', fields.name.trim());
      formData.append('email', fields.email.trim());
      formData.append('phone', fields.phone.trim());
      if (fields.city) formData.append('city', fields.city.trim());
      if (fields.linkedin_url) formData.append('linkedin_url', fields.linkedin_url.trim());
      if (fields.salary_expectation) formData.append('salary_expectation', fields.salary_expectation.trim());
      formData.append('source', params.get('src') === 'linkedin' ? 'linkedin' : 'career_site');
      if (recaptchaConfig.enabled) formData.append('recaptcha_token', recaptchaToken);

      const { data } = await submitApplication(slug, job.id, formData);
      onDone(data.reference);
    } catch (err) {
      setSubmitError(err.response?.data?.message || t.submitError);
      // A reCAPTCHA token is single-use — reset the widget so a retry (e.g.
      // after a different validation error) can get a fresh one.
      recaptchaRef.current?.reset();
      setRecaptchaToken(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[680px] mx-auto px-5 py-7 pb-14">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-[var(--c-muted)] text-sm mb-4 hover:text-[var(--c-ink)]">
        <ArrowLeft className="h-3.5 w-3.5" /> {t.backToJob}
      </button>
      <div className="mb-4"><LinkedInBanner t={t} jobTitle={job.job_title} /></div>

      <div className="bg-white border border-[var(--c-line)] rounded-2xl overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-[var(--c-primary)] to-[var(--c-accent)]" />
        <div className="p-6 sm:p-7">
          {job.job_location && (
            <span className="bg-[var(--c-soft)] text-[var(--c-primary)] rounded-full px-3 py-0.5 text-xs font-semibold">
              {company.name} · {job.job_location}
            </span>
          )}
          <h1 style={displayFont} className="text-[26px] font-semibold text-[var(--c-ink)] mt-3 mb-1">
            {t.applyTitle}: {job.job_title}
          </h1>
          <p className="text-xs text-[var(--c-muted)] mb-6">{t.requiredNote}</p>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* Honeypot — hidden from real users, bots that auto-fill every field trip it */}
            <input ref={honeypotRef} type="text" name="website" tabIndex={-1} autoComplete="off"
              style={{ position: 'absolute', left: '-9999px', width: 1, height: 1 }} aria-hidden="true" />

            <div id="f-cv">
              <FieldLabel required>{t.cvLabel}</FieldLabel>
              {!file ? (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInput.current?.click()}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') fileInput.current?.click(); }}
                  onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => { e.preventDefault(); setDragOver(false); pickFile(e.dataTransfer.files[0]); }}
                  className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
                    errors.cv
                      ? 'border-destructive bg-destructive/5'
                      : dragOver
                        ? 'bg-[var(--c-soft)] border-[var(--c-accent)]'
                        : 'bg-[var(--c-bg)] border-[var(--c-line)] hover:border-[var(--c-accent)]'
                  }`}
                >
                  <div className="h-10 w-10 rounded-full bg-[var(--c-soft)] grid place-items-center mx-auto mb-2">
                    <UploadCloud className="h-5 w-5 text-[var(--c-primary)]" />
                  </div>
                  <div className="font-semibold text-sm">{t.dropTitle}</div>
                  <div className="text-xs text-[var(--c-muted)] mt-0.5">{t.dropHint}</div>
                  <input ref={fileInput} type="file" accept=".pdf,.doc,.docx" hidden onChange={(e) => pickFile(e.target.files[0])} />
                </div>
              ) : (
                <div className="flex items-center gap-2.5 bg-[var(--c-soft)] rounded-xl px-3.5 py-3 text-sm">
                  <FileText className="h-4 w-4 text-[var(--c-primary)] shrink-0" />
                  <span className="flex-1 truncate">{file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB</span>
                  <button type="button" onClick={() => setFile(null)} className="text-[var(--c-muted)] hover:text-[var(--c-ink)]" aria-label={t.remove}>
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
              {errors.cv && <ErrorText>{t.cvError}</ErrorText>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field id="f-name" label={t.fullName} required error={errors.name && t.nameError}>
                <Input className={fieldInput} value={fields.name} onChange={(e) => setField('name', e.target.value)} autoComplete="name" />
              </Field>
              <Field id="f-email" label={t.email} required error={errors.email && t.emailError}>
                <Input className={fieldInput} type="email" value={fields.email} onChange={(e) => setField('email', e.target.value)} autoComplete="email" />
              </Field>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field id="f-phone" label={t.phone} required error={errors.phone && t.phoneError}>
                <Input className={fieldInput} value={fields.phone} onChange={(e) => setField('phone', e.target.value)} placeholder={t.phonePlaceholder} inputMode="tel" autoComplete="tel" />
              </Field>
              <Field label={t.city}>
                <Input className={fieldInput} value={fields.city} onChange={(e) => setField('city', e.target.value)} placeholder={t.cityPlaceholder} />
              </Field>
            </div>
            <Field label={t.linkedin} hint={t.linkedinHint}>
              <Input className={fieldInput} value={fields.linkedin_url} onChange={(e) => setField('linkedin_url', e.target.value)} placeholder="linkedin.com/in/…" />
            </Field>
            <Field label={t.salary}>
              <Input className={fieldInput} value={fields.salary_expectation} onChange={(e) => setField('salary_expectation', e.target.value)} placeholder={t.salaryPlaceholder} />
            </Field>

            <div id="f-consent">
              <label className={`flex gap-2.5 items-start bg-[var(--c-bg)] border rounded-xl p-3.5 text-[13.5px] text-[var(--c-body)] cursor-pointer ${errors.consent ? 'border-destructive' : 'border-[var(--c-line)]'}`}>
                <Checkbox checked={consent} onCheckedChange={(v) => setConsent(v === true)} className="mt-0.5 data-[state=checked]:bg-[var(--c-primary)] data-[state=checked]:border-[var(--c-primary)]" />
                <span>{t.consent(company.name)}</span>
              </label>
              {errors.consent && <ErrorText>{t.consentError}</ErrorText>}
            </div>

            {recaptchaConfig.enabled && (
              <div id="f-recaptcha">
                <ReCAPTCHA
                  ref={recaptchaRef}
                  sitekey={recaptchaConfig.siteKey}
                  onChange={setRecaptchaToken}
                  onExpired={() => setRecaptchaToken(null)}
                />
                {errors.recaptcha && <ErrorText>{t.recaptchaError}</ErrorText>}
              </div>
            )}

            {submitError && (
              <div className="flex items-center gap-2 bg-destructive/10 border border-destructive/30 text-destructive rounded-xl px-3.5 py-2.5 text-sm">
                <AlertTriangle className="h-4 w-4 shrink-0" /> {submitError}
              </div>
            )}

            <Button type="submit" disabled={submitting} className={`w-full h-12 text-[15px] ${primaryBtn}`}>
              {submitting ? t.submitting : t.submit}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

function FieldLabel({ children, required }) {
  return (
    <label className="block text-sm font-semibold text-[var(--c-ink)] mb-1.5">
      {children} {required && <span className="text-destructive">*</span>}
    </label>
  );
}

function ErrorText({ children }) {
  return <p className="text-xs text-destructive mt-1">{children}</p>;
}

function Field({ id, label, required, error, hint, children }) {
  return (
    <div id={id}>
      <FieldLabel required={required}>{label}</FieldLabel>
      {children}
      {hint && !error && <p className="text-xs text-[var(--c-muted)] mt-1">{hint}</p>}
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}

function Done({ job, listUrl, reference, t }) {
  return (
    <div className="max-w-[640px] mx-auto px-5 py-12">
      <div className="bg-white border border-[var(--c-line)] rounded-2xl p-8 sm:p-10 text-center">
        <div className="h-16 w-16 rounded-full bg-[var(--c-primary)] text-white grid place-items-center mx-auto mb-4 ring-8 ring-[var(--c-soft)]">
          <Check className="h-8 w-8" strokeWidth={3} />
        </div>
        <h1 style={displayFont} className="text-[28px] font-semibold text-[var(--c-ink)] mb-2">{t.doneTitle}</h1>
        <p className="text-[var(--c-body)]">{t.doneBody(job.job_title)}</p>
        {reference && (
          <div className="inline-flex flex-col items-center mt-5 rounded-xl bg-[var(--c-soft)] px-5 py-3">
            <span className="text-xs text-[var(--c-muted)]">{t.reference}</span>
            <span style={displayFont} className="text-lg font-semibold text-[var(--c-primary)] tracking-wide">{reference}</span>
          </div>
        )}
        <p className="text-xs text-[var(--c-muted)] mt-5">{t.doneHint}</p>
        <Link to={listUrl}>
          <Button variant="outline" className="mt-6 h-11 rounded-xl border-[var(--c-primary)] text-[var(--c-primary)] hover:bg-[var(--c-soft)] hover:text-[var(--c-primary)]">
            {t.seeOther}
          </Button>
        </Link>
      </div>
    </div>
  );
}

// required_skills is JSONB — accept plain strings or { name } objects.
function toSkillList(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((s) => (typeof s === 'string' ? s : s?.name)).filter(Boolean))];
}

function formatNumber(n, locale) {
  const num = Number(n);
  return Number.isFinite(num) ? num.toLocaleString(locale === 'id' ? 'id-ID' : 'en-US') : n;
}
