import { useCallback, useEffect, useRef, useState } from 'react';
import { getRecaptchaConfig } from '@/api/auth.api';

// State for the "I'm not a robot" checkbox. Whether it shows at all is decided
// by the backend (both reCAPTCHA keys configured), so the widget and the
// server-side check can never disagree. Pair with <RecaptchaField />.
export function useRecaptcha() {
  const [config, setConfig] = useState({ enabled: false, siteKey: null });
  const [token, setToken] = useState(null);
  const widgetRef = useRef(null);

  useEffect(() => {
    let active = true;
    getRecaptchaConfig()
      .then(({ data }) => { if (active) setConfig(data); })
      .catch(() => {}); // the backend still enforces the check on submit
    return () => { active = false; };
  }, []);

  // Tokens are single-use: call after every failed submit.
  const reset = useCallback(() => {
    widgetRef.current?.reset();
    setToken(null);
  }, []);

  return {
    enabled: config.enabled,
    siteKey: config.siteKey,
    token,
    setToken,
    widgetRef,
    reset,
    missing: config.enabled && !token,
  };
}
