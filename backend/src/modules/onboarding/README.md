# Onboarding Module

Backend for the **Onboarding** stage of Smart Recruitment: what happens after a candidate accepts the offer and signs the contract.

1. **Pre-boarding** (before day one) — document checklist, day-one schedule, welcome message
2. **Day 1–30** — weekly milestones, buddy, check-ins
3. **Probation** (90 days) — D30 / D60 / D90 check-ins, manager evaluation, then `confirmed`

Related modules:

| Module | Prefix | Purpose |
|--------|--------|---------|
| `onboarding/` (this) | `/api/onboarding` | Onboarding record, checklist, schedule, milestones, probation |
| `onboarding-lms/` | `/api/onboarding-lms` | Curriculum builder (phases → modules → content, file uploads) and per-hire progress |
| `portal-onboarding/` | `/api/portal-onboarding` | New-hire portal (email login, curriculum, journey, certificates) — own JWT, no staff login |
| `onboarding assessment/` | `/api/onboarding-assessment-result`, `/api/onboarding-question` | Assessments inside the curriculum |
| `chat-bot/` | `/api/chat-bot/{source,conversation,message}` | Onboarding assistant (OpenAI + Weaviate) over uploaded sources |

All staff routes sit behind `requireApp('smart-recruitment')` in `app.js`.

## Database

Tables are in `backend/src/db/setup.sql` (the source of truth for a fresh install):

- `candidate_onboarding` — main record (one per candidate per offer), `current_stage`
- `onboarding_checklist_item`, `onboarding_day_one_schedule`, `onboarding_milestone`, `onboarding_probation_checkin`, `onboarding_welcome_message`, `onboarding_hris_task`
- LMS: `lms_phase`, `lms_module`, `lms_content`, `lms_progress`, `onboarding_certificate`
- Assessment & assistant: `onboarding_assessment`, `onboarding_assessment_result`, `onboarding_chat_conversation`, `onboarding_chat_message`, `onboarding_source`

`backend/src/db/migrations/010_onboarding_module.sql` patches a database that predates the module.

## API (`/api/onboarding`)

Permission: module `Offer & Onboard`, menu `Onboarding` (seeded in `backend/src/db/data/`).

| Method | Path | Permission |
|--------|------|-----------|
| GET | `/workboard` | read — all onboarding records of the company |
| GET | `/job/:job_id` | read |
| GET | `/:onboarding_id` | read — detail with checklist, schedule, milestones, probation, welcome |
| POST | `/create` | create — also generates the default template (below) |
| PUT | `/:onboarding_id/checklist/:item_id` | update |
| PUT | `/:onboarding_id/milestone/:milestone_id` | update |
| PUT | `/:onboarding_id/probation/:checkin_id` | update |
| POST | `/:onboarding_id/welcome` | update — add/replace welcome message |
| PUT | `/:onboarding_id/advance` | update — `{ new_stage }` |
| POST | `/:onboarding_id/confirm` | update — completes probation (`confirmed`) |

`POST /create` body: `candidate_id`, `job_id`, `offer_id`, `candidate_name`, `position_title`, `start_date`, optional `buddy_user_id`, `manager_user_id`.

Records are not created automatically when an offer is accepted; they come from `POST /create`, the main seed (`src/db/data/candidate-onboarding.js`) or the seed chain in `src/db/seeds/onboarding-flow/`.

## Default template

`OnboardingService.createOnboarding()` generates:

- **Checklist (7)**: KTP, NPWP, BPJS, bank account, equipment form, emergency contact, welcome kit
- **Day-one schedule (5)**: 09:00 HR welcome, 10:00 team intro, 12:00 lunch, 14:00 1:1, 16:00 setup
- **Milestones (12)**: weeks 1–4
- **Probation check-ins (3)**: D30 / D60 / D90 from `start_date`

The template is the same for every company; per-company templates are not built yet.

## Frontend

| Route | Page | API |
|-------|------|-----|
| `/selection/onboarding` | `pages/OnboardingWorkboard.jsx` | `getOnboardingWorkboard()` |
| `/selection/onboarding/:onboardingId` | `pages/Onboarding.jsx` (+ `components/onboarding/`) | `getOnboarding()`; without an id it shows demo data |
| `/selection/onboarding/curriculum-maker` | `components/onboarding/Onboarding-content.jsx` | `onboarding-lms.api.js` |
| `/selection/onboarding/curriculum` | `pages/OnboardingLmsPreview.jsx` (+ `components/onboarding-lms/`) | `portal-onboarding.api.js`, chat-bot APIs |

## Manual test

```bash
TOKEN=...   # from POST /api/auth/login
curl -X POST localhost:3000/api/onboarding/create -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"candidate_id":1,"job_id":1,"offer_id":1,"candidate_name":"Bagas Pratama","position_title":"Backend Engineer","start_date":"2026-08-01"}'
curl localhost:3000/api/onboarding/workboard -H "Authorization: Bearer $TOKEN"
```

For a full pipeline from an empty tenant to an onboarding record, use `src/db/seeds/onboarding-flow/`.

## Not built yet

- Email reminders (pre-boarding, buddy assignment) and automated nudges
- HRIS push (`onboarding_hris_task` exists, no integration)
- Per-company templates, bulk onboarding, analytics
