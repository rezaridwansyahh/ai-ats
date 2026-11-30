-- Migration 030: repoint core_applicant_assessment through candidate_assessment
--
-- core_applicant_assessment previously pointed directly at master_candidate.
-- It now points at candidate_assessment instead (the same decision-parent
-- table introduced in migration 029) — this gives internal-battery results
-- job context (job_id, previously absent entirely) and a connection to the
-- Assessment stage's decision state.
--
-- assessment_id STAYS on this table — it is NOT collapsed onto the parent.
-- A candidate can legitimately have more than one result row under the
-- same candidate_assessment (e.g. a separate Insights result alongside
-- their main battery — confirmed against live data before writing this),
-- so "which battery this particular result is for" can't be derived from
-- the parent alone. Only candidate_id moves up, since that's always 1:1
-- with job_id in this schema (one master_candidate row per job
-- application) regardless of how many battery results exist under it.
--
-- Note: this project's DB reset flow (node src/db/run-script.js) only runs
-- setup.sql, not this migrations/ folder — the equivalent change has
-- already been baked directly into setup.sql. This file exists only for
-- anyone upgrading an existing database without a full reset.

BEGIN;

ALTER TABLE core_applicant_assessment ADD COLUMN IF NOT EXISTS candidate_assessment_id INTEGER
  REFERENCES candidate_assessment(id) ON DELETE CASCADE;

-- Backfill: one candidate_assessment parent per distinct candidate that
-- has existing results, picking the earliest result's assessment_id to
-- seed the parent's own assessment_id (informational only — see the note
-- in assessment-battery-result.model.js#create for why this is an
-- accepted, narrow ambiguity rather than a bug).
INSERT INTO candidate_assessment (candidate_id, job_id, company_id, assessment_id, status)
SELECT DISTINCT ON (mc.id) mc.id, mc.job_id, cj.company_id, caa.assessment_id, 'pending'
FROM core_applicant_assessment caa
JOIN master_candidate mc ON mc.id = caa.candidate_id
JOIN core_job cj ON cj.id = mc.job_id
ORDER BY mc.id, caa.created_at ASC
ON CONFLICT (candidate_id, job_id) DO NOTHING;

-- Link every existing result to its new parent.
UPDATE core_applicant_assessment caa
SET candidate_assessment_id = ca.id
FROM candidate_assessment ca
WHERE ca.candidate_id = caa.candidate_id
  AND caa.candidate_assessment_id IS NULL;

ALTER TABLE core_applicant_assessment ALTER COLUMN candidate_assessment_id SET NOT NULL;

ALTER TABLE core_applicant_assessment DROP CONSTRAINT IF EXISTS core_applicant_assessment_candidate_id_assessment_id_key;
ALTER TABLE core_applicant_assessment ADD CONSTRAINT caa_candidate_assessment_id_assessment_id_key
  UNIQUE (candidate_assessment_id, assessment_id);

DROP INDEX IF EXISTS idx_applicant_assessment;
CREATE INDEX idx_applicant_assessment ON core_applicant_assessment(candidate_assessment_id);

-- candidate_id dropped last, once nothing references it anymore.
ALTER TABLE core_applicant_assessment DROP COLUMN candidate_id;

COMMIT;
