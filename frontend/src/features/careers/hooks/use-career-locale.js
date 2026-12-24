import { getStrings } from '../careers-i18n';

// The tenant theme picks the language; `?lang=en|id` overrides it so a
// shared link can open the page in the other language.
export function useCareerLocale(theme) {
  const param = new URLSearchParams(window.location.search).get('lang');
  const locale = param === 'id' || param === 'en' ? param : theme.locale;
  return { locale, t: getStrings(locale) };
}
