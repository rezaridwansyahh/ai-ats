import { useState } from 'react';
import { getStrings } from '../careers-i18n';

const STORAGE_KEY = 'careers_locale';

// The tenant theme picks the default language; a visitor's own choice wins
// and is remembered across the list → detail → apply pages.
export function useCareerLocale(theme) {
  const [locale, setLocaleState] = useState(() => {
    const param = new URLSearchParams(window.location.search).get('lang');
    if (param === 'id' || param === 'en') return param;
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'id' || saved === 'en' ? saved : theme.locale;
  });

  const setLocale = (l) => {
    localStorage.setItem(STORAGE_KEY, l);
    setLocaleState(l);
  };

  return { locale, setLocale, t: getStrings(locale) };
}
