import { useState, useEffect, useRef, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import ReCAPTCHA from 'react-google-recaptcha';
import { getJobDetail, submitApplication, getRecaptchaConfig } from '@/api/careers.api';
import { getCareerTheme, serifFont } from '@/features/careers/careers-theme';
import { WRAP, PANEL, CHIP, BTN, BTN_GHOST } from '@/features/careers/careers-ui';
import { useCareerLocale } from '@/features/careers/hooks/use-career-locale';
import {
  CareerShell, CareerLoading, CareerError, LinkedInBanner,
} from '@/features/careers/components/CareerShell';

const ALLOWED_EXT = /\.(pdf|docx?)$/i;
const MAX_SIZE = 10 * 1024 * 1024; // matches the shared upload middleware's real-world ceiling
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^(\+62|62|0)8\d{7,12}$/;

const BACK = 'bg-transparent border-0 p-0 mt-[22px] text-sm text-[var(--c-muted)] hover:text-[var(--c-ink)] cursor-pointer';
const INPUT = 'w-full px-3 py-[11px] border rounded-[10px] text-sm bg-white outline-none focus:border-[var(--c-accent)] focus:ring-2 focus:ring-[var(--c-focus)]';

export default function CareerJobPage() {
  const { slug, jobId } = useParams();
  const navigate = useNavigate();
  const theme = useMemo(() => getCareerTheme(slug), [slug]);
  const { t } = useCareerLocale(theme);

  const [company, setCompany] = useState(null);
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [view, setView] = useState('detail'); // detail | apply | done
  const [result, setResult] = useState(null);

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

  const listUrl = `/careers/${slug}${window.location.search}`;
  const go = (next) => { setView(next); window.scrollTo(0, 0); };

  if (loading) return <CareerLoading theme={theme} />;
  if (error || !job) {
    return <CareerError theme={theme} message={t[error || 'notFoundJob']} backTo={listUrl} backLabel={t.backToAll} />;
  }

  const isOpen = job.status === 'Active';

  return (
    <CareerShell theme={theme} company={company} slug={slug} t={t}>
      {view === 'detail' && (
        <JobDetail job={job} company={company} isOpen={isOpen} t={t}
          onBack={() => navigate(listUrl)} onApply={() => go('apply')} />
      )}
      {view === 'apply' && isOpen && (
        <ApplyForm job={job} company={company} slug={slug} t={t}
          onBack={() => go('detail')}
          onDone={(r) => { setResult(r); go('done'); }} />
      )}
      {view === 'done' && <Done job={job} result={result} t={t} onMore={() => navigate(listUrl)} />}
    </CareerShell>
  );
}

function Meta({ items }) {
  const list = items.filter(Boolean);
  return (
    <div className="flex flex-wrap gap-2 text-[13px] text-[var(--c-muted)]">
      {list.map((m, i) => (
        <span key={i} className="contents">
          {i > 0 && <span>·</span>}
          <span>{m}</span>
        </span>
      ))}
    </div>
  );
}

function JobDetail({ job, company, isOpen, t, onBack, onApply }) {
  const pay = job.pay_min && job.pay_max
    ? `${job.currency || ''} ${Number(job.pay_min).toLocaleString('id-ID')} – ${Number(job.pay_max).toLocaleString('id-ID')}`.trim()
    : t.notDisclosed;

  return (
    <div className={WRAP}>
      <button type="button" onClick={onBack} className={BACK}>← {t.backToAll}</button>
      <LinkedInBanner t={t} jobTitle={job.job_title} className="mt-[18px]" />
      <div className="grid grid-cols-1 md:grid-cols-[1fr_300px] gap-6 pt-7 pb-14 items-start">
        <div className={`${PANEL} p-6`}>
          {!isOpen && (
            <div className="bg-[var(--c-soft)] border border-[var(--c-line)] text-[var(--c-primary)] rounded-[10px] px-3.5 py-3 mb-3.5 text-sm">
              {t.closedNotice}
            </div>
          )}
          <span className={CHIP}>{company.name}</span>
          <h2 style={serifFont} className="text-[30px] leading-tight mt-1.5 mb-2.5">{job.job_title}</h2>
          <Meta items={[job.job_location, job.work_option, job.work_type, job.seniority_level]} />
          {job.job_desc && (
            <>
              <h4 className="mt-[22px] mb-1.5 text-[15px] font-bold">{t.aboutRole}</h4>
              <p className="whitespace-pre-line">{job.job_desc}</p>
            </>
          )}
          {job.qualifications && (
            <>
              <h4 className="mt-[22px] mb-1.5 text-[15px] font-bold">{t.qualifications}</h4>
              <p className="whitespace-pre-line">{job.qualifications}</p>
            </>
          )}
        </div>

        <aside>
          <div className={`${PANEL} p-6 md:sticky md:top-4`}>
            <Row label={t.location} value={job.job_location} />
            <Row label={t.workType} value={job.work_option} />
            <Row label={t.employment} value={job.work_type} />
            <Row label={t.pay} value={pay} />
            <div className="mt-4">
              <button type="button" className={`${BTN} w-full`} disabled={!isOpen} onClick={onApply}>
                {isOpen ? t.applyNow : t.closed}
              </button>
            </div>
            <p className="text-center text-[12.5px] text-[var(--c-muted)] mt-1">{t.applyHint}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-3 py-2 border-b border-dashed border-[var(--c-line)] text-sm">
      <span className="text-[var(--c-muted)]">{label}</span>
      <span className="text-right">{value || '—'}</span>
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
      onDone({ reference: data.reference, name: fields.name.trim(), email: fields.email.trim() });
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

  const inputCls = (bad) => `${INPUT} ${bad ? 'border-[var(--c-danger)]' : 'border-[var(--c-line)]'}`;

  return (
    <div className={`${WRAP} max-w-[680px]`}>
      <div className="pt-0 pb-[60px]">
        <button type="button" onClick={onBack} className={BACK}>← {t.backToJob}</button>
        <LinkedInBanner t={t} jobTitle={job.job_title} className="mt-[18px]" />

        <div className={`${PANEL} p-6 mt-4`}>
          <span className={CHIP}>{[company.name, job.job_location].filter(Boolean).join(' · ')}</span>
          <h2 style={serifFont} className="text-[26px] mt-2 mb-0.5">{t.applyTitle}: {job.job_title}</h2>
          <p className="text-[12.5px] text-[var(--c-muted)] m-0">
            {t.requiredNoteParts[0]}<span className="text-[var(--c-danger)]">*</span>{t.requiredNoteParts[1]}
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-[18px]">
            {/* Honeypot — hidden from real users, bots that auto-fill every field trip it */}
            <input ref={honeypotRef} type="text" name="website" tabIndex={-1} autoComplete="off"
              style={{ position: 'absolute', left: '-9999px', width: 1, height: 1 }} aria-hidden="true" />

            <Field id="f-cv" label={t.cvLabel} required error={errors.cv && t.cvError}>
              {!file ? (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInput.current?.click()}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') fileInput.current?.click(); }}
                  onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => { e.preventDefault(); setDragOver(false); pickFile(e.dataTransfer.files[0]); }}
                  className={`border-2 border-dashed rounded-xl p-[22px] text-center cursor-pointer ${
                    errors.cv
                      ? 'border-[var(--c-danger)] bg-[var(--c-drop-bg)]'
                      : dragOver
                        ? 'bg-[var(--c-soft)] border-[var(--c-accent)]'
                        : 'bg-[var(--c-drop-bg)] border-[var(--c-drop-line)]'
                  }`}
                >
                  <div className="font-semibold">{t.dropTitle}</div>
                  <div className="text-[12.5px] text-[var(--c-muted)] mt-1">{t.dropHint}</div>
                  <input ref={fileInput} type="file" accept=".pdf,.doc,.docx" hidden onChange={(e) => pickFile(e.target.files[0])} />
                </div>
              ) : (
                <div className="flex items-center gap-2.5 bg-[var(--c-soft)] rounded-[10px] px-3 py-2.5 mt-2 text-sm">
                  <span>📄</span>
                  <span className="truncate">{file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB</span>
                  <span className="flex-1" />
                  <button type="button" onClick={() => setFile(null)} className="bg-transparent border-0 text-[var(--c-muted)] cursor-pointer">{t.remove}</button>
                </div>
              )}
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field id="f-name" label={t.fullName} required error={errors.name && t.nameError}>
                <input className={inputCls(errors.name)} value={fields.name} onChange={(e) => setField('name', e.target.value)} autoComplete="name" />
              </Field>
              <Field id="f-email" label={t.email} required error={errors.email && t.emailError}>
                <input type="email" className={inputCls(errors.email)} value={fields.email} onChange={(e) => setField('email', e.target.value)} autoComplete="email" />
              </Field>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field id="f-phone" label={t.phone} required error={errors.phone && t.phoneError}>
                <input className={inputCls(errors.phone)} value={fields.phone} onChange={(e) => setField('phone', e.target.value)} placeholder={t.phonePlaceholder} inputMode="tel" autoComplete="tel" />
              </Field>
              <Field label={t.city}>
                <input className={inputCls(false)} value={fields.city} onChange={(e) => setField('city', e.target.value)} placeholder={t.cityPlaceholder} />
              </Field>
            </div>
            <Field label={t.linkedin} hint={t.linkedinHint}>
              <input className={inputCls(false)} value={fields.linkedin_url} onChange={(e) => setField('linkedin_url', e.target.value)} placeholder="linkedin.com/in/nama-anda" />
            </Field>
            <Field label={t.salary}>
              <input className={inputCls(false)} value={fields.salary_expectation} onChange={(e) => setField('salary_expectation', e.target.value)} placeholder={t.salaryPlaceholder} />
            </Field>

            <Field id="f-consent" error={errors.consent && t.consentError}>
              <label className={`flex gap-2.5 items-start text-[13.5px] text-[var(--c-body)] bg-[var(--c-consent-bg)] border rounded-[10px] p-3 cursor-pointer ${errors.consent ? 'border-[var(--c-danger)]' : 'border-[var(--c-line)]'}`}>
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-[3px] accent-[var(--c-primary)]" />
                <span>{t.consent(company.name)}</span>
              </label>
            </Field>

            {recaptchaConfig.enabled && (
              <Field id="f-recaptcha" error={errors.recaptcha && t.recaptchaError}>
                <ReCAPTCHA
                  ref={recaptchaRef}
                  sitekey={recaptchaConfig.siteKey}
                  onChange={setRecaptchaToken}
                  onExpired={() => setRecaptchaToken(null)}
                />
              </Field>
            )}

            {submitError && (
              <div className="mb-4 bg-[var(--c-consent-bg)] border border-[var(--c-danger)] text-[var(--c-danger)] rounded-[10px] px-3.5 py-2.5 text-sm">
                {submitError}
              </div>
            )}

            <button type="submit" disabled={submitting} className={`${BTN} w-full py-[13px]`}>
              {submitting ? t.submitting : t.submit}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function Field({ id, label, required, error, hint, children }) {
  return (
    <div id={id} className="mb-4">
      {label && (
        <label className="block font-semibold text-sm mb-1.5">
          {label} {required && <i className="not-italic text-[var(--c-danger)]">*</i>}
        </label>
      )}
      {children}
      {hint && !error && <div className="text-[12.5px] text-[var(--c-muted)] mt-1">{hint}</div>}
      {error && <div className="text-[12.5px] text-[var(--c-danger)] mt-1">{error}</div>}
    </div>
  );
}

function Done({ job, result, t, onMore }) {
  return (
    <div className={`${WRAP} max-w-[680px] pt-[22px] pb-[60px]`}>
      <div className={`${PANEL} text-center px-6 py-10`}>
        <div className="w-16 h-16 rounded-full bg-[var(--c-soft)] text-[var(--c-primary)] grid place-items-center mx-auto mb-3.5 text-[30px]">✓</div>
        <h2 style={serifFont} className="text-[28px] mb-2">{t.doneTitle}</h2>
        <p>
          {t.doneThanks} <b>{result?.name}</b>. {t.doneReceived(job.job_title)}
          <br />
          {t.doneConfirm} <b>{result?.email}</b>. {t.reference}: <b>{result?.reference}</b>.
        </p>
        <p className="text-[12.5px] text-[var(--c-muted)] mt-3">{t.doneHint}</p>
        <div className="flex gap-2.5 justify-center mt-4 flex-wrap">
          <button type="button" onClick={onMore} className={BTN_GHOST}>{t.seeOther}</button>
        </div>
      </div>
    </div>
  );
}
