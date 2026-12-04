import api from './axios.js';

export const searchScreening = (params = {}) => {
  const query = { ...params };
  if (Array.isArray(query.skills)) {
    query.skills = query.skills.join(',');
  }
  Object.keys(query).forEach((k) => {
    if (query[k] === null || query[k] === undefined || query[k] === '') {
      delete query[k];
    }
  });
  return api.get('/screening/search', { params: query });
};

export const getScreeningResult = (applicant_id, job_id) =>
  api.get('/screening/result', { params: { applicant_id, job_id } });

// Legacy simple score (POST /screening/score) — kept for ListCandidate flow.
export const scoreCandidateLegacy = (applicant_id, job_id) =>
  api.post('/screening/score', { applicant_id, job_id });

// Score ALL candidates in a job using the supplied (or saved) rubric.
// Equivalent to the old `runMatching`.
export const scoreAllCandidates = (job_id, { rubric } = {}) =>
  api.post(`/screening/match/${job_id}`, { rubric });

// Score ONE candidate in a job — saves the rubric so the UI rubric is respected.
// Use this from the candidate detail page.
export const scoreCandidate = (job_id, applicant_id, { rubric } = {}) =>
  api.post(`/screening/job/${job_id}/score-candidate`, { applicant_id, rubric });

// Score a specific list of candidates using the saved rubric (no rubric in request).
// Equivalent to the old `matchBulk`. Use this from the workboard bulk-run action.
export const scoreCandidatesList = (job_id, applicant_ids, { force } = {}) =>
  api.post(`/screening/job/${job_id}/match-bulk`, { applicant_ids, force: !!force });

// Force re-score every candidate on a job (parsed or not, scored or not) through
// the async match-rescore BullMQ queue. Returns immediately (202); poll
// job.match_rescore_status for progress instead of awaiting completion here.
export const rerunAllMatchForJob = (job_id) =>
  api.post(`/screening/job/${job_id}/match-bulk/rerun-all`);

// Score just the pending candidates on a job, through the same async queue.
export const scorePendingForJob = (job_id) =>
  api.post(`/screening/job/${job_id}/match-bulk/score-pending`);

export const scoreBulkForJob = (job_id) =>
  api.post(`/screening/score-bulk/${job_id}`);

export const extractFacetsFromFile = (applicant_id, file) => {
  const form = new FormData();
  form.append('cv', file);
  return api.post(`/screening/extract-facets/${applicant_id}`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

export const extractFacetsFromText = (applicant_id, cv_text) =>
  api.post(`/screening/extract-facets/${applicant_id}`, { cv_text });

// AI Scoring — rubric management
export const getRubric = (job_id) =>
  api.get(`/screening/rubric/${job_id}`);

export const saveRubric = (job_id, rubric) =>
  api.put(`/screening/rubric/${job_id}`, { rubric });

export const getMatchingResults = (job_id) =>
  api.get(`/screening/match/${job_id}/results`);

// L1 Workboard + bulk lane actions (Phase 2)
export const getWorkboard = () =>
  api.get('/screening/workboard');

// page/pageSize/search only apply to engine === 'qa' (server-side paginated
// there — see getQaPendingPaginated); harmless no-ops for the other lanes.
export const getLaneCandidates = (job_id, engine, { page, pageSize, search } = {}) =>
  api.get(`/screening/job/${job_id}/lane`, { params: { ...(engine ? { engine } : {}), page, pageSize, search } });

// Match tab — flips a score row's preview to "viewed" the first time a
// recruiter opens it (idempotent on the backend, safe to call repeatedly).
export const markCandidateViewed = (score_id) =>
  api.patch(`/screening/score/${score_id}/viewed`);

// Lightweight counts for the summary tiles — fetched eagerly regardless of
// which stage tab is open. The full per-lane candidate rows (getLaneCandidates
// above, getCalibration below) are fetched lazily, only once their tab is opened.
export const getEngineCounts = (job_id) =>
  api.get(`/screening/job/${job_id}/engine-counts`);

export const parseBulk = (applicant_ids) =>
  api.post('/screening/parse-bulk', { applicant_ids });

// L3 Candidate detail (Phase 3)
export const getScreening = (screening_id) =>
  api.get(`/screening/screening/${screening_id}`);

export const getScreeningByCandidate = (candidate_id) =>
  api.get(`/screening/by-candidate/${candidate_id}`);

export const setScreeningDecision = (screening_id, { decision, decision_reason }) =>
  api.patch(`/screening/screening/${screening_id}/decision`, { decision, decision_reason });

// L4 Calibration (Phase 4) — params: { search, bucket, min_score, qa_filled, page, pageSize }
export const getCalibration = (job_id, params = {}) =>
  api.get(`/screening/job/${job_id}/calibration`, { params });

export const advanceBulk = (job_id, candidate_ids, { decision_reason } = {}) =>
  api.post(`/screening/job/${job_id}/advance-bulk`, { candidate_ids, decision_reason });

export const rejectBulk = (job_id, candidate_ids, { decision_reason } = {}) =>
  api.post(`/screening/job/${job_id}/reject-bulk`, { candidate_ids, decision_reason });

// Follow-up Q&A (L3 candidate detail)
export const getQa = (screening_id) =>
  api.get(`/screening/screening/${screening_id}/qa`);

export const getQaResponses = (screening_id) =>
  api.get(`/screening/screening/${screening_id}/qa/responses`);

export const generateQa = (screening_id, { focus_area, num_questions, language }) =>
  api.post(`/screening/screening/${screening_id}/qa/generate`, { focus_area, num_questions, language });

export const updateQa = (screening_id, questions) =>
  api.put(`/screening/screening/${screening_id}/qa`, { questions });

export const sendQa = (screening_id) =>
  api.post(`/screening/screening/${screening_id}/qa/send`);

// Standard Application Form template (static) — recruiter read-only preview.
export const getApplicationFormTemplate = () =>
  api.get('/screening/application-form/template');

export const getQaPreview = (screening_id) => api.get(`/screening/screening/${screening_id}/qa/preview`);