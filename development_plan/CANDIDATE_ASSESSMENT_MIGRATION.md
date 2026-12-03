# Candidate Assessment — Decision-Parent Migration

**Status:** Phase 1 and Phase 2 complete
**Module:** Assessment (internal batteries + external third-party path)

---

## BACKGROUND

The Assessment pipeline stage had no decision-parent table of its own. Every
other stage follows the same pattern — one table that owns `status`,
`decision`, `decision_reason`, `decided_at`, `decided_by` for that stage,
keyed by `(candidate_id, job_id)`:

- Screening & Matching → `candidate_screening`
- Interview → `candidate_interview`
- Background Check → `candidate_bg`
- Offering & Contract → `candidate_offer`

Assessment never got one. Instead, the external (third-party) battery path
had its own ad-hoc decision columns bolted onto `candidate_external_assessment`,
and the internal battery path had no decision tracking at all — only a raw
result row (`core_applicant_assessment`) with no job context and no decision
state.

Separately, advancing a candidate's pipeline stage (`addStage`/`advanceBulk`)
auto-creates a row in the next stage's table for Interview, Background Check,
and Offering & Contract — but has no case for Assessment at all, since there
was no table to create a row in.

This migration introduces that missing table and folds the external path's
decision tracking into it. It does **not** yet touch the internal battery
result flow — see "Not done" below.

---

## STEP 1 — Design the parent table

Modeled directly on `candidate_screening`, with one addition: `assessment_id`,
a nullable FK to `master_assessment` (the catalog of internal battery types —
DISC, Big Five, Myralix Battery A–D, etc.).

- `assessment_id` set → an internal battery was chosen.
- `assessment_id` NULL → the external (third-party) path. `master_assessment`
  is a catalog of real scoring configs (duration, question-set options), not
  a sentinel list, so there is deliberately no fake "External" row inserted
  into it — NULL is the correct signal instead.

```sql
CREATE TABLE candidate_assessment (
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
```

## STEP 2 — Migrate the external path onto it

`candidate_external_assessment` previously carried its own
`candidate_id`/`job_id`/`company_id`/`status`/`decision`/`decided_at`/`decided_by`.
All of that moves up to `candidate_assessment`; the table is trimmed down to
just its external-specific detail (`assessment_url`, `sent_at`, `sent_by`)
behind a single `candidate_assessment_id` FK — the same shape `screening_qa`
already has relative to `candidate_screening`.

- `backend/src/db/migrations/029_candidate_assessment.sql` — creates
  `candidate_assessment`, backfills it from every existing
  `candidate_external_assessment` row, links the two tables, then drops the
  now-redundant columns from `candidate_external_assessment`.
- `backend/src/db/setup.sql` — same end state, applied directly (this
  project's reset flow runs `setup.sql` only, not the `migrations/` folder;
  that folder is for upgrading an existing database without a full reset).

Existing data was carried forward, not discarded — verified against the
live dev database before and after.

## STEP 3 — Update the one caller that reads the old shape

`external.model.js` owns `candidate_external_assessment`. Its `upsert`,
`markSent`, and `recordDecision` methods now write through to the parent
row's `candidate_assessment` table instead of their own now-removed
columns. Every method keeps returning the exact same combined shape callers
already expected (joining back through the parent for reads), so
`external.service.js` — the actual business logic (invite emails, decision
validation, pipeline-advance trigger) — needed **no changes at all**.

`candidate-pipeline.model.js`'s own current-step query, which previously
read `candidate_external_assessment.status` directly, was updated to read
`candidate_assessment.status` instead — a one-line table-name swap, since
the new parent table carries `candidate_id`/`job_id` directly (the trimmed
external table no longer does).

## STEP 4 — Give `candidate_assessment` a single owner

Initially placed in its own `candidate-assessment` model/folder. This was
inconsistent with every other stage in the codebase, where one module (named
after the stage, never prefixed `candidate-`) owns both the stage's
workboard queries and its decision table together — e.g. `interview.model.js`
owns both `getWorkboardData` and all `candidate_interview` CRUD in one file.

Consolidated: `candidate_assessment`'s CRUD
(`findOrCreateCandidateAssessment`, `getCandidateAssessmentById`,
`getCandidateAssessmentByCandidateJob`, `setCandidateAssessmentStatus`,
`recordCandidateAssessmentDecision`) now lives directly in the existing
`assessment.model.js`, alongside its workboard queries. The separate folder
was removed.

## STEP 5 — New endpoint: resolve a job's configured battery

`core_job.assessment_battery` holds exactly one value per job (`A`–`D`, `I`,
`T`, or `External`) — the battery that job's candidates take. Nothing
exposed this resolved against the `master_assessment` catalog.

Added `GET /api/assessment/:jobId` → `assessment.service.js#getBatteryForJob`
→ resolves the job's battery letter to its `master_assessment` row (or
reports `is_external: true` for jobs on the third-party path). The
letter→id mapping (previously duplicated as a local constant inside
`assessment-battery-result.service.js`) was extracted to a shared
`assessment-battery.constants.js` so there is one source of truth instead of
risking a second copy drifting out of sync.

Added after the module's existing `/workboard` and `/job/:job_id` routes,
not before — that file's own routing order matters (a bare `/:jobId` route
registered first would swallow `/workboard` as if `jobId` were literally
`"workboard"`).

## STEP 6 — Rename for the same reason as Step 4

Two unrelated things were both called "pipeline," one level apart in
folder structure, which was the original source of confusion that started
this work: `src/modules/pipeline/` (a job's stage *template/configuration* —
what stages exist and in what order) versus `src/modules/candidate-pipeline/`
(moving an individual candidate through those stages). Renamed the former to
`job-stage` (it owns `job_stage` rows scoped by `job_id`, distinct from
`template-stage`'s rows scoped by `master_id`) and grouped it with
`stage-category`/`template-stage` — the three pure stage-*definition*
modules — under a new `src/modules/stages/` directory.

`candidate-pipeline` was deliberately **not** moved into that directory —
most of what it owns (candidate CRUD, email sending, dashboard stats) isn't
about stage definitions at all; its real peer group is `screening`/
`interview`/`background-check`/`offer`, not `stages/`.

## STEP 7 — Test coverage

`backend/test/assessment/candidate-assessment.test.js` (integration test,
real Postgres, `node:test`) — the create → sent → decided lifecycle through
`assessment.model.js`'s new methods, plus a dedicated check that calling
`findOrCreateCandidateAssessment` a second time for the same
`(candidate_id, job_id)` returns the existing row and does not reset a
decision already recorded on it.

Run with `npm test` (backend) or `node --test test/assessment/candidate-assessment.test.js`
directly.

## STEP 8 — Repoint `core_applicant_assessment` (internal battery results)

`core_applicant_assessment` previously pointed directly at `master_candidate`,
with no `job_id` and no connection to `candidate_assessment` at all.

Turned out smaller than first estimated: `master_candidate` is already 1:1
with `job_id` (one row per job application), so every **read** method
(`getByParticipantAndAssessment`, `getLatestByParticipantAssessment`,
`getActiveByParticipantAssessment`, `getByParticipantId`, `getForUpdate`)
keeps its exact same `(candidate_id, assessment_id)` signature — only the
`FROM`/`WHERE` inside each query changes to go through `candidate_assessment`.
`getForUpdate` locks only the result row (`FOR UPDATE OF caa`), not the
shared parent row other flows may need to touch concurrently.

Only `create` has real new logic: it resolves `job_id`/`company_id` from
`master_candidate`/`core_job` using the `candidate_id` it already receives,
calls `assessmentModel.findOrCreateCandidateAssessment(...)` to get-or-create
the parent, then inserts using `candidate_assessment_id`. Its own public
signature is unchanged.

**Net result: zero changes to `assessment-battery-result.service.js`,
`portal-assessment.service.js`, or `battery-pregen.service.js`** — confined
entirely to `assessment-battery-result.model.js`, plus the table migration
itself (`030_core_applicant_assessment.sql` + `setup.sql`).

**One design correction made while checking real data before migrating**:
the original plan assumed `assessment_id` could move entirely onto
`candidate_assessment` and be dropped from `core_applicant_assessment` as
redundant. Checking actual dev data first caught that this was wrong — one
candidate had two legitimate result rows under the same job application
(an Insights result and a separate Battery A result). A candidate can have
more than one result under one `candidate_assessment` parent, so
`assessment_id` **stays** on `core_applicant_assessment` (it answers "which
battery is *this specific result* for," which the parent can't answer on
its own) and the new uniqueness constraint is `(candidate_assessment_id,
assessment_id)` — a direct repoint of the original `(candidate_id,
assessment_id)` constraint, not a tightening of it. The parent's own
`assessment_id` stays what it was always meant to be: the one battery a
job is configured to use for advancing the stage, which is informational
at the parent level, not a second source of truth for individual results.

Verified against live data: both of that candidate's results still resolve
correctly and independently after the migration, and the full `startAttempt`
flow was exercised live through the real, unmodified service.

---

## NOT DONE

**No side-effect case for "Assessment" in `advanceBulk`/`addStage` yet.**
Advancing a candidate into the Assessment stage still creates nothing
automatically (unlike Interview/Background Check/Offering & Contract, which
each auto-create their stage's row). Candidates still only appear in the
Assessment workboard by virtue of their current pipeline stage's category —
nothing yet creates a `candidate_assessment` row at that point. Adding that
case is straightforward now that the table exists
(`assessmentModel.findOrCreateCandidateAssessment({..., assessment_id: null})`),
but has not been wired in.

**No frontend UI uses any of this yet.** `GET /api/assessment/:jobId` and
`GET /api/question` (the full battery catalog) are both live and tested, but
nothing in the UI calls either — there is no "pick a battery to send" picker
built on top of them.
