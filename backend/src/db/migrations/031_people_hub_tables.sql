-- Migration 031: People Hub tables
--
-- The People Hub modules (employee, employee-import, reminder,
-- people-setting) shipped with their tables only in setup.sql, so a database
-- upgraded in place has the menus and permissions (029_multi_app,
-- 030_people_hub_active) but nothing to store employees in.
--
-- company_setting backs the People Hub settings page. It predates People Hub
-- but never had a migration of its own, so it is created here when missing.
--
-- Keep the definitions in sync with setup.sql. Demo employees are seed data
-- and are deliberately not inserted here.
--
-- Idempotent: safe to re-run.

BEGIN;

CREATE TABLE IF NOT EXISTS company_setting (
  id SERIAL PRIMARY KEY,
  company_id INTEGER REFERENCES core_company(id) ON DELETE CASCADE,
  key VARCHAR(100) NOT NULL,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, key)
);

CREATE TABLE IF NOT EXISTS employee_import (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES core_company(id) ON DELETE CASCADE,
  file_name VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS master_employee (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES core_company(id) ON DELETE CASCADE,
  nik VARCHAR(30),
  nama VARCHAR(255) NOT NULL,
  jk VARCHAR(20),
  tgl_lahir DATE,
  pendidikan VARCHAR(50),
  divisi VARCHAR(100),
  jabatan VARCHAR(255),
  level VARCHAR(50),
  atasan VARCHAR(30),
  lokasi VARCHAR(100),
  status VARCHAR(10) NOT NULL DEFAULT 'PKWTT' CHECK (status IN ('PKWTT', 'PKWT', 'Magang')),
  tgl_masuk DATE,
  akhir_kontrak DATE,
  aktif VARCHAR(10) NOT NULL DEFAULT 'Aktif' CHECK (aktif IN ('Aktif', 'Keluar')),
  tgl_keluar DATE,
  alasan VARCHAR(50),
  email VARCHAR(255),
  import_id INTEGER REFERENCES employee_import(id) ON DELETE SET NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, nik)
);
CREATE INDEX IF NOT EXISTS idx_master_employee_company ON master_employee (company_id);

CREATE TABLE IF NOT EXISTS employee_ai_summary (
  employee_id INTEGER PRIMARY KEY REFERENCES master_employee(id) ON DELETE CASCADE,
  summary TEXT NOT NULL,
  generated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reminder_review (
  id SERIAL PRIMARY KEY,
  employee_id INTEGER NOT NULL REFERENCES master_employee(id) ON DELETE CASCADE,
  jenis VARCHAR(20) NOT NULL CHECK (jenis IN ('kontrak', 'percobaan')),
  due_date DATE NOT NULL,
  reviewed_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (employee_id, jenis, due_date)
);

CREATE TABLE IF NOT EXISTS employee_change (
  id SERIAL PRIMARY KEY,
  employee_id INTEGER NOT NULL REFERENCES master_employee(id) ON DELETE CASCADE,
  import_id INTEGER REFERENCES employee_import(id) ON DELETE SET NULL,
  old_value JSONB NOT NULL,
  new_value JSONB NOT NULL,
  changed_at TIMESTAMP NOT NULL DEFAULT NOW()
);

COMMIT;
