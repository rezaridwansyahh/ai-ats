# Report Candidate — Performance Plan

**Status:** Idea, not implemented. To be checked locally first.
**Date:** 13 December 2026
**App repo:** `/home/ubuntu/ATS/ai-ats` (paths below are relative to it)
**Page:** `/portal/report-candidate` (list) and `/portal/report-candidate/:id` (detail)

---

## PROBLEM

The list page takes several seconds to load. It downloads every candidate of
the company (10.7 MB of uncompressed JSON) to show a table of 10 rows. The SQL
query is not the bottleneck.

## MEASUREMENTS

Largest company (5,536 candidates), measured on the server on 13 December 2026:

| Step | Result |
|---|---|
| SQL execution in PostgreSQL | ~0.1 s |
| Query + parsing in Node | ~0.2 s |
| `JSON.stringify` | ~0.14 s |
| Response size in the Apache log | 10,688,929 bytes |
| Download time (calculated from size) | ~8.6 s at 10 Mbps, ~1.7 s at 50 Mbps |

Browser load time has not been measured directly.

## CAUSES

1. **No server-side pagination.** `CandidatePipeline.getAll()` has no `LIMIT`
   (`backend/src/modules/candidate-pipeline/candidate-pipeline.model.js:68`).
   Search and paging happen in the browser
   (`frontend/src/components/report-candidate/report-candidate.jsx`).
2. **Unused columns are sent.** `information` (parsed CV) is ~7.4 MB of the
   response and the table never shows it.
3. **JSON is not compressed.** Apache's `deflate.conf` does not list
   `application/json`, and Express has no compression middleware.
4. **No caching.** Responses are `no-store`, so the full download repeats on
   every visit, including going back from the detail page.

## OPTIONS

| Option | Response size |
|---|---|
| Today | 10.7 MB |
| A. Gzip JSON only | ~2.3 MB |
| B. Only the 7 needed columns + gzip | ~268 KB |
| **C. Server-side pagination and search + 7 columns (recommended)** | **~3 KB per page** |

C stays small as the number of candidates grows. A is still worth doing
separately, because it helps the other JSON endpoints.

---

## STEP 1 — Backend: paginate the list

`GET /candidate-pipeline?page=1&pageSize=10&search=`

- Return only `id`, `job_title`, `candidate_name`, `last_position`, `address`,
  `candidate_email`, `latest_stage_name`, plus `total`.
- Default `pageSize` 10, maximum 100.
- Keep the `company_id` filter.
- Sort by `created_at DESC, id DESC`. Without `id`, rows with the same
  `created_at` can repeat or go missing between pages.
- Get `total` from a separate `COUNT(*)`, so it is still correct when the
  requested page is past the end.

```sql
SELECT c.id, cj.job_title, c.name AS candidate_name, c.last_position,
       c.address, a.email AS candidate_email,
       COALESCE(js.name, 'Not Started') AS latest_stage_name
FROM master_candidate c
JOIN core_job cj ON cj.id = c.job_id
LEFT JOIN job_stage js ON js.id = c.latest_stage
LEFT JOIN master_applicant a ON a.id = c.applicant_id
WHERE cj.company_id = $1
  AND ($2::text IS NULL OR c.name ILIKE $2)
ORDER BY c.created_at DESC, c.id DESC
LIMIT $3 OFFSET $4;
```

A similar query (with the total, without search) ran in 26 ms. No new index is
needed at the current data size.

`getAll` in `candidate.api.js` is only used by this page. Deploy backend and
frontend together: the old frontend would show only the first 10 candidates
against the new backend.

## STEP 2 — Frontend: fetch one page at a time

- `candidate.api.js`: `getAll(params)` passes `page`, `pageSize` and `search`.
- `ReportCandidate.jsx`: own the page and search state, and refetch on change.
- Debounce search (~300 ms), reset to page 1 on a new search, and ignore
  responses that arrive out of order.
- `report-candidate.jsx`: remove the client-side filter and slice.
- Optional: keep `page` and `search` in the URL, so going back from the detail
  page returns to the same place.
- Fix the copied text: "Search jobs..." and "No jobs created yet" should refer
  to candidates. Show an error message when the request fails; today it looks
  like an empty list.

## STEP 3 — Apache: compress JSON (server config, separate from the code)

```apache
AddOutputFilterByType DEFLATE application/json
```

Check with `apachectl configtest`, then reload Apache. This cannot be verified
on the Vite dev server.

---

## RELATED FINDINGS ON THE DETAIL PAGE

Both come from reading the code and still need to be reproduced.

1. **Cross-company access (security, fix first).**
   `GET /candidate-pipeline/:id/progress` does not check `company_id`, so a user
   from another company could open a candidate by guessing the ID. Pass
   `req.user.company_id` down and return 404 when it does not match. Decide how
   super admins without a `company_id` should behave. `GET /:id` and
   `GET /:id/stages` have the same gap; review the other `/:id` routes too.
2. **Wrong or duplicate score.** `getProgress` joins `candidate_job_score` on
   `applicant_id` only. Add `AND cjs.job_id = cd.job_id`. 1,321 applicants have
   more than one score row.

## OUT OF SCOPE

- The JS bundle is 3.1 MB (827 KB gzipped) because every page is imported
  eagerly in `App.jsx`. `React.lazy` per route would help the first load only.
- `PipelineBar` calls 6 workboard endpoints. The slowest takes ~70 ms.

---

## LOCAL CHECK

Before changing anything, confirm the problem:

1. Run the backend (`NODE_ENV=development node app.js`) and frontend
   (`npm run dev`).
2. Open `/portal/report-candidate` with DevTools → Network.
3. Find `candidate-pipeline/` and note its size and time. Localhost hides the
   download cost, so set throttling to a slow profile. A small local database
   will also not show the problem.

After the change:

- [ ] The response has at most 10 rows and is a few KB.
- [ ] Next, Previous and the last page show no repeated or missing rows.
- [ ] Search finds candidates that are not on the current page.
- [ ] `total` matches the number of candidates of the company.
- [ ] Only the caller's company data is returned.
- [ ] Opening a row still goes to the right detail page.
- [ ] Detail: another company's candidate ID returns 404.
- [ ] Detail: an applicant with scores for several jobs shows one screening
      stage, with the score for this job.

Pushing to `master` deploys to production, so keep this on a branch until the
local check passes.