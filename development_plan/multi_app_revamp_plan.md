# Rencana Revamp Multi-App

Tujuan: mengubah Myralix dari satu app (ATS) menjadi platform dengan beberapa app dalam satu akun:

| Kode | Nama | Status | Base path |
|------|------|--------|-----------|
| `smart-recruitment` | Smart Recruitment | Aktif (app yang sudah ada) | `/dashboard` (URL lama tidak berubah) |
| `people-hub` | People Hub | Coming soon | `/people` |
| `attendance-intelligence` | Attendance Intelligence | Coming soon | `/attendance` |

People Hub dan Attendance Intelligence sedang diinkubasi di `ai_lab/`. Rencana ini hanya membangun **fondasi multi-app** dan halaman **coming soon** untuk kedua app tersebut. Port kode `ai_lab` dibuat sebagai rencana terpisah.

## Keputusan

| Topik | Keputusan |
|-------|-----------|
| Struktur kode | Satu backend, satu frontend, satu DB. App adalah pengelompokan module. |
| Level akses | Company + role. Superadmin memberi app ke company, lalu role menentukan siapa di company itu yang bisa masuk. |
| Role → app | Lewat module. Setiap `master_modules` punya `app_id`. Role bisa masuk ke sebuah app kalau punya minimal 1 permission di module milik app itu. |
| Data grant | Cukup aktif/nonaktif, ditambah siapa yang memberi dan kapan. Belum ada masa berlaku atau kuota. |
| Login user | Selalu ke app picker. Kalau hanya 1 app yang bisa diakses, langsung masuk. Ada app switcher di sidebar. |
| Login superadmin | Tetap langsung ke `/admin/dashboard`. |
| Tile di picker | Ketiga app selalu tampil. App yang tidak bisa diakses tampil terkunci dengan label "Hubungi admin". |
| App coming soon | Sudah bisa di-grant. User yang punya akses masuk ke halaman coming soon app tersebut. |
| Default grant | Smart Recruitment saja, untuk company yang sudah ada dan signup baru. People Hub dan Attendance Intelligence di-grant manual oleh superadmin. |
| URL | URL Smart Recruitment tetap. App baru memakai prefix `/people/*` dan `/attendance/*`. |
| User | Tetap memakai `master_users`, role, dan login yang sudah ada. |

## Aturan akses

User biasa bisa membuka app X jika **kedua** syarat ini terpenuhi:

1. `company_id` user ada di `mapping_company_apps` untuk app X (sudah di-grant superadmin).
2. Salah satu role user punya minimal 1 permission di module dengan `app_id = X`.

Status tile di picker:

| Kondisi | Tampilan |
|---------|----------|
| Granted + ada permission | Aktif, bisa diklik |
| Granted, tanpa permission | Terkunci: "Hubungi admin company" |
| Tidak granted | Terkunci: "Belum tersedia untuk company Anda" |
| `status = coming_soon` + bisa diakses | Aktif dengan badge "Coming soon", membuka halaman coming soon |

## Fase 1: Database

Migration baru: `backend/src/db/migrations/029_multi_app.sql`. Perubahan yang sama juga dimasukkan ke `setup.sql` dan seed.

```sql
CREATE TYPE app_status_type AS ENUM ('active', 'coming_soon');

CREATE TABLE master_apps (
  id SERIAL PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,      -- 'smart-recruitment', ...
  name VARCHAR(100) NOT NULL,
  description TEXT,
  icon VARCHAR(50),                      -- nama icon Lucide
  base_path VARCHAR(100) NOT NULL,       -- tujuan saat tile diklik
  status app_status_type NOT NULL DEFAULT 'active',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE mapping_company_apps (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES core_company(id) ON DELETE CASCADE,
  app_id INTEGER NOT NULL REFERENCES master_apps(id) ON DELETE CASCADE,
  granted_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, app_id)
);

-- NULL = module bersama yang ikut di semua app (lihat "Settings" di bawah)
ALTER TABLE master_modules ADD COLUMN app_id INTEGER REFERENCES master_apps(id) ON DELETE SET NULL;
```

Seed data:

- `data/apps.js`: 3 app di atas.
- `data/modules.js`: Main, Sourcing, Selection, dan Offer & Onboard → `smart-recruitment`. Settings → `NULL` (bersama).
- Module baru `People Hub` (menu `Overview`, permission `read`) → `people-hub`.
- Module baru `Attendance` (menu `Overview`, permission `read`) → `attendance-intelligence`.
- `data/company_apps.js`: setiap company seed mendapat `smart-recruitment`.
- Migration 029 juga menjalankan grant `smart-recruitment` untuk semua company yang sudah ada:
  ```sql
  INSERT INTO mapping_company_apps (company_id, app_id)
  SELECT c.id, a.id FROM core_company c CROSS JOIN master_apps a
  WHERE a.code = 'smart-recruitment'
  ON CONFLICT DO NOTHING;
  ```

Seed permission `read` untuk module baru juga ditambahkan ke role Admin di setiap company. Dengan begitu, begitu superadmin memberi grant, admin company langsung bisa masuk tanpa harus mengatur permission dulu.

## Fase 2: Backend

Module baru `src/modules/app/` (route → controller → service → model):

| Endpoint | Akses | Fungsi |
|----------|-------|--------|
| `GET /api/app/me` | user login | Daftar semua app beserta `granted`, `accessible`, `status`. Dipakai app picker dan switcher. |
| `GET /api/company/:id/apps` | superadmin | Status grant per app untuk satu company |
| `PUT /api/company/:id/apps/:appId` | superadmin | Body `{ granted: true\|false }`. Insert atau hapus `mapping_company_apps`. |

Perubahan pada kode yang sudah ada:

1. **`auth.service.js` login**: tambahkan `apps` (hasil yang sama dengan `/api/app/me`) ke response, supaya frontend tidak perlu request kedua.
2. **Payload permission**: setiap entri permission diberi `app_code` dari module, supaya sidebar bisa memfilter menu per app.
3. **`PermissionModel.checkPermissionMultipleRoles`**: join `master_modules.app_id` → `mapping_company_apps`. Permission hanya dianggap valid jika app modul itu di-grant ke company user. Module dengan `app_id NULL` dilewati dari pengecekan ini. Satu titik ubah ini membuat semua route yang sudah memakai `checkPermission` otomatis tertutup saat grant dicabut.
4. **Company admin (`AdminCompanyDetail`)**: response `GET /api/company/:id` ikut menyertakan daftar app.
5. **Pembuatan company baru** (`auth.service.js#register` dan `POST /api/company` oleh superadmin): `CompanyService.create` langsung memberi grant `smart-recruitment` setelah insert company.
6. **`requireApp(code)`** (`src/shared/middleware/require-app.middleware.js`): sebagian besar route recruitment hanya memakai `authToken`, tanpa `checkPermission`. Karena itu, 38 grup route recruitment di `app.js` dipasangi `requireApp('smart-recruitment')`. Middleware membaca JWT sendiri: request tanpa token (portal kandidat) diteruskan, superadmin dilewatkan, dan company tanpa grant mendapat `403 { code: 'APP_NOT_GRANTED' }`. Status grant di-cache 30 detik per proses dan dibersihkan saat superadmin mengubah grant.

Route bersama yang tidak dikunci: auth, user, role, permission, module, menu, company, app, company-usage, setting, dan semua `portal-*`. App baru nanti memakai `requireApp('people-hub')` dan `requireApp('attendance-intelligence')`.

## Fase 3: Admin panel (superadmin)

- **`/admin/companies/:id`**: section baru "Apps" berisi 3 baris app dengan toggle grant, badge status (Active/Coming soon), serta info siapa dan kapan di-grant.
- **`/admin/companies`**: kolom badge app yang dimiliki tiap company.
- **`/admin/dashboard`** (opsional): ringkasan jumlah company per app.

## Fase 4: Frontend user

1. **Login redirect** (`LoginCard.jsx`): `isSuperAdmin ? '/admin/dashboard' : '/apps'`. Simpan `apps` ke localStorage.
2. **`/apps` → `AppPickerPage`**: halaman penuh di luar `DashboardLayout`. Berisi grid 3 tile sesuai tabel status di atas. Kalau hanya 1 app yang `accessible`, langsung `navigate(base_path)`. Kalau tidak ada sama sekali, tampilkan semua tile terkunci plus pesan untuk menghubungi admin.
3. **Active app**: diturunkan dari URL (`/people/*` → people-hub, `/attendance/*` → attendance-intelligence, selain itu → smart-recruitment), bukan disimpan sebagai state terpisah. Cara ini aman untuk refresh dan deep link.
4. **`RequireApp` guard**: membungkus grup route tiap app. Kalau app tidak `accessible`, redirect ke `/apps`.
5. **App switcher** di header `app-sidebar.jsx`: dropdown nama app aktif dan daftar app lain (yang terkunci ditampilkan disabled), plus link "Semua app" ke `/apps`.
6. **Sidebar**: hanya menampilkan menu dari module dengan `app_code` = app aktif, ditambah module bersama (Settings).
7. **Halaman coming soon**: route `/people/*` dan `/attendance/*` memakai `DashboardLayout` dengan satu halaman `AppComingSoonPage` (nama, icon, deskripsi app, dan daftar fitur yang direncanakan). Komponen `ComingSoonPage` yang sudah ada bisa dipakai ulang atau diperluas.
8. **Settings > Roles** (editor permission): kelompokkan module per app supaya admin company paham bahwa memberi permission = memberi akses app. `/permission/details` sekarang menyertakan `app_code` per module. `RoleFormDialog` mengelompokkan module per app (urutan sesuai `master_apps.sort_order`), lalu grup "Shared" untuk Settings. Setiap grup menampilkan status "Role can open this app" atau "No access". App yang belum di-grant ke company ditampilkan terkunci tanpa checkbox, dan permission yang sudah tersimpan di dalamnya tidak diubah.

Catatan implementasi:
- Lompatan langsung ke app saat user hanya punya 1 app dilakukan saat login (`landingPathFor`), bukan di halaman `/apps`. Dengan begitu "All apps" di switcher tetap membuka picker.
- Guard app ada di `DashboardLayout`, bukan `RequireApp` per grup route, supaya route recruitment di `App.jsx` tidak perlu disusun ulang. `/settings`, `/profile`, dan `/user-guide` adalah halaman bersama yang mengikuti app terakhir (`lastApp` di localStorage).
- Di luar Smart Recruitment, PipelineBar, GlobalSearch, grup Main, Reports, dan User Guide disembunyikan.
- Interceptor axios mengarahkan ke `/apps` saat menerima `403 APP_NOT_GRANTED`, tapi hanya kalau halaman yang sedang dibuka milik app tersebut.

Semua UI mengikuti design system warm cream (token CSS, tanpa hex hardcode).

## Fase 5: QA dan rilis

Belum ada test framework, jadi verifikasi dilakukan manual:

- [ ] Superadmin login → `/admin/dashboard`, bisa grant/revoke app di company detail
- [ ] Setelah migration, semua company yang sudah ada tetap bisa memakai Smart Recruitment tanpa perubahan
- [ ] Register company baru → otomatis punya Smart Recruitment, admin langsung masuk `/dashboard` (hanya 1 app)
- [ ] Revoke Smart Recruitment: user login → semua tile terkunci, URL `/dashboard` redirect ke `/apps`, API recruitment mengembalikan 403
- [ ] Grant 2+ app → picker muncul, switcher berpindah tanpa logout, sidebar menyesuaikan
- [ ] Role tanpa permission di module People Hub → tile terkunci "Hubungi admin company"
- [ ] Revoke saat user sedang login → request berikutnya 403, refresh → kembali ke `/apps`
- [ ] Portal publik (careers, offer, interview, QA, bg consent) tetap berjalan tanpa login
- [ ] `npm run lint` dan `npm run build` frontend bersih

## Risiko dan hal yang perlu diputuskan

1. **Urutan deploy.** Migration 029 harus berjalan sebelum backend baru melayani request. Kalau tidak, cek permission yang baru akan menolak semua request karena `mapping_company_apps` masih kosong. Pastikan workflow auto-deploy menjalankan migration lebih dulu, baru restart backend.
2. **Default grant masih hardcode ke `smart-recruitment`.** Untuk sekarang ini cukup. Kalau nanti default grant perlu berbeda per paket, pindahkan ke kolom `master_apps.is_default`.
3. **Settings sebagai module bersama.** Company profile, user, dan role berlaku untuk semua app, jadi `app_id = NULL`. Kalau ke depan ada setting yang khusus satu app (misalnya pipeline template), pindahkan menu tersebut ke module milik app itu.
4. **Route tanpa `checkPermission`.** Sudah ditangani dengan `requireApp` (Fase 2). Sisa yang perlu diperhatikan: module yang dibuat lewat `/api/module` mendapat `app_id = NULL` (dianggap bersama) sampai endpoint module mendukung `app_id`. Catatan awal: audit route yang hanya memakai `authToken`. Route yang khusus recruitment perlu diberi middleware `requireApp('smart-recruitment')` agar ikut tertutup saat grant dicabut.
5. **Token lama.** JWT berlaku 1 jam. Perubahan grant dicek di server pada setiap request (lewat join di permission check), jadi tidak perlu menunggu token kedaluwarsa. Data `apps` di localStorage bisa basi, tetapi hanya memengaruhi tampilan dan akan diperbarui saat membuka `/apps`.

## Di luar scope (rencana berikutnya)

- Port `ai_lab` (employee, import, attendance, leave, rekap) ke People Hub dan Attendance Intelligence
- Masa berlaku, trial, dan kuota per app
- Link data antar app (kandidat yang di-hire → karyawan di People Hub)
- Subdomain atau branding per app
