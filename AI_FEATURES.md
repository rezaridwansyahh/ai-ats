# Myralix — AI-Powered Features

Every AI call goes to **OpenAI `gpt-4o-mini`**. Calls in `ai.service.js`, `assessment-ai.service.js` and `battery-pregen.service.js` check the company's monthly budget first (`CompanyUsageService.checkBudgetOrThrow`, HTTP 402 when exceeded) and log model, operation and token usage to `company_usage`. **Exception:** the onboarding assistant (`chat-bot/message/message.service.js`) and Weaviate embeddings are not budget-checked or logged yet.

AI call sites (each must have unit tests — see `CLAUDE.md` → *AI Usage Must Be Unit Tested*):

| Source | Used for |
|--------|----------|
| `backend/src/shared/services/ai.service.js` | Almost everything below (one shared OpenAI client) |
| `backend/src/modules/assessment/assessment-ai/assessment-ai.service.js` | Assessment narratives on demand (SSE) |
| `backend/src/modules/assessment/assessment-ai/battery-pregen.service.js` | Assessment narratives pre-generated in the background |
| `backend/src/modules/chat-bot/message/message.service.js` | Onboarding assistant replies |
| `backend/src/shared/services/weavite.service.js` | Weaviate (OpenAI vectorizer) retrieval for the onboarding assistant |

All endpoints below are relative to `/api` (or `/portal/api`).

## Smart Recruitment

| # | Feature | Endpoint / trigger | `ai.service` function | Mode | Temp |
|---|---------|--------------------|-----------------------|------|------|
| 1 | Job description generation (from form fields + optional PDF/DOCX/TXT) | `POST /job/generate` | `generateStream` | SSE | default |
| 2 | Job skills suggestion | `POST /job/generate-skills` | `generateJobSkills` | JSON | 0.2 |
| 3 | CV facet extraction (education, work history, skills, …) stored on the applicant | `POST /screening/extract-facets/:applicant_id`, `POST /screening/parse-bulk`; Seek/LinkedIn applicant import | `extractFacetsFromFile`, `extractFacets` (uses `restructureJobPosition`) | JSON | 0.2 |
| 4 | Quick applicant ↔ job score | `POST /screening/score`, `POST /screening/score-bulk/:job_id` | `scoreApplicantAgainstJob` | JSON | 0.2 |
| 5 | AI Matching with the job's rubric (rubric itself is edited via `GET/PUT /screening/rubric/:job_id`, not generated) | `POST /screening/match/:job_id`, `POST /screening/job/:job_id/score-candidate`, `POST /screening/job/:job_id/match-bulk[/rerun-all\|/score-pending]` (bulk runs go through the match-rescore queue) | `scoreWithRubric` | JSON | 0.2 |
| 6 | Follow-up Q&A for a candidate, then sent through the QA portal | `POST /screening/screening/:screening_id/qa/generate` | `generateFollowupQuestions` | JSON | 0.4 |
| 7 | Interview questions per job | `POST /interview/job/:job_id/prep/questions/generate` | `generateInterviewQuestions` | JSON | 0.4 |
| 8 | Interview rubric anchors | `POST /interview/job/:job_id/prep/rubric/generate-anchors` | `generateRubricAnchors` | JSON | 0.4 |
| 9 | CV → talent pool / applicant (upload, career page apply, CV upload queue) | `POST /sourcing/upload-cv`, `POST /portal-careers/:slug/jobs/:job_id/apply`, `src/bullmq/cv/` worker | `extractCvForTalentPool` | JSON | 0.2 |
| 10 | Background check claim extraction | `POST /background-check/:bg_id/claims/extract` | `extractBgClaims` | JSON | 0.1 |

### Assessment narratives

| # | Feature | Endpoint / trigger | Source | Mode | Temp |
|---|---------|--------------------|--------|------|------|
| 11 | Section interpretation | `POST /assessment-ai/generate-section` | `assessment-ai.service.js` | SSE | 0.6 |
| 12 | Overall synthesis | `POST /assessment-ai/generate-synthesis` | `assessment-ai.service.js` | SSE | 0.6 |
| 13 | Pre-generated battery report (A/B/C/D) | On first submit with status `completed` (`POST /assessment-battery-result`), or `POST /assessment-battery-result/:id/regenerate-narrative` | `battery-pregen.service.js` | async, fire-and-forget | 0.2 |

Frontend: `components/assessment-{a,b,c,d}/report/ReportView.jsx` and `components/assessment/hooks/useNarrativeAI.js`.

### Onboarding assistant

| # | Feature | Endpoint | Source |
|---|---------|----------|--------|
| 14 | Upload/index company documents for the assistant (chunk → embed in Weaviate) | `POST /chat-bot/source` (staff) | `chat-bot/source/source.service.js` → `weavite.service.js` |
| 15 | New-hire asks a question; answer grounded in retrieved chunks | `POST /chat-bot/message/conversation/:conversation_id` (onboarding portal token) | `chat-bot/message/message.service.js` (temp 0.3) |

## People Hub

| # | Feature | Endpoint | `ai.service` function | Temp |
|---|---------|----------|-----------------------|------|
| 16 | Employee AI summary | `POST /people-hub/employee/:id/summary` (cached, read with `GET`) | `summarizeEmployee` | 0.2 |
| 17 | Scan an employee data form (PDF/JPG/PNG) into fields | `POST /people-hub/employee/scan` | `extractEmployeeFromDocument` | 0 |
| 18 | Map spreadsheet columns to employee fields when the header is not recognized | `POST /people-hub/employee-import/{preview,validate,commit}` | `mapEmployeeColumns` | 0 |
| 19 | Supervisor reminder drafts | `POST /people-hub/reminder/supervisor-summary` | `draftSupervisorReminders` | 0.2 |

## Legacy

The portal backend still mounts AI Lab's `/employee` and `/employee-import` routers (`backend/src/shared/ai-lab.js`), which call their own OpenAI client in `ai_lab/backend/src/shared/services/ai.service.js`. The portal frontend no longer uses them.

## AI cost management

| | |
|---|---|
| Service | `backend/src/modules/company-usage/company-usage.service.js` |
| Default monthly cap | $100 per company (row created in `company_budgets` on first use) |
| Over the cap | HTTP 402; the frontend Axios interceptor shows an alert |
| Alerts | Slack webhook (`SLACK_BUDGET_ALERT_WEBHOOK`) once per month when usage reaches 80% |
| Usage view | `GET /company-usage`, `/company-usage/summary`, `/company-usage/budget` (Settings → Billing); `PUT /company-usage/budget` needs Settings › Budget › update; `GET /company-usage/platform-summary` for Super Admin |
