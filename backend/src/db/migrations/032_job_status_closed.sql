-- Migration 032: add 'Closed' to status_type
-- Lets a recruiter manually mark a job as no longer hiring (position filled
-- or cancelled), independent of the automatic 'Expired'/'Failed' states.
-- portal-careers already restricts the public careers list and application
-- submission to status = 'Active', so a Closed job stops accepting new
-- applications the same way an Expired one does — no other code change
-- needed for that behavior.
--
-- Idempotent: ADD VALUE IF NOT EXISTS is safe to re-run.

BEGIN;

ALTER TYPE status_type ADD VALUE IF NOT EXISTS 'Closed';

COMMIT;
