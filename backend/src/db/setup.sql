-- Drop tables in reverse dependency order (most dependent first)

-- ai_lab tables 
DROP TABLE IF EXISTS policy_chat_message CASCADE;
DROP TABLE IF EXISTS policy_article CASCADE;
DROP TABLE IF EXISTS policy_document CASCADE;

DROP TABLE IF EXISTS leave_request CASCADE;
DROP TABLE IF EXISTS leave_balance CASCADE;
DROP TABLE IF EXISTS pin_mapping CASCADE;
DROP TABLE IF EXISTS attendance_scan CASCADE;
DROP TABLE IF EXISTS attendance_day CASCADE;
DROP TABLE IF EXISTS attendance_import CASCADE;
DROP TABLE IF EXISTS employee_change CASCADE;
DROP TABLE IF EXISTS reminder_review CASCADE;
DROP TABLE IF EXISTS employee_ai_summary CASCADE;
DROP TABLE IF EXISTS employee_import CASCADE;
DROP TABLE IF EXISTS master_employee CASCADE;

-- Onboarding tables (Migration 010)
DROP TABLE IF EXISTS onboarding_certificate CASCADE;
DROP TABLE IF EXISTS onboarding_chat_message CASCADE;
DROP TABLE IF EXISTS onboarding_chat_conversation CASCADE;
DROP TABLE IF EXISTS onboarding_source CASCADE;
DROP TABLE IF EXISTS onboarding_assessment_result CASCADE; 
DROP TABLE IF EXISTS onboarding_assessment CASCADE;
DROP TABLE IF EXISTS lms_progress CASCADE;
DROP TABLE IF EXISTS lms_content CASCADE;
DROP TABLE IF EXISTS lms_module CASCADE;
DROP TABLE IF EXISTS lms_phase CASCADE;
DROP TABLE IF EXISTS onboarding_hris_task CASCADE;
DROP TABLE IF EXISTS onboarding_welcome_message CASCADE;
DROP TABLE IF EXISTS onboarding_probation_checkin CASCADE;
DROP TABLE IF EXISTS onboarding_milestone CASCADE;
DROP TABLE IF EXISTS onboarding_day_one_schedule CASCADE;
DROP TABLE IF EXISTS onboarding_checklist_item CASCADE;
DROP TABLE IF EXISTS candidate_onboarding CASCADE;

DROP TABLE IF EXISTS company_email_template CASCADE;
DROP TABLE IF EXISTS company_budgets CASCADE;
DROP TABLE IF EXISTS company_usage CASCADE;
DROP TABLE IF EXISTS interview_round CASCADE;
DROP TABLE IF EXISTS candidate_interview CASCADE;
DROP TABLE IF EXISTS interview_position_prep CASCADE;
DROP TABLE IF EXISTS interview_schedule CASCADE;
DROP TABLE IF EXISTS screening_qa CASCADE;
DROP TABLE IF EXISTS candidate_screening CASCADE;
DROP TABLE IF EXISTS candidate_job_score CASCADE;
DROP TABLE IF EXISTS applicant_job_score CASCADE;  -- orphan cleanup: old name (renamed → candidate_job_score)
DROP TABLE IF EXISTS cv_upload_batch CASCADE;
DROP TABLE IF EXISTS master_skill_alias CASCADE;
DROP TABLE IF EXISTS core_company CASCADE;
DROP TABLE IF EXISTS company_setting CASCADE;
DROP TABLE IF EXISTS company_application_form CASCADE;
DROP TABLE IF EXISTS candidate_external_assessment CASCADE;
DROP TABLE IF EXISTS candidate_assessment CASCADE;
DROP TABLE IF EXISTS mapping_applicant_linkedin CASCADE;
DROP TABLE IF EXISTS mapping_applicant_seek CASCADE;
DROP TABLE IF EXISTS mapping_applicant_sourcing CASCADE;
DROP TABLE IF EXISTS mapping_job_sourcing_job CASCADE;
DROP TABLE IF EXISTS mapping_job_sourcing_linkedin CASCADE;
DROP TABLE IF EXISTS mapping_job_sourcing_seek CASCADE;
DROP TABLE IF EXISTS master_applicant CASCADE;
DROP TABLE IF EXISTS master_candidate CASCADE;
DROP TABLE IF EXISTS core_job_sourcing CASCADE;
DROP TABLE IF EXISTS core_job CASCADE;
DROP TABLE IF EXISTS core_project_linkedin CASCADE;
DROP TABLE IF EXISTS master_job_account CASCADE;
DROP TABLE IF EXISTS cookies;
DROP TABLE IF EXISTS master_users CASCADE;
DROP TABLE IF EXISTS master_roles CASCADE;
DROP TABLE IF EXISTS mapping_users_roles CASCADE;
DROP TABLE IF EXISTS mapping_company_apps CASCADE;
DROP TABLE IF EXISTS master_modules CASCADE;
DROP TABLE IF EXISTS master_apps CASCADE;
DROP TABLE IF EXISTS master_menus CASCADE;
DROP TABLE IF EXISTS mapping_modules_menus CASCADE;
DROP TABLE IF EXISTS global_permissions CASCADE;
DROP TABLE IF EXISTS mapping_roles_permissions CASCADE;
DROP TABLE IF EXISTS master_sourcing CASCADE;
DROP TABLE IF EXISTS master_sourcing_recruite CASCADE;
DROP TABLE IF EXISTS interview_schedule CASCADE;
DROP TABLE IF EXISTS interview_scorecard CASCADE;
DROP TABLE IF EXISTS bg_lane CASCADE;
DROP TABLE IF EXISTS bg_claim CASCADE;
DROP TABLE IF EXISTS bg_consent CASCADE;
DROP TABLE IF EXISTS bg_lane CASCADE;
DROP TABLE IF EXISTS candidate_bg CASCADE;
DROP TABLE IF EXISTS company_offer_letter CASCADE;
DROP TABLE IF EXISTS contract_executed_document CASCADE;
DROP TABLE IF EXISTS offer_approval CASCADE;
DROP TABLE IF EXISTS offer_document CASCADE;
DROP TABLE IF EXISTS offer_send CASCADE;
DROP TABLE IF EXISTS offer_negotiation CASCADE;
DROP TABLE IF EXISTS offer_contract CASCADE;
DROP TABLE IF EXISTS offer_compensation CASCADE;
DROP TABLE IF EXISTS candidate_offer CASCADE;

DROP TABLE IF EXISTS core_job_pipeline_stages CASCADE;
DROP TABLE IF EXISTS core_job_pipeline CASCADE;
DROP TABLE IF EXISTS candidate_stages CASCADE;
DROP TABLE IF EXISTS job_stage CASCADE;
DROP TABLE IF EXISTS job_post CASCADE;
DROP TABLE IF EXISTS core_job_template CASCADE;
DROP TABLE IF EXISTS master_template_stage CASCADE;
DROP TABLE IF EXISTS job_stage_category CASCADE;
DROP TABLE IF EXISTS recruitment_stage_category CASCADE;
DROP TABLE IF EXISTS company_email_template CASCADE;
DROP TABLE IF EXISTS job_automation_settings CASCADE;
DROP TABLE IF EXISTS candidate_job_score CASCADE;
DROP TABLE IF EXISTS assessment_sessions CASCADE;
DROP TABLE IF EXISTS assessment_score CASCADE;
DROP TABLE IF EXISTS assessment_answer CASCADE;
DROP TABLE IF EXISTS assessment_question CASCADE;
DROP TABLE IF EXISTS assessment_subtest CASCADE;
DROP TABLE IF EXISTS core_applicant_assessment CASCADE;
DROP TABLE IF EXISTS master_assessment CASCADE;
DROP TABLE IF EXISTS participants CASCADE; -- For cleanup only

-- Drop enums after all tables are gone
DROP TYPE IF EXISTS status_type CASCADE;
DROP TYPE IF EXISTS work_option_type CASCADE;
DROP TYPE IF EXISTS work_type_type CASCADE;
DROP TYPE IF EXISTS pay_type_type CASCADE;
DROP TYPE IF EXISTS currency_type CASCADE;
DROP TYPE IF EXISTS pay_display_type CASCADE;
DROP TYPE IF EXISTS platform_type CASCADE;
DROP TYPE IF EXISTS candidate_status_type CASCADE;
DROP TYPE IF EXISTS status_connection_type CASCADE;
DROP TYPE IF EXISTS status_sync_type CASCADE;
DROP TYPE IF EXISTS sync_state_type CASCADE;
DROP TYPE IF EXISTS stage_category_type CASCADE;
DROP TYPE IF EXISTS booking_status_type CASCADE;
DROP TYPE IF EXISTS session_slot_type CASCADE;
DROP TYPE IF EXISTS job_post_type CASCADE;
DROP TYPE IF EXISTS sourcing_status_type CASCADE;
DROP TYPE IF EXISTS battery_type CASCADE;
DROP TYPE IF EXISTS status_session_type CASCADE;
DROP TYPE IF EXISTS assessment_status_type CASCADE;
DROP TYPE IF EXISTS screening_qa_status_type CASCADE;
DROP TYPE IF EXISTS interview_status_type CASCADE;
DROP TYPE IF EXISTS interview_recommendation_type CASCADE;
DROP TYPE IF EXISTS offer_status_type CASCADE;
DROP TYPE IF EXISTS contract_status_type CASCADE;
DROP TYPE IF EXISTS contract_type_enum CASCADE;
DROP TYPE IF EXISTS negotiation_initiator_type CASCADE;
DROP TYPE IF EXISTS document_type_enum CASCADE;
DROP TYPE IF EXISTS match_rescore_status_type CASCADE;
DROP TYPE IF EXISTS question_type_enum CASCADE;
DROP TYPE IF EXISTS app_status_type CASCADE;

-- Create ENUM type
CREATE TYPE status_type AS ENUM ('Draft', 'Active', 'Running', 'Expired', 'Failed', 'Blocked');
CREATE TYPE work_option_type AS ENUM ('On-site', 'Hybrid', 'Remote');
CREATE TYPE work_type_type AS ENUM ('Full-time', 'Part-time', 'Contract', 'Casual');
CREATE TYPE pay_type_type AS ENUM ('Hourly', 'Monthly', 'Annually');
CREATE TYPE currency_type AS ENUM ('AUD', 'HKD', 'IDR', 'MYR', 'NZD', 'PHP', 'SGD', 'THB', 'USD');
CREATE TYPE pay_display_type AS ENUM ('Show', 'Hide');
CREATE TYPE platform_type AS ENUM ('linkedin', 'seek', 'glints', 'instagram', 'facebook', 'whatsapp', 'internal');
CREATE TYPE candidate_status_type AS ENUM ('Kotak masuk', 'Prescreen', 'Terpilih', 'Wawancara', 'Penawaran', 'Menerima Tawaran', 'Tidak cocok');
CREATE TYPE booking_status_type AS ENUM ('pending', 'approved', 'rejected');
CREATE TYPE session_slot_type   AS ENUM ('10-12', '1-3', '4-6');
CREATE TYPE status_connection_type AS ENUM ('Connected', 'Not Connected', 'Error');
CREATE TYPE status_sync_type AS ENUM ('Sync', 'Not Sync', 'Error');
CREATE TYPE sync_state_type AS ENUM ('idle', 'syncing', 'error');
CREATE TYPE job_post_type AS ENUM ('Internal', 'Publish');
CREATE TYPE sourcing_status_type AS ENUM ('Pending', 'Processing', 'Done', 'Failed');
CREATE TYPE stage_category_type AS ENUM ('Job Management', 'Screening & Matching', 'Interview', 'Assessment', 'Background Check', 'Offering & Contract', 'Other');
CREATE TYPE battery_type AS ENUM ('A', 'B', 'C', 'D', 'I', 'T', 'External');
CREATE TYPE status_session_type AS ENUM ('invited', 'in_progress', 'completed', 'expired', 'revoked');
CREATE TYPE assessment_status_type AS ENUM ('in_progress', 'completed', 'expired');
CREATE TYPE screening_qa_status_type AS ENUM ('draft', 'sent', 'responded', 'expired');
CREATE TYPE interview_status_type AS ENUM ('ongoing', 'interviewed', 'no_show', 'reschedule', 'cancelled', 'done');
CREATE TYPE interview_recommendation_type  AS ENUM ('strong_no_hire', 'no_hire', 'hire', 'strong_hire');
CREATE TYPE offer_status_type AS ENUM ('draft', 'sent', 'negotiating', 'accepted', 'rejected', 'expired');
CREATE TYPE contract_status_type AS ENUM ('draft', 'ready', 'sent', 'signed', 'expired');
CREATE TYPE contract_type_enum AS ENUM ('PKWT', 'PKWTT'); -- PKWT = Fixed-term, PKWTT = Permanent
CREATE TYPE negotiation_initiator_type AS ENUM ('candidate', 'recruiter');
CREATE TYPE document_type_enum AS ENUM ('offer', 'contract');
CREATE TYPE match_rescore_status_type AS ENUM ('idle', 'running', 'done', 'failed');
CREATE TYPE app_status_type AS ENUM ('active', 'coming_soon');
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE core_company (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL UNIQUE,
  slug VARCHAR(100) UNIQUE, -- public career page URL segment, e.g. /careers/:slug
  description TEXT,
  email VARCHAR(255),
  website VARCHAR(255),
  logo_url VARCHAR(500),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE master_users (
  id SERIAL PRIMARY KEY,
  password TEXT NOT NULL,
  email VARCHAR(100) NOT NULL,
  username VARCHAR(100) NOT NULL,
  company_id INTEGER REFERENCES core_company(id) ON DELETE SET NULL
);

-- Generic key/value store for Settings tabs that are pure toggle/preference
-- state (Notifications, Candidate Portal). One JSONB blob per
-- (company_id, key) — good enough to make these pages persist real data
-- instead of resetting on every reload, without building a bespoke table
-- for each one.
CREATE TABLE company_setting (
  id SERIAL PRIMARY KEY,
  company_id INTEGER REFERENCES core_company(id) ON DELETE CASCADE,
  key VARCHAR(100) NOT NULL,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE(company_id, key)
);

CREATE TABLE company_application_form (
  company_id INTEGER REFERENCES core_company(id) ON DELETE CASCADE,
  schema JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(company_id)
);

CREATE TABLE company_usage (
  id SERIAL PRIMARY KEY,
  company_id INTEGER REFERENCES core_company(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  service VARCHAR(50) NOT NULL DEFAULT 'openai',
  model VARCHAR(100) NOT NULL,
  operation VARCHAR(100) NOT NULL,
  prompt_tokens INTEGER NOT NULL DEFAULT 0,
  completion_tokens INTEGER NOT NULL DEFAULT 0,
  total_tokens INTEGER NOT NULL DEFAULT 0,
  estimated_cost_usd NUMERIC(10, 6),
  request_id VARCHAR(255),
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_company_usage_company_created ON company_usage (company_id, created_at DESC);
CREATE INDEX idx_company_usage_operation ON company_usage (operation);

-- Migration 009: Company AI Budget Management (Task 6.12)
CREATE TABLE company_budgets (
  id                SERIAL PRIMARY KEY,
  company_id        INTEGER NOT NULL REFERENCES core_company(id) ON DELETE CASCADE,
  month_year        DATE NOT NULL,
  budget_usd        NUMERIC(10,2) NOT NULL,
  alert_80_sent     BOOLEAN NOT NULL DEFAULT false,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_company_budgets_company_month UNIQUE (company_id, month_year)
);
CREATE INDEX idx_company_budgets_company_month ON company_budgets (company_id, month_year DESC);
CREATE INDEX idx_company_budgets_month_year ON company_budgets (month_year DESC);

CREATE TABLE master_roles (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  additional JSONB,
  is_system BOOLEAN NOT NULL DEFAULT false,
  -- NULL only for is_system rows (e.g. Super Admin) — platform-wide, owned by
  -- no tenant. Every ordinary role belongs to exactly one company.
  company_id INTEGER REFERENCES core_company(id) ON DELETE CASCADE
);

CREATE TABLE mapping_users_roles (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES master_users(id) ON DELETE CASCADE,
  role_id INTEGER NOT NULL REFERENCES master_roles(id) ON DELETE CASCADE,
  UNIQUE (user_id, role_id)
);

-- Apps sold under one login (Smart Recruitment, People Hub, Attendance
-- Intelligence). An app is a group of master_modules.
CREATE TABLE master_apps (
  id SERIAL PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  icon VARCHAR(50),            -- Lucide icon name
  base_path VARCHAR(100) NOT NULL, -- where the app picker tile navigates
  status app_status_type NOT NULL DEFAULT 'active',
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- Apps a superadmin has granted to a company. Inside the company, a role
-- reaches an app through its permissions on that app's modules.
CREATE TABLE mapping_company_apps (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES core_company(id) ON DELETE CASCADE,
  app_id INTEGER NOT NULL REFERENCES master_apps(id) ON DELETE CASCADE,
  granted_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, app_id)
);
CREATE INDEX idx_mapping_company_apps_app ON mapping_company_apps (app_id);

CREATE TABLE master_modules (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  -- NULL = shared module (Settings) shown in every app
  app_id INTEGER REFERENCES master_apps(id) ON DELETE SET NULL
);

CREATE TABLE master_menus (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL
);

CREATE TABLE mapping_modules_menus (
  id SERIAL PRIMARY KEY,
  module_id INTEGER NOT NULL REFERENCES master_modules(id) ON DELETE CASCADE,
  menu_id INTEGER NOT NULL REFERENCES master_menus(id) ON DELETE CASCADE,
  UNIQUE (module_id, menu_id)
);

CREATE TABLE global_permissions (
  id SERIAL PRIMARY KEY,
  module_menu_id INTEGER NOT NULL REFERENCES mapping_modules_menus(id) ON DELETE CASCADE,
  functionality VARCHAR(100) NOT NULL,
  UNIQUE (module_menu_id, functionality)
);

CREATE TABLE mapping_roles_permissions (
  id SERIAL PRIMARY KEY,
  role_id INTEGER NOT NULL REFERENCES master_roles(id) ON DELETE CASCADE,
  permission_id INTEGER NOT NULL REFERENCES global_permissions(id) ON DELETE CASCADE,
  UNIQUE (role_id, permission_id)
);

CREATE TABLE master_job_account (
  id SERIAL PRIMARY KEY,
  portal_name platform_type NOT NULL,
  email VARCHAR(255) NOT NULL,
  password TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES master_users(id) ON DELETE CASCADE,
  company_id INTEGER REFERENCES core_company(id) ON DELETE CASCADE,
  status_connection status_connection_type NOT NULL DEFAULT 'Not Connected',
  status_sync status_sync_type NOT NULL DEFAULT 'Not Sync',
  last_connect TIMESTAMP,
  last_sync TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_master_job_account_company ON master_job_account (company_id);

CREATE TABLE cookies (
  id SERIAL PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES master_job_account(id) ON DELETE CASCADE,
  cookies JSONB NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),

  UNIQUE(account_id)  -- prevent duplicates
);

CREATE TABLE recruitment_stage_category (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE company_email_template (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES core_company(id) ON DELETE CASCADE,
  stage_type_id INTEGER NOT NULL REFERENCES recruitment_stage_category(id),    
  template_key VARCHAR(50) NOT NULL,  
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  updated_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, stage_type_id, template_key)
);

CREATE TABLE master_template_stage (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE core_job (
  id SERIAL PRIMARY KEY,
  company_id INTEGER REFERENCES core_company(id) ON DELETE CASCADE,
  -- Common
  job_title VARCHAR(255) NOT NULL,
  job_desc TEXT,
  job_location VARCHAR(255),
  work_option work_option_type,
  work_type work_type_type,
  -- Seek-specific
  pay_type pay_type_type,
  currency currency_type,
  pay_min INTEGER,
  pay_max INTEGER,
  pay_display pay_display_type,
  -- LinkedIn-specific
  company VARCHAR(255),
  seniority_level VARCHAR(255),
  company_url VARCHAR(255),
  -- Job Details
  work_type_type TEXT,
  qualifications TEXT,
  required_skills JSONB,
  preferred_skills JSONB,
  benefits JSONB,
  rubric JSONB,
  -- Position Form
  additional_application_questions JSONB,
  -- Assessment Type (External / Internal)
  assessment_battery battery_type NULL,
  -- Status
  status status_type NOT NULL DEFAULT 'Draft',
  sla_start_date DATE NULL DEFAULT NOW(),
  sla_end_date DATE NULL DEFAULT NOW(),
  -- Async "re-score everyone" job (AI Matching -> Edit Job Details modal)
  match_rescore_status match_rescore_status_type NOT NULL DEFAULT 'idle',
  match_rescore_total INTEGER,
  match_rescore_processed INTEGER,
  match_rescore_error TEXT,
  match_rescore_started_at TIMESTAMP,
  match_rescore_finished_at TIMESTAMP,

  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_core_job_company ON core_job (company_id);

CREATE TABLE core_job_template (
  id SERIAL PRIMARY KEY,
  job_id INTEGER NOT NULL UNIQUE REFERENCES core_job(id) ON DELETE CASCADE,
  template_stage_id INTEGER NOT NULL REFERENCES master_template_stage(id) ON DELETE CASCADE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE job_stage (
  id SERIAL PRIMARY KEY,
  master_id INTEGER REFERENCES master_template_stage(id) ON DELETE CASCADE,
  job_id INTEGER REFERENCES core_job(id) ON DELETE CASCADE,
  stage_type_id INTEGER NOT NULL REFERENCES recruitment_stage_category(id),
  name VARCHAR(255) NOT NULL,
  stage_order INTEGER NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_master_or_job CHECK (
    (master_id IS NOT NULL AND job_id IS NULL) OR
    (master_id IS NULL AND job_id IS NOT NULL)
  ),
  UNIQUE(master_id, stage_order),
  UNIQUE(job_id, stage_order)
);

CREATE TABLE job_post (
  id SERIAL PRIMARY KEY,
  job_id INTEGER REFERENCES core_job(id) ON DELETE CASCADE,
  type job_post_type NOT NULL,
  platform platform_type NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE core_job_sourcing (
  id SERIAL PRIMARY KEY,
  account_id INTEGER REFERENCES master_job_account(id) ON DELETE CASCADE,
  job_post_id INTEGER REFERENCES job_post(id) ON DELETE CASCADE,
  job_title VARCHAR(255) NOT NULL,
  job_desc TEXT,          -- platform-agnostic: same concept regardless of source platform
  job_location VARCHAR(255),
  platform platform_type NOT NULL,
  platform_job_id VARCHAR(255),
  status status_type NOT NULL DEFAULT 'Active',
  last_sync TIMESTAMP,
  sync_state sync_state_type NOT NULL DEFAULT 'idle',  -- live applicant-sync state for this channel
  sync_started_at TIMESTAMP,
  current_bucket VARCHAR(100),          -- resume cursor: bucket in progress when sync last stopped
  last_seek_candidate_id VARCHAR(100),  -- resume cursor: last candidate successfully saved
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  additional JSONB,
  UNIQUE (platform, account_id, platform_job_id)
);

-- Many-to-many: a sourcing can be associated with multiple internal jobs for
-- candidate matching. is_origin marks the row auto-seeded from job_post_id at
-- creation time (the job this sourcing was actually published from) — that
-- row cannot be unlinked, only additional manually-added mappings can be.
CREATE TABLE mapping_job_sourcing_job (
  id SERIAL PRIMARY KEY,
  job_sourcing_id INTEGER NOT NULL REFERENCES core_job_sourcing(id) ON DELETE CASCADE,
  job_id INTEGER NOT NULL REFERENCES core_job(id) ON DELETE CASCADE,
  is_origin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (job_sourcing_id, job_id)
);
CREATE INDEX idx_mapping_job_sourcing_job_sourcing ON mapping_job_sourcing_job (job_sourcing_id);
CREATE INDEX idx_mapping_job_sourcing_job_job ON mapping_job_sourcing_job (job_id);

CREATE TABLE core_project_linkedin (
  id SERIAL PRIMARY KEY,
  project_id INTEGER,
  name VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  job_title VARCHAR(255) NOT NULL,
  job_location VARCHAR(255) NOT NULL,
  seniority_level VARCHAR(255) NOT NULL,
  company_for VARCHAR(255) NOT NULL,
  project_visible VARCHAR(255)
);

CREATE TABLE mapping_job_sourcing_seek (
  id SERIAL PRIMARY KEY,
  job_sourcing_id INTEGER NOT NULL UNIQUE REFERENCES core_job_sourcing(id) ON DELETE CASCADE,
  seek_id VARCHAR(100) UNIQUE,
  currency currency_type,
  pay_type pay_type_type,
  created_date_seek VARCHAR(255),
  created_by VARCHAR(255),
  candidate_count INTEGER DEFAULT 0,
  progress INT,
  pay_min INT,
  pay_max INT,
  pay_display pay_display_type,
  work_option work_option_type,
  work_type work_type_type,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE mapping_job_sourcing_linkedin (
  id SERIAL PRIMARY KEY,
  job_sourcing_id INTEGER NOT NULL UNIQUE REFERENCES core_job_sourcing(id) ON DELETE CASCADE,
  project_id INTEGER REFERENCES core_project_linkedin(id) ON DELETE SET NULL,
  linkedin_id VARCHAR(100) UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE cv_upload_batch (
  id                 SERIAL PRIMARY KEY,
  company_id         INTEGER REFERENCES core_company(id) ON DELETE CASCADE,
  filename           VARCHAR(255) NOT NULL,
  file_type          VARCHAR(10)  NOT NULL CHECK (file_type IN ('pdf', 'zip')),
  status             sourcing_status_type NOT NULL DEFAULT 'Pending',
  total_files        INTEGER DEFAULT 1,
  processed_files    INTEGER DEFAULT 0,
  applicant_name     VARCHAR(255),   -- PDF: extracted candidate name
  applicant_position VARCHAR(255),   -- PDF: extracted last position
  error_message      TEXT,
  created_at         TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_cv_upload_batch_company ON cv_upload_batch (company_id, created_at DESC);

CREATE TABLE master_applicant (
  id SERIAL PRIMARY KEY,
  upload_batch_id INTEGER REFERENCES cv_upload_batch(id) ON DELETE CASCADE,
  company_id INTEGER REFERENCES core_company(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255),
  phone VARCHAR(50),
  last_position VARCHAR(255) NOT NULL,
  address VARCHAR(255) NOT NULL,
  education VARCHAR(255),
  information JSONB,
  date TIMESTAMPTZ,
  attachment VARCHAR(255),
  -- Outcome of the last resume download attempt (Seek RPA / any source that
  -- populates `attachment`): 'downloaded' | 'not_available' | 'failed'.
  -- 'not_available' = source genuinely has no resume to offer (no download
  -- control at all) — nothing to retry. 'failed' = a resume existed but the
  -- download errored/timed out — re-sync will retry these instead of
  -- skipping them like an already-fully-synced candidate. NULL = legacy rows
  -- from before this column existed, or sources that don't track this.
  cv_download_status VARCHAR(20)
);
CREATE INDEX idx_master_applicant_company ON master_applicant (company_id);

CREATE TABLE mapping_applicant_sourcing (
  id SERIAL PRIMARY KEY,
  applicant_id INTEGER NOT NULL REFERENCES master_applicant(id) ON DELETE CASCADE,
  job_sourcing_id INTEGER NOT NULL REFERENCES core_job_sourcing(id) ON DELETE CASCADE,
  information JSONB, -- raw scraped screening Q&A for THIS application (per job posting) —
                      -- distinct from master_applicant.information, which holds the
                      -- person-level AI-parsed CV facets shared across all their applications
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (applicant_id, job_sourcing_id)
);
CREATE INDEX idx_mapping_applicant_sourcing_applicant ON mapping_applicant_sourcing (applicant_id);
CREATE INDEX idx_mapping_applicant_sourcing_sourcing ON mapping_applicant_sourcing (job_sourcing_id);

CREATE TABLE master_candidate (
  id SERIAL PRIMARY KEY,
  job_id INTEGER NOT NULL REFERENCES core_job(id) ON DELETE CASCADE,
  applicant_id INTEGER REFERENCES master_applicant(id) ON DELETE SET NULL,
  name VARCHAR(255) NOT NULL,
  last_position VARCHAR(255),
  address VARCHAR(255),
  education VARCHAR(255),
  information JSONB,
  date TIMESTAMPTZ,
  attachment VARCHAR(255),
  latest_stage INTEGER REFERENCES job_stage(id) ON DELETE SET NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (name, job_id)
);

CREATE TABLE mapping_applicant_seek (
  id SERIAL PRIMARY KEY,
  candidate_id INTEGER NOT NULL REFERENCES master_applicant(id) ON DELETE CASCADE,
  candidate_status candidate_status_type NOT NULL,
  candidate_seek_id INTEGER NOT NULL,
  UNIQUE (candidate_seek_id, candidate_id)
);

CREATE TABLE mapping_applicant_linkedin (
  id SERIAL PRIMARY KEY,
  candidate_id INTEGER NOT NULL UNIQUE REFERENCES master_applicant(id) ON DELETE CASCADE
);

CREATE TABLE master_sourcing (
  id SERIAL PRIMARY KEY,
  account_id INTEGER REFERENCES master_job_account(id) ON DELETE SET NULL,
  job_title VARCHAR(255),
  location VARCHAR(255),
  skill VARCHAR(255),
  company VARCHAR(255),
  school VARCHAR(255),
  year_graduate INTEGER,
  industry VARCHAR(255),
  keyword VARCHAR(255),
  status sourcing_status_type NOT NULL DEFAULT 'Pending',
  error_message TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT at_least_one_field_filled CHECK (
    job_title IS NOT NULL OR
    location IS NOT NULL OR
    skill IS NOT NULL OR
    company IS NOT NULL OR
    school IS NOT NULL OR
    year_graduate IS NOT NULL OR
    industry IS NOT NULL OR
    keyword IS NOT NULL
  )
);

CREATE TABLE master_sourcing_recruite (
  id INTEGER PRIMARY KEY,
  sourcing_id INTEGER REFERENCES master_sourcing(id) NOT NULL,
  name VARCHAR(255) NOT NULL,
  skill VARCHAR(255) NOT NULL,
  information JSONB,
  date_created TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


CREATE TABLE job_automation_settings (
  id SERIAL PRIMARY KEY,
  job_id INTEGER NOT NULL UNIQUE REFERENCES core_job(id) ON DELETE CASCADE,
  ai_screening BOOLEAN NOT NULL,
  ai_follow_up BOOLEAN NOT NULL,
  auto_schedule BOOLEAN NOT NULL,
  auto_reject BOOLEAN NOT NULL,
  auto_advance BOOLEAN NOT NULL,
  email_notify BOOLEAN NOT NULL,
  reject_threshold INTEGER NOT NULL,
  advance_threshold INTEGER NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE candidate_job_score (
  id                       SERIAL PRIMARY KEY,
  applicant_id             INTEGER NOT NULL REFERENCES master_applicant(id) ON DELETE CASCADE,
  job_id                   INTEGER NOT NULL REFERENCES core_job(id) ON DELETE CASCADE,
  overall_score            INTEGER NOT NULL CHECK (overall_score           BETWEEN 0 AND 100),
  skills_score             INTEGER          CHECK (skills_score            BETWEEN 0 AND 100),
  skills_reason            TEXT,
  experience_score         INTEGER          CHECK (experience_score        BETWEEN 0 AND 100),
  experience_reason        TEXT,
  career_trajectory_score  INTEGER          CHECK (career_trajectory_score BETWEEN 0 AND 100), -- unused going forward, kept for historical rows
  education_score          INTEGER          CHECK (education_score         BETWEEN 0 AND 100),
  education_reason         TEXT,
  matched_skills           JSONB,
  missing_skills           JSONB,
  custom_criteria_results  JSONB,
  rubric_snapshot          JSONB,
  role_profile             VARCHAR(50), -- unused going forward, kept for historical rows
  summary                  TEXT,
  scored_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_viewed                BOOLEAN NOT NULL DEFAULT false, -- recruiter opened the Match-tab preview modal for this score
  UNIQUE (applicant_id, job_id)
);

CREATE INDEX idx_cjs_job_score ON candidate_job_score (job_id, overall_score DESC);
CREATE INDEX idx_cjs_applicant ON candidate_job_score (applicant_id);

-- candidate_screening: parent row for the L3 candidate-detail surface.
-- 1:1 with master_candidate; tracks recruiter decision (advance/hold/reject) at
-- the (candidate, job) scope. Engine state (parse/match/done) is *derived* from
-- master_applicant.information + candidate_job_score in queries — not stored
-- here to avoid sync drift for v1.
CREATE TABLE candidate_screening (
  id              SERIAL PRIMARY KEY,
  candidate_id    INTEGER NOT NULL UNIQUE REFERENCES master_candidate(id) ON DELETE CASCADE,
  job_id          INTEGER NOT NULL REFERENCES core_job(id) ON DELETE CASCADE,
  company_id      INTEGER REFERENCES core_company(id) ON DELETE CASCADE,
  decision        VARCHAR(20),                              -- advance | hold | reject | NULL
  decision_reason TEXT,
  decided_at      TIMESTAMPTZ,
  decided_by      INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_cs_job        ON candidate_screening (job_id);
CREATE INDEX idx_cs_company    ON candidate_screening (company_id);
CREATE INDEX idx_cs_decision   ON candidate_screening (decision);

CREATE TABLE screening_qa (
  id SERIAL PRIMARY KEY,
  screening_id INTEGER NOT NULL UNIQUE REFERENCES candidate_screening(id) ON DELETE CASCADE,
  token UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(), 
  focus_area VARCHAR(50),
  language VARCHAR(20),
  num_questions INTEGER,
  questions JSONB NOT NULL,
  answers JSONB,
  application_form        JSONB,
  application_form_schema JSONB,
  status screening_qa_status_type NOT NULL DEFAULT 'draft',
  sent_at  TIMESTAMPTZ,
  responded_at TIMESTAMPTZ,
  expired_at  TIMESTAMPTZ,
  created_by  INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE candidate_interview (
  id SERIAL PRIMARY KEY,
  candidate_id INTEGER NOT NULL REFERENCES master_candidate(id) ON DELETE CASCADE,
  job_id INTEGER NOT NULL REFERENCES core_job(id)         ON DELETE CASCADE,
  company_id INTEGER REFERENCES core_company(id)              ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'setup',  -- setup | scheduled | ongoing | result | done | cancelled
  round INTEGER NOT NULL DEFAULT 1,
  current_round_id INTEGER,  -- FK added below, once interview_round exists
  scheduled_at TIMESTAMPTZ,
  decision VARCHAR(20) NOT NULL DEFAULT 'pending',  -- pending | advanced | hold | rejected
  reject_reason VARCHAR(100),
  reject_note TEXT,
  decided_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  custom_questions JSONB DEFAULT '[]'::jsonb,
  UNIQUE (candidate_id, job_id)
);
CREATE INDEX idx_ci_job     ON candidate_interview (job_id);
CREATE INDEX idx_ci_company ON candidate_interview (company_id);

-- Interview Rounds — a candidate can go through the Interview stage more
-- than once ("Interview Again"). Each round owns its own schedule +
-- scorecard so prior rounds' history is preserved instead of overwritten.
-- candidate_interview.current_round_id always points at the active round.
CREATE TABLE interview_round (
  id            SERIAL PRIMARY KEY,
  interview_id  INTEGER NOT NULL REFERENCES candidate_interview(id) ON DELETE CASCADE,
  round_number  INTEGER NOT NULL,
  status        VARCHAR(20) NOT NULL DEFAULT 'setup',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (interview_id, round_number)
);
CREATE INDEX idx_interview_round_interview ON interview_round(interview_id);

ALTER TABLE candidate_interview
  ADD CONSTRAINT fk_ci_current_round FOREIGN KEY (current_round_id) REFERENCES interview_round(id);

CREATE TABLE interview_position_prep (
  id SERIAL PRIMARY KEY,
  job_id INTEGER NOT NULL REFERENCES core_job(id) ON DELETE CASCADE,
  company_id INTEGER REFERENCES core_company(id) ON DELETE CASCADE,
  questions JSONB NOT NULL,
  rubric_items JSONB NOT NULL,
  pack_token VARCHAR(64) DEFAULT NULL,
  created_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (job_id)
);

CREATE TABLE interview_schedule (
  id SERIAL PRIMARY KEY,
  interview_id INTEGER NOT NULL REFERENCES candidate_interview(id) ON DELETE CASCADE,
  round_id INTEGER REFERENCES interview_round(id),  -- which round this session belongs to
  company_id INTEGER REFERENCES core_company(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  scheduled_at TIMESTAMPTZ NOT NULL,
  confirmed BOOLEAN NOT NULL DEFAULT false,
  confirmed_at TIMESTAMPTZ,
  confirmed_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  confirmation_note TEXT,
  created_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  status interview_status_type NOT NULL DEFAULT 'ongoing', -- interviewed | no_show | reschedule
  outcome_note TEXT,
  outcome_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- One scorecard per ROUND (not per interview) — this is what allows
-- "Interview Again" to keep prior rounds' scores instead of overwriting them.
CREATE TABLE interview_scorecard (
  id SERIAL PRIMARY KEY,
  interview_id INTEGER NOT NULL REFERENCES candidate_interview(id) ON DELETE CASCADE,
  round_id INTEGER UNIQUE REFERENCES interview_round(id),
  company_id INTEGER REFERENCES core_company(id) ON DELETE CASCADE,
  competency_scores   JSONB NOT NULL DEFAULT '{}',  -- {"HRD-01": 5, "HRD-02": 6, ...}
  competency_comments JSONB NOT NULL DEFAULT '{}',  -- {"HRD-01": "showed clear thinking..."}
  weighted_total NUMERIC(4,2),   -- computed on save, stored for Calibration sort
  review_flag BOOLEAN NOT NULL DEFAULT false,   -- true if any score <= 2
  recommendation interview_recommendation_type,
  standout_strengths TEXT,
  concerns TEXT,
  submitted_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  submitted_at TIMESTAMPTZ,
  is_draft  BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE candidate_bg (
  id SERIAL PRIMARY KEY,
  candidate_id INTEGER NOT NULL REFERENCES master_candidate(id) ON DELETE CASCADE,
  job_id INTEGER NOT NULL REFERENCES core_job(id) ON DELETE CASCADE,
  company_id INTEGER REFERENCES core_company(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'claims',  -- claims | consent | tracker | verdict | done | archived
  status_changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verdict VARCHAR(30),                            -- pass | pass_with_concerns | fail
  verdict_note JSONB,                                 
  decided_at TIMESTAMPTZ,
  decided_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  archived_reason VARCHAR(30),                            -- no_consent | consent_timeout | verdict_fail | calibration_advance
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (candidate_id, job_id)
);

CREATE TABLE bg_claim (
  id               SERIAL PRIMARY KEY,
  candidate_bg_id  INTEGER NOT NULL REFERENCES candidate_bg(id) ON DELETE CASCADE,
  claim_text       TEXT NOT NULL,
  claim_detail     TEXT,
  lane_type        VARCHAR(20) NOT NULL,  -- identity | edu | emp | cert | crim | cred | salary
  selected         BOOLEAN NOT NULL DEFAULT true,
  edited_by        INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  edited_at        TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE bg_consent (
  id SERIAL PRIMARY KEY,
  candidate_bg_id INTEGER NOT NULL UNIQUE REFERENCES candidate_bg(id) ON DELETE CASCADE,
  token UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  token_expires_at TIMESTAMPTZ,
  document JSONB,
  sent_at TIMESTAMPTZ,
  sent_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  signed_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  revoked_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  revocation_reason TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'draft',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE bg_lane (
  id SERIAL PRIMARY KEY,
  candidate_bg_id INTEGER NOT NULL REFERENCES candidate_bg(id) ON DELETE CASCADE,
  bg_claim_id INTEGER NOT NULL REFERENCES bg_claim(id) ON DELETE CASCADE,
  lane_type VARCHAR(20) NOT NULL,
  note TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'pending',
  resolved_at TIMESTAMPTZ,
  resolved_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (bg_claim_id)
);

-- =============================================================================
-- OFFER & CONTRACT MODULE
-- =============================================================================

CREATE TABLE candidate_offer (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES core_company(id) ON DELETE CASCADE,
  candidate_id INTEGER NOT NULL REFERENCES master_candidate(id) ON DELETE CASCADE,
  job_id INTEGER NOT NULL REFERENCES core_job(id) ON DELETE CASCADE,
  position_title VARCHAR(255) NOT NULL,
  contract_type contract_type_enum NOT NULL,
  offer_status offer_status_type NOT NULL DEFAULT 'draft',
  contract_status contract_status_type,
  metadata JSONB NOT NULL DEFAULT '{}',
  sent_at TIMESTAMPTZ,
  accepted_at TIMESTAMPTZ,
  rejected_at TIMESTAMPTZ,
  expired_at TIMESTAMPTZ,
  created_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (candidate_id, job_id)
);
 
CREATE INDEX idx_candidate_offer_company ON candidate_offer(company_id);
CREATE INDEX idx_candidate_offer_candidate ON candidate_offer(candidate_id);
CREATE INDEX idx_candidate_offer_job ON candidate_offer(job_id);
CREATE INDEX idx_candidate_offer_status ON candidate_offer(offer_status);
 
CREATE TABLE offer_compensation (
  id SERIAL PRIMARY KEY,
  offer_id INTEGER NOT NULL UNIQUE REFERENCES candidate_offer(id) ON DELETE CASCADE,
  base_salary NUMERIC(15,2) NOT NULL,
  allowances JSONB NOT NULL DEFAULT '{}', -- { transport, meal, health, communication, etc }
  bonus_structure JSONB NOT NULL DEFAULT '{}', -- { annual_bonus, performance_bonus, etc }
  gross_salary NUMERIC(15,2) NOT NULL, -- base + allowances
  pph21 NUMERIC(15,2) NOT NULL, -- Indonesian income tax
  bpjs_kesehatan NUMERIC(15,2) NOT NULL, -- Health insurance (employee portion)
  bpjs_ketenagakerjaan NUMERIC(15,2) NOT NULL, -- Employment insurance
  net_salary NUMERIC(15,2) NOT NULL, -- take-home pay
  calculation_metadata JSONB NOT NULL DEFAULT '{}', -- audit trail of calculation
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
 
CREATE INDEX idx_offer_compensation_offer ON offer_compensation(offer_id);
 
CREATE TABLE offer_send (
  id SERIAL PRIMARY KEY,
  offer_id INTEGER NOT NULL REFERENCES candidate_offer(id) ON DELETE CASCADE,
  document_type document_type_enum NOT NULL DEFAULT 'offer',
  token UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  token_expires_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  sent_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  revoked_at TIMESTAMPTZ,
  revoked_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  revocation_reason TEXT,
  candidate_file VARCHAR(255),
  candidate_uploaded_at TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ,
  status VARCHAR(20) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'sent', 'revoked', 'submitted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_offer_send_offer ON offer_send(offer_id, document_type);
 
CREATE TABLE offer_document (
  id SERIAL PRIMARY KEY,
  offer_id INTEGER NOT NULL REFERENCES candidate_offer(id) ON DELETE CASCADE,
  file VARCHAR(255) NOT NULL,
  method VARCHAR(20) NOT NULL DEFAULT 'upload', -- 'upload' | 'print' ('print' unused today)
  document_type document_type_enum NOT NULL DEFAULT 'offer',
  uploaded_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  uploaded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (offer_id, document_type)
);
 
CREATE TABLE company_offer_letter (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL UNIQUE REFERENCES core_company(id) ON DELETE CASCADE,
  file VARCHAR(255) NOT NULL,
  fields JSONB NOT NULL DEFAULT '[]',
  uploaded_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  uploaded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
 
CREATE TABLE offer_negotiation (
  id SERIAL PRIMARY KEY,
  offer_id INTEGER NOT NULL REFERENCES candidate_offer(id) ON DELETE CASCADE,
  initiated_by negotiation_initiator_type NOT NULL,
  message TEXT NOT NULL,
  requested_salary NUMERIC(15,2),
  response_type VARCHAR(20), -- 'accept' | 'counter' | 'decline' ('counter' unused today)
  status VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending | responded | closed ('closed' unused today)
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
 
CREATE INDEX idx_offer_negotiation_offer ON offer_negotiation(offer_id);
CREATE INDEX idx_offer_negotiation_created ON offer_negotiation(created_at DESC);
 
CREATE TABLE contract_executed_document (
  id SERIAL PRIMARY KEY,
  offer_id INTEGER NOT NULL UNIQUE REFERENCES candidate_offer(id) ON DELETE CASCADE,
  file VARCHAR(255) NOT NULL,
  uploaded_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  uploaded_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- END OFFER & CONTRACT MODULE

-- =============================================================================
-- Migration 010: Onboarding Module
-- MVP scaffold for post-offer onboarding flow
-- Created: 14 Jul 2026
-- =============================================================================

-- Main onboarding record
CREATE TABLE candidate_onboarding (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES core_company(id) ON DELETE CASCADE,
  candidate_id INTEGER NOT NULL REFERENCES master_candidate(id) ON DELETE CASCADE,
  job_id INTEGER NOT NULL REFERENCES core_job(id) ON DELETE CASCADE,
  offer_id INTEGER NOT NULL REFERENCES candidate_offer(id) ON DELETE CASCADE,
  candidate_name VARCHAR(255) NOT NULL,
  position_title VARCHAR(255) NOT NULL,
  start_date DATE NOT NULL,
  probation_duration_days INTEGER DEFAULT 90,
  probation_end_date DATE,
  current_stage VARCHAR(50) DEFAULT 'pre-boarding',
  onboarding_status VARCHAR(50) DEFAULT 'pending',
  buddy_user_id INTEGER REFERENCES master_users(id),
  buddy_name VARCHAR(255),
  manager_user_id INTEGER REFERENCES master_users(id),
  manager_name VARCHAR(255),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  preboarding_completed_at TIMESTAMP,
  day_one_started_at TIMESTAMP,
  probation_started_at TIMESTAMP,
  confirmed_at TIMESTAMP,
  terminated_at TIMESTAMP,
  CONSTRAINT unique_candidate_onboarding UNIQUE(candidate_id, offer_id)
);

CREATE INDEX idx_onboarding_company ON candidate_onboarding(company_id);
CREATE INDEX idx_onboarding_candidate ON candidate_onboarding(candidate_id);
CREATE INDEX idx_onboarding_job ON candidate_onboarding(job_id);
CREATE INDEX idx_onboarding_offer ON candidate_onboarding(offer_id);
CREATE INDEX idx_onboarding_status ON candidate_onboarding(onboarding_status);
CREATE INDEX idx_onboarding_stage ON candidate_onboarding(current_stage);
CREATE INDEX idx_onboarding_start_date ON candidate_onboarding(start_date);

-- Pre-boarding checklist items
CREATE TABLE onboarding_checklist_item (
  id SERIAL PRIMARY KEY,
  onboarding_id INTEGER NOT NULL REFERENCES candidate_onboarding(id) ON DELETE CASCADE,
  label VARCHAR(255) NOT NULL,
  category VARCHAR(50) DEFAULT 'document',
  owner VARCHAR(100) DEFAULT 'Candidate',
  status VARCHAR(50) DEFAULT 'notStarted',
  sort_order INTEGER DEFAULT 0,
  notes TEXT,
  due_date DATE,
  created_at TIMESTAMP DEFAULT NOW(),
  completed_at TIMESTAMP
);

CREATE INDEX idx_checklist_onboarding ON onboarding_checklist_item(onboarding_id);
CREATE INDEX idx_checklist_status ON onboarding_checklist_item(status);

-- Day 1 schedule
CREATE TABLE onboarding_day_one_schedule (
  id SERIAL PRIMARY KEY,
  onboarding_id INTEGER NOT NULL REFERENCES candidate_onboarding(id) ON DELETE CASCADE,
  time VARCHAR(10) NOT NULL,
  activity TEXT NOT NULL,
  sort_order INTEGER DEFAULT 0,
  completed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_schedule_onboarding ON onboarding_day_one_schedule(onboarding_id);

-- Day 1-30 milestones
CREATE TABLE onboarding_milestone (
  id SERIAL PRIMARY KEY,
  onboarding_id INTEGER NOT NULL REFERENCES candidate_onboarding(id) ON DELETE CASCADE,
  week_label VARCHAR(50),
  week_number INTEGER,
  item_label VARCHAR(255) NOT NULL,
  status VARCHAR(50) DEFAULT 'notStarted',
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  completed_at TIMESTAMP
);

CREATE INDEX idx_milestone_onboarding ON onboarding_milestone(onboarding_id);
CREATE INDEX idx_milestone_week ON onboarding_milestone(week_number);
CREATE INDEX idx_milestone_status ON onboarding_milestone(status);

-- Probation check-ins
CREATE TABLE onboarding_probation_checkin (
  id SERIAL PRIMARY KEY,
  onboarding_id INTEGER NOT NULL REFERENCES candidate_onboarding(id) ON DELETE CASCADE,
  checkin_code VARCHAR(10) NOT NULL,
  checkin_title VARCHAR(100) NOT NULL,
  scheduled_date DATE,
  status VARCHAR(50) DEFAULT 'awaiting',
  manager_note TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  completed_at TIMESTAMP
);

CREATE INDEX idx_checkin_onboarding ON onboarding_probation_checkin(onboarding_id);
CREATE INDEX idx_checkin_status ON onboarding_probation_checkin(status);

-- Welcome message
CREATE TABLE onboarding_welcome_message (
  id SERIAL PRIMARY KEY,
  onboarding_id INTEGER NOT NULL REFERENCES candidate_onboarding(id) ON DELETE CASCADE,
  from_user_id INTEGER REFERENCES master_users(id),
  from_name VARCHAR(255),
  message_text TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  CONSTRAINT unique_welcome_message UNIQUE(onboarding_id)
);

CREATE INDEX idx_welcome_onboarding ON onboarding_welcome_message(onboarding_id);

-- HRIS integration tasks
CREATE TABLE onboarding_hris_task (
  id SERIAL PRIMARY KEY,
  onboarding_id INTEGER NOT NULL REFERENCES candidate_onboarding(id) ON DELETE CASCADE,
  task_code VARCHAR(20),
  task_title VARCHAR(255) NOT NULL,
  task_description TEXT,
  status VARCHAR(50) DEFAULT 'pending',
  integration_data JSONB DEFAULT '{}'::jsonb,
  error_message TEXT,
  retry_count INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  executed_at TIMESTAMP,
  completed_at TIMESTAMP
);

CREATE INDEX idx_hris_task_onboarding ON onboarding_hris_task(onboarding_id);
CREATE INDEX idx_hris_task_status ON onboarding_hris_task(status);

CREATE TABLE lms_phase (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES core_company(id) ON DELETE CASCADE,
  seq INTEGER NOT NULL,
  label VARCHAR(100) NOT NULL,           -- e.g. "Pre-boarding", "Weeks 2-4"
  day_offset_start INTEGER NOT NULL,     -- relative to hire's start_date, e.g. -7
  day_offset_end INTEGER NOT NULL,       -- e.g. 0
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  CONSTRAINT unique_phase_seq UNIQUE (company_id, seq)
);
 
 CREATE TABLE lms_module (
  id SERIAL PRIMARY KEY,
  phase_id INTEGER NOT NULL REFERENCES lms_phase(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  category VARCHAR(50),                  -- Welcome | Tools | People | Compliance | Role | Growth
  duration_min INTEGER,
  sort_order INTEGER DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'draft',  -- draft | published -- unpublished modules never reach candidates
  created_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
 
CREATE TABLE lms_content (
  id SERIAL PRIMARY KEY,
  module_id INTEGER NOT NULL REFERENCES lms_module(id) ON DELETE CASCADE,
  seq INTEGER NOT NULL DEFAULT 0,
  content_type VARCHAR(20) NOT NULL,     -- video | quiz | pdf | slides
  title VARCHAR(255) NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
 
CREATE TABLE lms_progress (
  id SERIAL PRIMARY KEY,
  candidate_onboarding_id INTEGER NOT NULL REFERENCES candidate_onboarding(id) ON DELETE CASCADE,
  module_id INTEGER NOT NULL REFERENCES lms_module(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'locked',  -- locked | todo | active | done
  score INTEGER,                          -- best quiz score, once done
  started_at TIMESTAMP,
  completed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  CONSTRAINT unique_hire_module UNIQUE (candidate_onboarding_id, module_id)
);

CREATE TABLE onboarding_assessment (
  id SERIAL PRIMARY KEY,
  assessment_code VARCHAR(50) UNIQUE NOT NULL,   
  name VARCHAR(255) NOT NULL,
  milestone VARCHAR(20) NOT NULL,                
  duration_minutes INT,
  options JSONB NOT NULL,                       
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE onboarding_assessment_result (
  id SERIAL PRIMARY KEY,
  candidate_onboarding_id INTEGER NOT NULL REFERENCES candidate_onboarding(id) ON DELETE CASCADE,
  assessment_id INTEGER NOT NULL REFERENCES onboarding_assessment(id),
  status assessment_status_type NOT NULL DEFAULT 'in_progress',  -- reuse existing enum
  results JSONB NOT NULL,
  summary JSONB,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (candidate_onboarding_id, assessment_id)
);

CREATE TABLE onboarding_chat_conversation (
  id SERIAL PRIMARY KEY,
  candidate_onboarding_id INTEGER NOT NULL REFERENCES candidate_onboarding(id) ON DELETE CASCADE,
  company_id INTEGER REFERENCES core_company(id) ON DELETE CASCADE,
  title VARCHAR(255) DEFAULT 'Onboarding chat',
  status VARCHAR(20) NOT NULL DEFAULT 'active',  -- active | archived
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE onboarding_chat_message (
  id SERIAL PRIMARY KEY,
  conversation_id INTEGER NOT NULL REFERENCES onboarding_chat_conversation(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  retrieved_context JSONB, 
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE onboarding_source (
  id SERIAL PRIMARY KEY,
  company_id INTEGER REFERENCES core_company(id) ON DELETE CASCADE,
  file VARCHAR(255),               
  status VARCHAR(20) NOT NULL DEFAULT 'pending',  
  chunk_count INTEGER DEFAULT 0,
  weaviate_source_key VARCHAR(255),                
  error_message TEXT,
  uploaded_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE onboarding_certificate (
  id SERIAL PRIMARY KEY,
  onboarding_id INT NOT NULL REFERENCES candidate_onboarding(id),
  company_id INT NOT NULL,
  phase_id INT NULL,      
  title VARCHAR(255) NOT NULL,
  issued_at TIMESTAMP NOT NULL DEFAULT now(),
  UNIQUE (onboarding_id, phase_id)
);

-- =============================================================================
-- END ONBOARDING MODULE
-- =============================================================================

CREATE INDEX idx_applicant_information_gin
  ON master_applicant USING GIN (information jsonb_path_ops);

-- pg_trgm indexes for fuzzy / typo-tolerant search on master_applicant text columns.
CREATE INDEX idx_applicant_name_trgm          ON master_applicant USING GIN (name          gin_trgm_ops);
CREATE INDEX idx_applicant_last_position_trgm ON master_applicant USING GIN (last_position gin_trgm_ops);
CREATE INDEX idx_applicant_education_trgm     ON master_applicant USING GIN (education     gin_trgm_ops);
CREATE INDEX idx_applicant_address_trgm       ON master_applicant USING GIN (address       gin_trgm_ops);

CREATE TABLE master_skill_alias (
  alias        VARCHAR(100) PRIMARY KEY,
  canonical    VARCHAR(100) NOT NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_skill_alias_canonical ON master_skill_alias (canonical);

CREATE TABLE candidate_stages(
  id SERIAL PRIMARY KEY,
  candidate_id INTEGER NOT NULL REFERENCES master_candidate(id) ON DELETE CASCADE,
  job_stage_id INTEGER NOT NULL REFERENCES job_stage(id) ON DELETE CASCADE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  decision JSONB NOT NULL
);

CREATE TABLE master_assessment(
  id SERIAL PRIMARY KEY,
  assessment_code VARCHAR(50) UNIQUE NOT NULL, -- 'myralix_battery_a', 'disc', 'bigfive'
  name VARCHAR(255) NOT NULL,
  description TEXT,
  duration_minutes INT,  
  options JSONB NOT NULL,
  is_active BOOLEAN DEFAULT true,  
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- candidate_assessment_id's FK is added further below, once
-- candidate_assessment itself exists (this table is created first in file
-- order). assessment_id stays a real column here, not collapsed onto the
-- parent — a candidate can have more than one result row under the same
-- candidate_assessment (e.g. a separate Insights result alongside their
-- main battery), so "which battery this particular result is for" can't
-- be derived from the parent alone.
CREATE TABLE core_applicant_assessment(
  id SERIAL PRIMARY KEY,
  candidate_assessment_id INTEGER NOT NULL,
  assessment_id INT REFERENCES master_assessment(id),
  status assessment_status_type NOT NULL DEFAULT 'in_progress',
  results JSONB NOT NULL, -- HASIL LENGKAP (raw data + detail scoring)
  summary JSONB, -- HASIL SINGKAT (untuk quick view)
  narrative_report TEXT, -- laporan naratif lengkap (beberapa paragraf)
  strengths TEXT, -- kekuatan kandidat (bullet points)
  development_areas TEXT, -- area pengembangan (bullet points)
  recommended_roles TEXT, -- rekomendasi posisi yang sesuai (bullet points)
  ai_section_narratives JSONB, -- per-subtest AI interpretations: { tk, bigfive, disc, holland, ... }
  ai_evidence_bundle JSONB, -- deterministic anchors fed to the LLM (audit + regenerate)
  ai_report_status TEXT, -- pending | generating | completed | failed (NULL on legacy rows; resolved to 'not_generated' in JS)
  ai_report_generated_at TIMESTAMP,
  ai_report_error TEXT, -- last failure reason, surfaced in UI; cleared on next successful generation

  started_at TIMESTAMP,
  completed_at TIMESTAMPTZ,
  assessment_date DATE NOT NULL DEFAULT   CURRENT_DATE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (candidate_assessment_id, assessment_id)
);
CREATE INDEX idx_applicant_assessment ON core_applicant_assessment(candidate_assessment_id);
CREATE INDEX idx_assessment_date      ON core_applicant_assessment(assessment_date);
CREATE INDEX idx_assessment_type      ON core_applicant_assessment(assessment_id);

-- Normalized question bank (replaces hardcoded per-battery JS data files) + candidate
-- answer/score persistence (previously discarded after scoring — only the final
-- aggregate landed in core_applicant_assessment.results/summary above).
CREATE TYPE question_type_enum AS ENUM (
  'mc', 'input', 'likert', 'forced_choice_pair', 'forced_choice_quad',
  'scenario_mc', 'yes_no', 'trichotomous_rated'
);

-- One row per atomic, independently-timed testable unit (e.g. GI and KA are separate
-- rows even though both are commonly labeled "tk" — group_key carries that label).
CREATE TABLE assessment_subtest (
  id SERIAL PRIMARY KEY,
  assessment_id INT NOT NULL REFERENCES master_assessment(id),
  subtest_key   VARCHAR(20) NOT NULL,
  group_key     VARCHAR(20),
  name          VARCHAR(255) NOT NULL,
  weight        NUMERIC,
  time_limit_seconds INT,
  order_index   INT NOT NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (assessment_id, subtest_key)
);

CREATE TABLE assessment_question (
  id SERIAL PRIMARY KEY,
  subtest_id    INT NOT NULL REFERENCES assessment_subtest(id),
  question_type question_type_enum NOT NULL,
  order_index   INT NOT NULL,
  content       JSONB NOT NULL,
  is_active     BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (subtest_id, order_index)
);

CREATE TABLE assessment_answer (
  id           SERIAL PRIMARY KEY,
  result_id    INT NOT NULL REFERENCES core_applicant_assessment(id) ON DELETE CASCADE,
  question_id  INT NOT NULL REFERENCES assessment_question(id),
  answer       JSONB NOT NULL,
  is_correct   BOOLEAN,
  score_earned NUMERIC,
  answered_at  TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (result_id, question_id)
);

-- One row per (attempt, subtest) — written once, when the candidate finishes that
-- subtest, from the same client-side scoring pass that also feeds
-- core_applicant_assessment.results.by_subtest at final submit.
CREATE TABLE assessment_score (
  id          SERIAL PRIMARY KEY,
  result_id   INT NOT NULL REFERENCES core_applicant_assessment(id) ON DELETE CASCADE,
  subtest_id  INT NOT NULL REFERENCES assessment_subtest(id),
  score       JSONB NOT NULL,
  computed_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (result_id, subtest_id)
);

CREATE TABLE assessment_sessions(
  id SERIAL PRIMARY KEY,
  token UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  battery battery_type NOT NULL,
  candidate_id  INTEGER REFERENCES master_candidate(id) ON DELETE SET NULL,
  job_id INTEGER REFERENCES core_job(id) ON DELETE SET NULL,
  created_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  status status_session_type NOT NULL DEFAULT 'invited',
  expired_at TIMESTAMP NOT NULL,
  submitted_at TIMESTAMP,
  revoked_by INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  revoked_at TIMESTAMP,
  notes TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Unified decision info for external and internal assessment.
CREATE TABLE candidate_assessment (
  id              SERIAL PRIMARY KEY,
  candidate_id    INTEGER NOT NULL REFERENCES master_candidate(id) ON DELETE CASCADE,
  job_id          INTEGER NOT NULL REFERENCES core_job(id) ON DELETE CASCADE,
  company_id      INTEGER REFERENCES core_company(id) ON DELETE CASCADE,
  assessment_id   INTEGER REFERENCES master_assessment(id),
  status          VARCHAR(20) NOT NULL DEFAULT 'pending',
  decision        VARCHAR(20),                              -- advance | hold | reject
  decision_reason TEXT,
  decided_at      TIMESTAMPTZ,
  decided_by      INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (candidate_id, job_id)
);
CREATE INDEX idx_ca_job      ON candidate_assessment (job_id);
CREATE INDEX idx_ca_company  ON candidate_assessment (company_id);
CREATE INDEX idx_ca_decision ON candidate_assessment (decision);

ALTER TABLE core_applicant_assessment
  ADD CONSTRAINT core_applicant_assessment_candidate_assessment_id_fkey
  FOREIGN KEY (candidate_assessment_id) REFERENCES candidate_assessment(id) ON DELETE CASCADE;

-- external candidate assessment detailed
CREATE TABLE candidate_external_assessment (
  id                      SERIAL PRIMARY KEY,
  candidate_assessment_id INTEGER NOT NULL UNIQUE REFERENCES candidate_assessment(id) ON DELETE CASCADE,
  assessment_url          TEXT NOT NULL,
  sent_at                 TIMESTAMPTZ,
  sent_by                 INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Interview Pack ──────────────────────────────────────────────────────────
DROP TABLE IF EXISTS interview_pack_outcome CASCADE;
DROP TABLE IF EXISTS interview_pack_candidate CASCADE;
DROP TABLE IF EXISTS interview_pack CASCADE;

CREATE TABLE interview_pack (
  id                SERIAL PRIMARY KEY,
  company_id        INTEGER REFERENCES core_company(id) ON DELETE CASCADE,
  job_id            INTEGER NOT NULL REFERENCES core_job(id) ON DELETE CASCADE,
  title             VARCHAR(255) NOT NULL DEFAULT 'Interview Round',
  batch_code        VARCHAR(50),
  interviewer_name  VARCHAR(255) NOT NULL,
  window_start      DATE,
  window_end        DATE,
  token             UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  status            VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'submitted')),
  rubric_snapshot   JSONB NOT NULL,
  questions_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  submitted_at      TIMESTAMP,
  created_by        INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_interview_pack_company ON interview_pack(company_id, created_at DESC);
CREATE INDEX idx_interview_pack_job     ON interview_pack(job_id);
CREATE INDEX idx_interview_pack_token   ON interview_pack(token);

CREATE TABLE interview_pack_candidate (
  id              SERIAL PRIMARY KEY,
  pack_id         INTEGER NOT NULL REFERENCES interview_pack(id) ON DELETE CASCADE,
  applicant_id    INTEGER NOT NULL REFERENCES master_applicant(id) ON DELETE CASCADE,
  round_id        INTEGER REFERENCES interview_round(id),  -- which interview round this pack entry belongs to
  sort_order      INTEGER NOT NULL DEFAULT 0,
  interview_date  DATE,
  interview_time  TIME,
  created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE(pack_id, applicant_id)
);
CREATE INDEX idx_ipc_pack ON interview_pack_candidate(pack_id, sort_order);
CREATE INDEX idx_ipc_round ON interview_pack_candidate(round_id);

CREATE TABLE interview_pack_outcome (
  id               SERIAL PRIMARY KEY,
  pack_id          INTEGER NOT NULL REFERENCES interview_pack(id) ON DELETE CASCADE,
  pack_candidate_id INTEGER NOT NULL REFERENCES interview_pack_candidate(id) ON DELETE CASCADE,
  scores           JSONB DEFAULT '{}',
  weighted_total   NUMERIC(4,2),
  recommendation   VARCHAR(10) CHECK (recommendation IN ('advance', 'hold', 'reject')),
  strengths        TEXT,
  concerns         TEXT,
  question_notes   JSONB DEFAULT '{}',
  created_at       TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE(pack_id, pack_candidate_id)
);
CREATE INDEX idx_ipo_pack ON interview_pack_outcome(pack_id);


-- =============================================================================
-- PEOPLE HUB (merged from ai_lab)
-- =============================================================================

CREATE TABLE employee_import (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES core_company(id) ON DELETE CASCADE,
  file_name VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE master_employee (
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
CREATE INDEX idx_master_employee_company ON master_employee (company_id);

CREATE TABLE employee_ai_summary (
  employee_id INTEGER PRIMARY KEY REFERENCES master_employee(id) ON DELETE CASCADE,
  summary TEXT NOT NULL,
  generated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE reminder_review (
  id SERIAL PRIMARY KEY,
  employee_id INTEGER NOT NULL REFERENCES master_employee(id) ON DELETE CASCADE,
  jenis VARCHAR(20) NOT NULL CHECK (jenis IN ('kontrak', 'percobaan')),
  due_date DATE NOT NULL,
  reviewed_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (employee_id, jenis, due_date)
);

CREATE TABLE employee_change (
  id SERIAL PRIMARY KEY,
  employee_id INTEGER NOT NULL REFERENCES master_employee(id) ON DELETE CASCADE,
  import_id INTEGER REFERENCES employee_import(id) ON DELETE SET NULL,
  old_value JSONB NOT NULL,
  new_value JSONB NOT NULL,
  changed_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE attendance_import (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES core_company(id) ON DELETE CASCADE,
  file_name VARCHAR(255) NOT NULL,
  mapping JSONB,
  undo JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  undone_at TIMESTAMP
);

CREATE TABLE attendance_day (
  id SERIAL PRIMARY KEY,
  employee_id INTEGER NOT NULL REFERENCES master_employee(id) ON DELETE CASCADE,
  tgl DATE NOT NULL,
  status VARCHAR(20) NOT NULL CHECK (status IN ('Hadir', 'Dinas Luar', 'WFH', 'Cuti', 'Sakit', 'Izin', 'Alpa')),
  jam_masuk TIME,
  jam_pulang TIME,
  ket VARCHAR(255),
  source VARCHAR(20) NOT NULL DEFAULT 'mesin' CHECK (source IN ('mesin', 'pwa', 'pengajuan', 'hr')),
  import_id INTEGER REFERENCES attendance_import(id) ON DELETE SET NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (employee_id, tgl)
);
CREATE INDEX idx_attendance_day_tgl ON attendance_day (tgl);

CREATE TABLE attendance_scan (
  id SERIAL PRIMARY KEY,
  employee_id INTEGER NOT NULL REFERENCES master_employee(id) ON DELETE CASCADE,
  time TIMESTAMPTZ NOT NULL,
  type VARCHAR(3) NOT NULL CHECK (type IN ('in', 'out')),
  geo_status VARCHAR(20) NOT NULL DEFAULT 'unavailable' CHECK (geo_status IN ('ok', 'denied', 'unavailable', 'lookup_failed')),
  geo_label VARCHAR(255),
  geo_accuracy INTEGER
);
CREATE INDEX idx_attendance_scan_employee_time ON attendance_scan (employee_id, time);

CREATE TABLE pin_mapping (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES core_company(id) ON DELETE CASCADE,
  pin VARCHAR(30) NOT NULL,
  employee_id INTEGER NOT NULL REFERENCES master_employee(id) ON DELETE CASCADE,
  UNIQUE (company_id, pin)
);

CREATE TABLE leave_request (
  id SERIAL PRIMARY KEY,
  employee_id INTEGER NOT NULL REFERENCES master_employee(id) ON DELETE CASCADE,
  jenis VARCHAR(20) NOT NULL,
  tgl_mulai DATE NOT NULL,
  tgl_selesai DATE NOT NULL,
  alasan VARCHAR(255),
  status VARCHAR(20) NOT NULL DEFAULT 'Menunggu atasan',
  token UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  token_expires_at TIMESTAMP,
  catatan_atasan VARCHAR(255),
  decided_by INTEGER REFERENCES master_employee(id) ON DELETE SET NULL,
  decided_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_leave_request_employee ON leave_request (employee_id);
CREATE INDEX idx_leave_request_tgl ON leave_request (tgl_mulai, tgl_selesai);

CREATE TABLE leave_balance (
  id SERIAL PRIMARY KEY,
  employee_id INTEGER NOT NULL REFERENCES master_employee(id) ON DELETE CASCADE,
  tahun INTEGER NOT NULL,
  terpakai_awal INTEGER NOT NULL DEFAULT 0,
  penyesuaian INTEGER NOT NULL DEFAULT 0,
  catatan VARCHAR(255),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (employee_id, tahun)
);

-- =============================================================================
-- ASK HR
-- =============================================================================
CREATE TABLE policy_document (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES core_company(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  doc_type VARCHAR(20) NOT NULL,
  effective_from DATE,
  status VARCHAR(10) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  file VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE policy_article (
  id SERIAL PRIMARY KEY,
  document_id INTEGER NOT NULL REFERENCES policy_document(id) ON DELETE CASCADE,
  seq INTEGER NOT NULL,
  content TEXT NOT NULL
);

CREATE TABLE policy_chat_message (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES core_company(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES master_users(id) ON DELETE CASCADE,
  role VARCHAR(10) NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  sources JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_policy_chat_user ON policy_chat_message (user_id, id);