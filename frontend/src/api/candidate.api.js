import api from './axios.js';

export const getCandidatesByJobPostingId = (job_posting_id) =>
  api.get(`/candidate/job-posting/${job_posting_id}`);

export const updateCandidateStatus = (id, status) =>
  api.put(`/candidate/${id}/status`, { status });

export const deleteCandidate = (id) =>
  api.delete(`/candidate/${id}`);

// Report Candidate list: one page of the company's candidates.
// params: page, pageSize, search (candidate name). Responds with `total`.
export const getAll = (params = {}) =>
  api.get(`/candidate-pipeline/`, { params });

export const downloadCandidateCv = (applicantId) =>
  api.get(`/applicant/${applicantId}/cv`, { responseType: 'blob' });

export const addApplicantToJob = (applicant_id, job_id) =>
  api.post(`/candidate-pipeline`, { applicant_id, job_id });

export const getCandidatesByApplicantId = (applicant_id) =>
  api.get(`/candidate-pipeline/applicant/${applicant_id}`);

export const sendCandidateEmail = (candidate_id) =>
  api.post(`/candidate-pipeline/${candidate_id}/email`);

export const getCandidateEmailPreview = (candidate_id) =>
  api.get(`/candidate-pipeline/${candidate_id}/email/preview`);

// Report page: per-job candidate counts for the left rail.
export const getCandidatePipelineSummary = (category = null) => {
  let url = '/candidate-pipeline/summary'

  if(category) url += `?category=${category}`;

  return api.get(url);
}

// Report page / JobDetail: candidates attached to a job. No page/pageSize ->
// every matching candidate comes back (the backend only paginates when asked).
export const getCandidatesByJobId = (job_id, category = null) => {
  let url = `/candidate-pipeline/job/${job_id}`;

  if(category) url += `?category=${category}`;

  return api.get(url);
}

// Candidate Pipeline detail page: paginated + filtered candidate list for one
// job's board.
export const getPaginatedCandidatesByJobId = (job_id, params = {}) =>
  api.get(`/candidate-pipeline/job/${job_id}`, { params });

// Job Detail: every candidate matching the same filters as the list above,
// as an .xlsx file. The server picks the filename (Content-Disposition).
export const exportCandidatesByJobId = (job_id, params = {}) =>
  api.get(`/candidate-pipeline/job/${job_id}/export`, { params, responseType: 'blob' });

// Header summary (total in pipeline + total hired) for one job — independent
// of whatever filter/page the table above is currently showing.
export const getJobPipelineCounts = (job_id) =>
  api.get(`/candidate-pipeline/job/${job_id}/counts`);

// Detail page: single candidate by master_candidate.id.
export const getCandidateById = (id) =>
  api.get(`/candidate-pipeline/${id}`);

export const getProgress = (id) =>
  api.get(`/candidate-pipeline/${id}/progress`);

export const addCandidateStage = (candidateId, job_stage_id, decision) =>
  api.post(`/candidate-pipeline/${candidateId}/stages`, { job_stage_id, decision });

// Dashboard: Active jobs that have gone `days`+ with zero candidates.
export const getNoApplicants = (days = 5) =>
  api.get(`/candidate-pipeline/no-applicants`, { params: { days } });

// Dashboard: average days from application to Hired, over the last `days`.
export const getTimeToHire = (days = 30) =>
  api.get(`/candidate-pipeline/time-to-hire`, { params: { days } });
