# AI Lab — Frontend (standalone prototype)

Standalone React + Vite app where People Hub and Attendance Intelligence screens were first built (karyawan, impor, scan dokumen, demografi, attendance, cuti, rekap). **It is not deployed**: `deploy.sh` does not build it. The production screens live in the portal frontend (`../../frontend`, routes `/people/*` and `/attendance/*`).

```bash
npm install
npm run dev        # http://localhost:5174 (strict port)
npm run dev:hub    # --mode dev → reads .env.dev (VITE_BASE, VITE_API_URL, VITE_LOGIN_URL)
```

It talks to the standalone AI Lab backend (`../backend`, `node app.js`), which uses its own database (`AI_LAB_DATABASE_URL`, schema in `../backend/src/db/setup.sql`). The production versions of these modules were ported to `backend/src/modules` (routes `/people-hub/*`, `/attendance-intelligence/*`, `/portal-leave`) and use the main database. The portal backend still mounts AI Lab's legacy `/employee` and `/employee-import` routers via `backend/src/shared/ai-lab.js`; the portal frontend no longer calls them.

When the app runs inside an iframe it drops its own layout (`EmbedLayout`).
