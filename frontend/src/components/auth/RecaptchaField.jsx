import ReCAPTCHA from "react-google-recaptcha"

export function RecaptchaField({ enabled, siteKey, widgetRef, onChange }) {
  if (!enabled) return null

  return (
    <ReCAPTCHA
      ref={widgetRef}
      sitekey={siteKey}
      onChange={onChange}
      onExpired={() => onChange(null)}
      onErrored={() => onChange(null)}
    />
  )
}
