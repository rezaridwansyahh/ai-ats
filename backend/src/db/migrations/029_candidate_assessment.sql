-- Migration 029: candidate_assessment — unified decision-parent for the
-- Assessment pipeline stage, covering both the internal battery path and
-- the external (third-party) path under one row, same role
-- candidate_screening plays for Screening & Matching.
--
-- assessment_id is nullable: a real master_assessment.id means an internal
-- battery was chosen; NULL means the external path. There's no "External"
-- row in master_assessment — that table is a catalog of real scoring
-- configs (duration, options), not a sentinel list — so NULL is the
-- correct signal here rather than a fake catalog entry.
--
-- candidate_external_assessment's existing decision/status data is
-- migrated into the new table, then that table is trimmed down to just
-- its external-specific detail fields (assessment_url, sent_at, sent_by)
-- behind a candidate_assessment_id FK — the same relationship screening_qa
-- has to candidate_screening (single FK + UNIQUE, no candidate_id of its
-- own).

BEGIN;

CREATE TABLE IF NOT EXISTS candidate_assessment (
  id              SERIAL PRIMARY KEY,
  candidate_id    INTEGER NOT NULL REFERENCES master_candidate(id) ON DELETE CASCADE,
  job_id          INTEGER NOT NULL REFERENCES core_job(id) ON DELETE CASCADE,
  company_id      INTEGER REFERENCES core_company(id) ON DELETE CASCADE,
  assessment_id   INTEGER REFERENCES master_assessment(id),
  status          VARCHAR(20) NOT NULL DEFAULT 'pending',
  decision        VARCHAR(20),
  decision_reason TEXT,
  decided_at      TIMESTAMPTZ,
  decided_by      INTEGER REFERENCES master_users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (candidate_id, job_id)
);
CREATE INDEX IF NOT EXISTS idx_ca_job      ON candidate_assessment (job_id);
CREATE INDEX IF NOT EXISTS idx_ca_company  ON candidate_assessment (company_id);
CREATE INDEX IF NOT EXISTS idx_ca_decision ON candidate_assessment (decision);

-- Backfill: one candidate_assessment row per existing external-assessment
-- row, carrying its decision state forward. assessment_id stays NULL.
INSERT INTO candidate_assessment (candidate_id, job_id, company_id, status, decision, decided_at, decided_by, created_at, updated_at)
SELECT candidate_id, job_id, company_id, status, decision, decided_at, decided_by, created_at, updated_at
FROM candidate_external_assessment
ON CONFLICT (candidate_id, job_id) DO NOTHING;

-- Link each external detail row to its new parent.
ALTER TABLE candidate_external_assessment ADD COLUMN IF NOT EXISTS candidate_assessment_id INTEGER REFERENCES candidate_assessment(id) ON DELETE CASCADE;

UPDATE candidate_external_assessment cea
SET candidate_assessment_id = ca.id
FROM candidate_assessment ca
WHERE ca.candidate_id = cea.candidate_id AND ca.job_id = cea.job_id
  AND cea.candidate_assessment_id IS NULL;

ALTER TABLE candidate_external_assessment ALTER COLUMN candidate_assessment_id SET NOT NULL;
ALTER TABLE candidate_external_assessment ADD CONSTRAINT candidate_external_assessment_candidate_assessment_id_key UNIQUE (candidate_assessment_id);

-- Trim the now-redundant columns — fully superseded by the FK to the parent.
ALTER TABLE candidate_external_assessment DROP COLUMN IF EXISTS status;
ALTER TABLE candidate_external_assessment DROP COLUMN IF EXISTS decision;
ALTER TABLE candidate_external_assessment DROP COLUMN IF EXISTS decided_at;
ALTER TABLE candidate_external_assessment DROP COLUMN IF EXISTS decided_by;
ALTER TABLE candidate_external_assessment DROP COLUMN IF EXISTS candidate_id;
ALTER TABLE candidate_external_assessment DROP COLUMN IF EXISTS job_id;
ALTER TABLE candidate_external_assessment DROP COLUMN IF EXISTS company_id;

COMMIT;
