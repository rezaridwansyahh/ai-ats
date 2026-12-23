// Which app the user is in is derived from the URL, so refreshes and deep
// links always land in the right app. Smart Recruitment keeps its original
// un-prefixed URLs; newer apps live under their own prefix.

export const SMART_RECRUITMENT = 'smart-recruitment';

const APP_PREFIXES = [
  ['/people', 'people-hub'],
  ['/attendance', 'attendance-intelligence'],
  ['/ask-hr', 'ask-hr'],
];

// Pages that belong to the company rather than to one app. They open inside
// whichever app the user was last in.
const SHARED_PREFIXES = ['/settings', '/profile', '/user-guide'];

const matches = (pathname, prefix) => pathname === prefix || pathname.startsWith(prefix + '/');

// Returns the app code that owns `pathname`, or null for a shared page.
export function appCodeForPath(pathname) {
  for (const [prefix, code] of APP_PREFIXES) {
    if (matches(pathname, prefix)) return code;
  }
  if (SHARED_PREFIXES.some((prefix) => matches(pathname, prefix))) return null;
  return SMART_RECRUITMENT;
}

const APPS_KEY = 'apps';
const LAST_APP_KEY = 'lastApp';

export function getStoredApps() {
  try {
    const parsed = JSON.parse(localStorage.getItem(APPS_KEY) || 'null');
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function storeApps(apps) {
  if (Array.isArray(apps)) localStorage.setItem(APPS_KEY, JSON.stringify(apps));
  else localStorage.removeItem(APPS_KEY);
}

export const getLastApp = () => localStorage.getItem(LAST_APP_KEY);
export const setLastApp = (code) => localStorage.setItem(LAST_APP_KEY, code);

export const clearAppState = () => {
  localStorage.removeItem(APPS_KEY);
  localStorage.removeItem(LAST_APP_KEY);
};

export const isAppAccessible = (apps, code) => !!apps?.find((a) => a.code === code)?.accessible;

// Splits permission modules (each carrying `app_code`) into one group per
// app, in app order, plus a trailing "shared" group (app: null) for modules
// every app uses. Without app data every app is treated as granted so
// nothing becomes uneditable; names then fall back to `nameFor(code)`.
export function groupModulesByApp(modules, apps, nameFor = (code) => code) {
  const appList = apps?.length
    ? apps
    : [...new Set(modules.map((m) => m.app_code).filter(Boolean))].map((code) => ({
        code, name: nameFor(code), granted: true, status: 'active',
      }));

  const groups = appList
    .map((app) => ({ key: app.code, app, modules: modules.filter((m) => m.app_code === app.code) }))
    .filter((g) => g.modules.length > 0);

  const shared = modules.filter((m) => !m.app_code || !appList.some((a) => a.code === m.app_code));
  if (shared.length > 0) groups.push({ key: 'shared', app: null, modules: shared });
  return groups;
}

// Where to send a user right after login: straight into the app when they can
// only open one, otherwise to the picker.
export function landingPathFor(apps) {
  const accessible = (apps || []).filter((a) => a.accessible);
  return accessible.length === 1 ? accessible[0].base_path : '/apps';
}
