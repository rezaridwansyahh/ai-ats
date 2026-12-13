import logger from '../utils/logger.js';

const VERIFY_URL = 'https://www.google.com/recaptcha/api/siteverify';
const VERIFY_TIMEOUT_MS = 5000;

// One shared platform-wide reCAPTCHA v2 (checkbox) pair: login, register and
// every company's career page live on the same domain, so a single Google
// registration covers all of them. Optional: unless both keys are set the
// feature is off and the forms work without it.
class RecaptchaService {
  isEnabled() {
    return !!(process.env.RECAPTCHA_SITE_KEY && process.env.RECAPTCHA_SECRET_KEY);
  }

  // Never returns the secret key, only whether the widget should render and
  // which public site key to render it with.
  getConfig() {
    const enabled = this.isEnabled();
    return { enabled, siteKey: enabled ? process.env.RECAPTCHA_SITE_KEY : null };
  }

  async verifyOrThrow(token) {
    if (!this.isEnabled()) return;
    if (!token || typeof token !== 'string') {
      throw { status: 400, message: "Please confirm you're not a robot." };
    }

    let data;
    try {
      const res = await fetch(VERIFY_URL, {
        method: 'POST',
        body: new URLSearchParams({ secret: process.env.RECAPTCHA_SECRET_KEY, response: token }),
        signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
      });
      data = await res.json();
    } catch (err) {
      logger.error(`reCAPTCHA verification unavailable: ${err.message}`);
      throw { status: 503, message: 'reCAPTCHA verification is unavailable. Please try again shortly.' };
    }

    if (!data.success) {
      logger.warn(`reCAPTCHA rejected: ${(data['error-codes'] || []).join(', ') || 'unknown'}`);
      throw { status: 400, message: 'reCAPTCHA verification failed. Please try again.' };
    }
  }
}

export default new RecaptchaService();
