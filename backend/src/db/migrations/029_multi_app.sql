-- Migration 029: multi-app platform
-- The product is splitting into several apps under one login (Smart
-- Recruitment, People Hub, Attendance Intelligence). An app is a group of
-- master_modules; a superadmin grants apps to a company, and a role reaches an
-- app through its permissions on that app's modules.
--
-- master_modules.app_id NULL = shared module (Settings) shown in every app.
--
-- Every existing company is granted Smart Recruitment here so nobody loses
-- access on deploy. New companies get it from the application layer.
--
-- Run this BEFORE restarting the backend that ships the app-aware permission
-- check, otherwise every request is denied while mapping_company_apps is empty.
--
-- Idempotent: safe to re-run.

BEGIN;

DO $$ BEGIN
  CREATE TYPE app_status_type AS ENUM ('active', 'coming_soon');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS master_apps (
  id SERIAL PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  icon VARCHAR(50),
  base_path VARCHAR(100) NOT NULL,
  status app_status_type NOT NULL DEFAULT 'active',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS mapping_company_apps (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES core_company(id) ON DELETE CASCADE,
  app_id INTEGER NOT NULL REFERENCES master_apps(id) ON DELETE CASCADE,
  granted_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, app_id)
);
CREATE INDEX IF NOT EXISTS idx_mapping_company_apps_app ON mapping_company_apps (app_id);

ALTER TABLE master_modules
  ADD COLUMN IF NOT EXISTS app_id INTEGER REFERENCES master_apps(id) ON DELETE SET NULL;

-- 1. Apps
INSERT INTO master_apps (code, name, description, icon, base_path, status, sort_order) VALUES
  ('smart-recruitment', 'Smart Recruitment',
   'AI-assisted hiring from sourcing to onboarding.', 'Briefcase', '/dashboard', 'active', 1),
  ('people-hub', 'People Hub',
   'Central employee records and HR data management.', 'Users', '/people', 'coming_soon', 2),
  ('attendance-intelligence', 'Attendance Intelligence',
   'Attendance, leave and workload insights.', 'CalendarClock', '/attendance', 'coming_soon', 3)
ON CONFLICT (code) DO NOTHING;

-- 2. Existing modules belong to Smart Recruitment, except Settings (shared)
UPDATE master_modules
SET app_id = (SELECT id FROM master_apps WHERE code = 'smart-recruitment')
WHERE app_id IS NULL AND name <> 'Settings';

-- 3. Entry modules for the coming-soon apps: one module, one menu, CRUD
-- permissions. A role needs at least one of these to enter the app.
INSERT INTO master_modules (name, app_id)
SELECT v.name, a.id
FROM (VALUES ('People Hub', 'people-hub'), ('Attendance', 'attendance-intelligence')) AS v(name, code)
JOIN master_apps a ON a.code = v.code
WHERE NOT EXISTS (SELECT 1 FROM master_modules m WHERE m.name = v.name);

INSERT INTO master_menus (name)
SELECT v.name
FROM (VALUES ('People Overview'), ('Attendance Overview')) AS v(name)
WHERE NOT EXISTS (SELECT 1 FROM master_menus m WHERE m.name = v.name);

INSERT INTO mapping_modules_menus (module_id, menu_id)
SELECT mo.id, me.id
FROM (VALUES ('People Hub', 'People Overview'), ('Attendance', 'Attendance Overview')) AS v(module_name, menu_name)
JOIN master_modules mo ON mo.name = v.module_name
JOIN master_menus me ON me.name = v.menu_name
ON CONFLICT (module_id, menu_id) DO NOTHING;

INSERT INTO global_permissions (module_menu_id, functionality)
SELECT mm.id, f.functionality
FROM mapping_modules_menus mm
JOIN master_modules mo ON mo.id = mm.module_id
CROSS JOIN (VALUES ('read'), ('create'), ('update'), ('delete')) AS f(functionality)
WHERE mo.name IN ('People Hub', 'Attendance')
ON CONFLICT (module_menu_id, functionality) DO NOTHING;

-- 4. Each company's Admin role gets full access to the new modules, so a
-- company admin can enter an app as soon as the superadmin grants it.
INSERT INTO mapping_roles_permissions (role_id, permission_id)
SELECT r.id, gp.id
FROM master_roles r
CROSS JOIN global_permissions gp
JOIN mapping_modules_menus mm ON mm.id = gp.module_menu_id
JOIN master_modules mo ON mo.id = mm.module_id
WHERE r.name = 'Admin' AND r.is_system = false AND r.company_id IS NOT NULL
  AND mo.name IN ('People Hub', 'Attendance')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- 5. Default grant: Smart Recruitment for every existing company
INSERT INTO mapping_company_apps (company_id, app_id)
SELECT c.id, a.id
FROM core_company c
CROSS JOIN master_apps a
WHERE a.code = 'smart-recruitment'
ON CONFLICT (company_id, app_id) DO NOTHING;

COMMIT;
