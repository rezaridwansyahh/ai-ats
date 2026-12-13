import recaptchaService from '../services/recaptcha.service.js';

// Rejects the request before the controller runs unless it carries a valid
// `recaptcha_token`. No-op while reCAPTCHA is not configured.
export default async function requireRecaptcha(req, res, next) {
  try {
    await recaptchaService.verifyOrThrow(req.body?.recaptcha_token);
  } catch (err) {
    return res.status(err.status || 500).json({ message: err.message });
  }
  return next();
}
