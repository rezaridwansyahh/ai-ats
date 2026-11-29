// Product version injected at build time from the repo-root package.json
// (see vite.config.js), plus the short commit of the build.
export const APP_VERSION = import.meta.env.VITE_APP_VERSION || '0.0.0';
export const APP_COMMIT = import.meta.env.VITE_APP_COMMIT || '';
