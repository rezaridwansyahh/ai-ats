import CandidatePipeline from './candidate-pipeline.model.js';
import jobModel from '../job/job.model.js';
import applicantModel from '../applicant/applicant.model.js';

// Company scoping lives on the router rather than in the service because other
// modules (interview, screening, careers portal) call the service without a
// signed-in user.

const MAX_ID = 2147483647; // Postgres INTEGER
const READ_METHODS = ['GET', 'HEAD'];

const isValidId = (value) => /^\d+$/.test(String(value)) && Number(value) <= MAX_ID;

// Sets req.companyScope = { company_id, allCompanies }. A super admin without
// a company reads across all companies but cannot write to any of them.
export function resolveCompanyScope(req, res, next) {
  const { company_id, isSuperAdmin } = req.user;

  if (company_id) {
    req.companyScope = { company_id, allCompanies: false };
    return next();
  }
  if (isSuperAdmin !== true) {
    return res.status(403).json({ message: 'This action requires a company account' });
  }
  if (!READ_METHODS.includes(req.method)) {
    return res.status(403).json({ message: 'Super Admin has read-only access to candidates' });
  }
  req.companyScope = { company_id: null, allCompanies: true };
  next();
}

const canAccess = (scope, owner) =>
  !!owner && (scope.allCompanies || Number(owner.company_id) === Number(scope.company_id));

// 404 rather than 403, so the response doesn't reveal that the ID exists in
// another company.
export async function checkCandidateParam(req, res, next, id) {
  try {
    const owner = isValidId(id) ? await CandidatePipeline.getJobAndCompanyForCandidate(id) : null;
    if (!canAccess(req.companyScope, owner)) {
      return res.status(404).json({ message: 'Candidate pipeline not found' });
    }
    next();
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

export async function checkJobParam(req, res, next, job_id) {
  try {
    const job = isValidId(job_id) ? await jobModel.getById(job_id) : null;
    if (!canAccess(req.companyScope, job)) {
      return res.status(404).json({ message: 'Job not found' });
    }
    // Job queries filter on a single company, so a super admin takes on the
    // company of the job being read.
    req.companyScope = { ...req.companyScope, company_id: job.company_id };
    next();
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// POST / links an applicant to a job: both must belong to the caller's company.
// Missing IDs are left to the service, which answers 400.
export async function checkCreateTargets(req, res, next) {
  try {
    const { applicant_id, job_id } = req.body ?? {};
    if (!applicant_id || !job_id) return next();

    const job = isValidId(job_id) ? await jobModel.getById(job_id) : null;
    if (!canAccess(req.companyScope, job)) {
      return res.status(404).json({ message: 'Job not found' });
    }
    const applicant = isValidId(applicant_id) ? await applicantModel.getById(applicant_id) : null;
    if (!canAccess(req.companyScope, applicant)) {
      return res.status(404).json({ message: 'Applicant not found' });
    }
    next();
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}
