import { useEffect, useState, useRef } from "react"
import ReCAPTCHA from "react-google-recaptcha"
import { create, getRecaptchaConfig } from "@/api/landing.api.js"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { serif } from "./styles"

const selectClass = "rounded border border-[#CBD5E1] bg-white p-2.5 text-base font-normal"
const inputClass = "h-auto rounded border-[#CBD5E1] p-2.5 text-base"

function Field({ label, error, className = "", children }) {
  return (
    <Label className={`flex-col items-stretch gap-1 text-sm font-normal leading-normal ${className}`}>
      {label}
      {children}
      {error && <span className="text-xs font-medium text-[#E11D48]">{error}</span>}
    </Label>
  )
}

export default function DemoSection({ t, lang }) {
  const emptyForm = {
    name: "",
    email: "",
    company: "",
    size: t.employees[0].value,
    interest: t.interests[0].value,
    consent: false,
  }
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState(null)
  const [errorMessage, setErrorMessage] = useState("")
  const [loading, setLoading] = useState(false)
  const [captchaToken, setCaptchaToken] = useState(null)
  const [siteKey, setSiteKey] = useState(null)
  const captchaRef = useRef(null)

  useEffect(() => {
    let active = true
    getRecaptchaConfig()
      .then(({ data }) => { if (active) setSiteKey(data.siteKey) })
      .catch(() => {}) // the backend still enforces the check on submit
    return () => { active = false }
  }, [])

  const setField = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }))
    if (errors[field]) setErrors((prev) => { const n = { ...prev }; delete n[field]; return n })
  }

  const validate = () => {
    const e = {}
    if (!form.name.trim()) e.name = t.errors.name
    if (!form.email.trim()) e.email = t.errors.email
    else if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = t.errors.emailInvalid
    if (!form.company.trim()) e.company = t.errors.company
    if (!form.consent) e.consent = t.errors.consent
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setStatus(null)
    if (siteKey && !captchaToken) return
    if (!validate()) return

    setLoading(true)
    try {
      await create({
        name: form.name,
        email: form.email,
        company: form.company,
        company_size: form.size,
        interest: form.interest,
        consent: true,
        ...(captchaToken && { captcha_token: captchaToken }),
      })
      setStatus("success")
      setForm(emptyForm)
      setErrors({})
    } catch (err) {
      setStatus("error")
      setErrorMessage(err.response?.data?.message || t.errors.generic)
    } finally {
      captchaRef.current?.reset()
      setCaptchaToken(null)
      setLoading(false)
    }
  }

  return (
    <section id="demo" aria-labelledby="demo-h" className="bg-[#0A6E5C] text-white">
      <div className="mx-auto flex max-w-[1200px] flex-wrap gap-10 px-8 py-[72px]">
        <div className="min-w-0 flex-[1_1_400px]">
          <h2 id="demo-h" className={`${serif} mb-3 text-[34px] font-bold`}>{t.title}</h2>
          <p className="mb-4 text-[#F0FDFA]">{t.text}</p>
          <p className="text-[15px] text-[#CCFBF1]">{t.note}</p>
        </div>

        <form
          aria-label={t.formLabel}
          noValidate
          onSubmit={handleSubmit}
          className="grid min-w-0 flex-[1_1_480px] gap-3.5 rounded-2xl bg-white p-7 text-[#1E293B] md:grid-cols-2"
        >
          <Field label={t.name} error={errors.name}>
            <Input type="text" className={inputClass} value={form.name} onChange={(e) => setField("name", e.target.value)} />
          </Field>
          <Field label={t.email} error={errors.email}>
            <Input type="email" className={inputClass} value={form.email} onChange={(e) => setField("email", e.target.value)} />
          </Field>
          <Field label={t.company} error={errors.company}>
            <Input type="text" className={inputClass} value={form.company} onChange={(e) => setField("company", e.target.value)} />
          </Field>
          <Field label={t.size}>
            <select className={selectClass} value={form.size} onChange={(e) => setField("size", e.target.value)}>
              {t.employees.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Field>
          <Field label={t.interest} className="col-span-full">
            <select className={selectClass} value={form.interest} onChange={(e) => setField("interest", e.target.value)}>
              {t.interests.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Field>

          <div className="col-span-full">
            <div className="flex items-start gap-2 text-[13px]">
              <Checkbox
                id="consent"
                checked={form.consent}
                onCheckedChange={(v) => setField("consent", v === true)}
                className="mt-0.5"
              />
              <Label htmlFor="consent" className="block text-[13px] font-normal leading-normal">
                {t.consent.before}
                <a href={t.consent.to} target="_blank" rel="noopener noreferrer" className="text-[#0A6E5C] underline">
                  {t.consent.link}
                </a>
                {t.consent.after}
              </Label>
            </div>
            {errors.consent && <span className="mt-1 block text-xs font-medium text-[#E11D48]">{errors.consent}</span>}
          </div>

          {siteKey && (
            <div className="col-span-full flex justify-center">
              <ReCAPTCHA
                ref={captchaRef}
                sitekey={siteKey}
                hl={lang}
                onChange={setCaptchaToken}
                onExpired={() => setCaptchaToken(null)}
              />
            </div>
          )}

          {status === "success" && (
            <p role="status" className="col-span-full rounded-md bg-[#CCFBF1] px-3 py-2 text-sm font-semibold text-[#064E3B]">{t.success}</p>
          )}
          {status === "error" && (
            <p role="alert" className="col-span-full rounded-md bg-[#FFE4E6] px-3 py-2 text-sm font-semibold text-[#9F1239]">{errorMessage}</p>
          )}

          <Button
            type="submit"
            disabled={loading || (siteKey && !captchaToken)}
            className="col-span-full h-auto rounded-lg bg-[#F59E0B] py-3.5 text-base font-bold text-[#1E293B] hover:bg-[#D97706] disabled:opacity-50"
          >
            {loading ? t.sending : t.submit}
          </Button>
        </form>
      </div>
    </section>
  )
}