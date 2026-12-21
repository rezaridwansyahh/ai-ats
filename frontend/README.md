# Myralix Portal — Frontend

React 19 + Vite 7 + Tailwind 4 SPA for the Myralix portal (Smart Recruitment, People Hub, Attendance Intelligence, candidate portals and the Super Admin panel). Served under `/portal/`.

```bash
cp .env.example .env    # VITE_API_BASE_URL=http://localhost:3000
npm install
npm run dev             # http://localhost:5173/portal/login
npm run lint
npm run build           # dist/ → deployed to /var/www/html/portal by ../deploy.sh
```

The backend (`../backend`) must be running; `../dev.sh` starts both. Folder structure and coding patterns are in [CLAUDE.md](CLAUDE.md); setup of the whole repo is in [../README.md](../README.md).
