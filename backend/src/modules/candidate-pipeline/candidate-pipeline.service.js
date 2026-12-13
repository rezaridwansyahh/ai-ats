import CandidatePipeline from './candidate-pipeline.model.js';
import { sendTemplatedEmail } from '../../shared/services/candidate-mailer.js';
import EmailTemplateService, { STAGE_SCREENING } from '../email-template/email-template.service.js';
import screeningService from '../screening/screening.service.js';
import getDb from '../../config/postgres.js';
import jobStageService from '../stages/job-stage/job-stage.service.js';
import jobModel from '../job/job.model.js';
import formService from '../application-form/form.services.js';
import { buildCandidateWorkbook, exportFilename, EXPORT_MAX_ROWS } from './candidate-pipeline.xlsx.js';

import interviewModel from '../interview/interview.model.js';
import assessmentModel from '../assessment/assessment.model.js';
import backgroundCheckModel from '../background-check/background-check.model.js';
import offerModel from '../offer/offer.model.js';
import screeningModel from '../screening/screening.model.js';

class CandidatePipelineService {
  // `scope` is { company_id, allCompanies }, see candidate-pipeline.middleware.js.
  async getAll(scope, { search, page, pageSize } = {}) {
    return await CandidatePipeline.getAll(scope, { search, page, pageSize });
  }

  async getById(id) {
    const pipeline = await CandidatePipeline.getById(id);
    if (!pipeline) throw { status: 404, message: 'Candidate pipeline not found' };
    return pipeline;
  }

  async getSummary(query, scope) {
    const { category } = query
    if(category) return await CandidatePipeline.getSummaryFiltered(category, scope);
    return await CandidatePipeline.getSummary(scope);
  }

  async getNoApplicants(scope, days) {
    return await CandidatePipeline.getNoApplicants(scope, days);
  }

  async getTimeToHire(scope, days) {
    return await CandidatePipeline.getTimeToHire(scope, days);
  }

  async getByJobId(job_id, query, company_id) {
    const {
      category, search, stage_id, min_exp, max_exp, sort, page, pageSize,
      duration_q, min_score, min_salary, max_salary,
    } = query
    if (!job_id) throw { status: 400, message: 'job_id is required' };

    if (category) {
      const pipelines = await CandidatePipeline.getByJobIdCategory(job_id, category, company_id);
      return { pipelines, total: pipelines.length };
    }
    return await CandidatePipeline.getByJobId(job_id, company_id, {
      search, stage_id, min_exp, max_exp, sort, page, pageSize,
      duration_q, min_score, min_salary, max_salary,
    });
  }

  async getJobPipelineCounts(job_id, company_id) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    return await CandidatePipeline.getJobPipelineCounts(job_id, company_id);
  }

  // Every candidate matching the same filters as getByJobId (all pages), as
  // an .xlsx. Returns { buffer, filename }.
  async exportXlsx(job_id, query = {}, company_id) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };

    const job = await jobModel.getById(job_id);
    if (!job || Number(job.company_id) !== Number(company_id)) {
      throw { status: 404, message: 'Job not found' };
    }

    const {
      search, stage_id, min_exp, max_exp, sort,
      duration_q, min_score, min_salary, max_salary,
    } = query;
    const { pipelines, total } = await CandidatePipeline.getByJobId(job_id, company_id, {
      search, stage_id, min_exp, max_exp, sort,
      duration_q, min_score, min_salary, max_salary,
      includeDerived: true,
    });
    if (total > EXPORT_MAX_ROWS) {
      throw {
        status: 400,
        message: `Too many candidates to export (${total}). Narrow the filters to ${EXPORT_MAX_ROWS} or fewer.`,
      };
    }

    // AI Screening sheets: match, QnA and application form for exactly the
    // candidates above, plus the job's current form for the form columns.
    const [screeningRows, jobForm] = await Promise.all([
      CandidatePipeline.getScreeningExportRows(pipelines.map((p) => p.id)),
      formService.getCombinedForm(job.company_id, job_id),
    ]);

    const wb = buildCandidateWorkbook(pipelines, {
      screeningRows,
      jobFormSchema: jobForm?.schema,
    });
    return {
      buffer: Buffer.from(await wb.xlsx.writeBuffer()),
      filename: exportFilename(job.job_title),
    };
  }

  async getByApplicantId(applicant_id, scope) {
    if (!applicant_id) throw { status: 400, message: 'applicant_id is required' };
    return await CandidatePipeline.getByApplicantId(applicant_id, scope);
  }

  async create({ applicant_id, job_id }) {
    if (!applicant_id) throw { status: 400, message: 'applicant_id is required' };
    if (!job_id) throw { status: 400, message: 'job_id is required' };

    try {
      const candidate = await CandidatePipeline.createFromApplicant(applicant_id, job_id);
      if (!candidate) {
        throw { status: 404, message: 'Applicant not found' };
      }
      await screeningService.autoScoreIfPossible(applicant_id, job_id);
      return candidate;
    } catch (err) {
      if (err.code === '23505') {
        throw { status: 409, message: 'This applicant is already a candidate for this job' };
      }
      if (err.code === '23503') {
        throw { status: 400, message: 'Invalid applicant_id or job_id' };
      }
      throw err;
    }
  }

  async update(id, fields) {
    const pipeline = await CandidatePipeline.getById(id);
    if (!pipeline) throw { status: 404, message: 'Candidate pipeline not found' };

    const allowed = {};
    if (fields.latest_stage !== undefined) allowed.latest_stage = fields.latest_stage;

    if (Object.keys(allowed).length === 0) {
      throw { status: 400, message: 'No valid fields to update' };
    }

    return await CandidatePipeline.update(id, allowed);
  }

  async delete(id) {
    const pipeline = await CandidatePipeline.getById(id);
    if (!pipeline) throw { status: 404, message: 'Candidate pipeline not found' };
    await CandidatePipeline.delete(id);
    return pipeline;
  }

  async getStages(pipeline_id) {
    const pipeline = await CandidatePipeline.getById(pipeline_id);
    if (!pipeline) throw { status: 404, message: 'Candidate pipeline not found' };
    return await CandidatePipeline.getStages(pipeline_id);
  }


  async ScreeningEmail(candidate_id, decision) {
    if (decision?.result !== "match") return

    const ctx = await CandidatePipeline.getNotificationContext(candidate_id)
    if (!ctx || !ctx.email_notify || !ctx.candidate_email) return

    const template = await EmailTemplateService.getResolved(ctx.company_id, STAGE_SCREENING, 'stage_advance');
    await sendTemplatedEmail({
      candidateName: ctx.candidate_name,
      candidateEmail: ctx.candidate_email,
      template,
      vars: { CANDIDATE_NAME: ctx.candidate_name, JOB_TITLE: ctx.job_title },
    });
  }

  // Resolves + interpolates the "stage advance" template with this candidate's
  // real data, without sending — lets the frontend show what will actually be
  // sent (Settings' template, not a from-scratch draft) before the recruiter
  // commits to sending it.
  async previewEmail(candidate_id) {
    const ctx = await CandidatePipeline.getNotificationContext(candidate_id);
    if (!ctx) throw { status: 404, message: 'Candidate not found' };
    if (!ctx.candidate_email) {
      throw { status: 400, message: `Candidate "${ctx.candidate_name}" has no email on the linked applicant` };
    }

    const template = await EmailTemplateService.getResolved(ctx.company_id, STAGE_SCREENING, 'stage_advance');
    const vars = { CANDIDATE_NAME: ctx.candidate_name, JOB_TITLE: ctx.job_title };
    const interpolate = (str) => {
      let out = str;
      for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{{${k}}}`, v ?? '');
      return out;
    };

    return { to: ctx.candidate_email, subject: interpolate(template.subject), body: interpolate(template.body) };
  }

  // Always sends the current Settings template — no per-send subject/body
  // override, matching how the Follow-up Q&A / Assessment / Offer emails
  // already work (screening.service.js#qaSend et al.).
  async email(candidate_id) {
    const ctx = await CandidatePipeline.getNotificationContext(candidate_id);
    if (!ctx) throw { status: 404, message: 'Candidate not found' };
    if (!ctx.candidate_email) {
      throw { status: 400, message: `Candidate "${ctx.candidate_name}" has no email on the linked applicant` };
    }

    const template = await EmailTemplateService.getResolved(ctx.company_id, STAGE_SCREENING, 'stage_advance');
    await sendTemplatedEmail({
      candidateName: ctx.candidate_name,
      candidateEmail: ctx.candidate_email,
      template,
      vars: { CANDIDATE_NAME: ctx.candidate_name, JOB_TITLE: ctx.job_title },
    });

    return {
      sent_to: ctx.candidate_email,
      candidate_name: ctx.candidate_name,
      job_title: ctx.job_title,
    };
  }

  // Marks the candidate as rejected at their current stage without moving
  // them. `category` is the stage category doing the rejecting; if the
  // candidate is no longer in a stage of that category nothing is written and
  // null is returned.
  async rejectStage(candidate_id, { category, source, reason = null } = {}) {
    if (!candidate_id) throw { status: 400, message: 'candidate_id is required' };
    if (!category) throw { status: 400, message: 'category is required' };

    const row = await CandidatePipeline.markCurrentStageFailed(candidate_id, category, {
      source: source || null,
      reason,
      at: new Date().toISOString(),
    });
    if (!row) {
      console.warn(`rejectStage: candidate ${candidate_id} is not in a "${category}" stage; pipeline left unchanged`);
    }
    return row;
  }

  // Reverses rejectStage, e.g. when an interview decision is reset or changed.
  async clearRejection(candidate_id, category) {
    if (!candidate_id) throw { status: 400, message: 'candidate_id is required' };
    if (!category) throw { status: 400, message: 'category is required' };
    return await CandidatePipeline.clearCurrentStageFailure(candidate_id, category);
  }

  async addStage(candidate_id, job_stage_id, decision) {
    if (!job_stage_id) throw { status: 400, message: 'job_stage_id is required' };
    if (await CandidatePipeline.isRejectedAtCurrentStage(candidate_id)) {
      throw { status: 409, message: 'Candidate was rejected at their current stage and cannot be advanced' };
    }

    const listStages = await CandidatePipeline.getListStages(candidate_id);
    const currentStagesIndex = listStages.findIndex(s => s.id === job_stage_id);
    if (currentStagesIndex === -1) {
      throw { status: 409, message: 'Candidate\'s current stage is not part of this job\'s stage list — cannot determine next stage' };
    }
    const isLastStage = currentStagesIndex === listStages.length - 1;
    const nextStageId = isLastStage ? listStages[currentStagesIndex].id : listStages[currentStagesIndex + 1].id;

    const result = await CandidatePipeline.addStage(candidate_id, nextStageId, decision);

    // Fire side-effects based on the category of the new stage.
    // Errors here must not roll back the stage advance itself.
    try {
      const catRow = await getDb().query(
        `SELECT rsc.name AS category
           FROM job_stage js
           JOIN recruitment_stage_category rsc ON rsc.id = js.stage_type_id
          WHERE js.id = $1`,
        [nextStageId]
      );
      const category = catRow.rows[0]?.category || '';

      if (category === 'Interview') {
        await interviewModel.ensureInterviewForCandidate(candidate_id);
      } else if (category === 'Background Check') {
        await backgroundCheckModel.getByCandidateId(candidate_id);
      } else if (category === 'Offering & Contract') {
        await offering
        const { job_id, company_id, job_title } = candRow.rows[0] || {};

        if (job_id && company_id) {
          const existingOffer = await getDb().query(
            `SELECT id FROM candidate_offer WHERE candidate_id = $1 AND job_id = $2`,
            [candidate_id, job_id]
          );

          if (!existingOffer.rows[0]) {
            await offerModel.createOffer({
              company_id,
              candidate_id,
              job_id,
              position_title: job_title || null,
              contract_type: 'PKWTT',
              offer_status: 'draft',
              created_by: null,
            });
          }
        }
      }
    } catch (sideEffectErr) {
      console.error('addStage side-effect error:', sideEffectErr?.message || sideEffectErr);
    }

    return result;
  }

  async advanceBulk(job_id, candidate_ids, expected_stage_id, decision) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    if (!Array.isArray(candidate_ids) || candidate_ids.length === 0) {
      throw { status: 400, message: 'candidate_ids must be a non-empty array' };
    }
    if (!candidate_ids.every((id) => Number.isInteger(id))) {
      throw { status: 400, message: 'candidate_ids must all be integers' };
    }
    if (!expected_stage_id) throw { status: 400, message: 'expected_stage_id is required' };

    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };

    const jobStage = await jobStageService.getByJobId(job_id);
    if (!jobStage.stages || jobStage.stages.length === 0) {
      throw { status: 409, message: 'This job has no pipeline stages configured' };
    }

    const currentStagesIndex = jobStage.stages.findIndex((s) => s.id === expected_stage_id);
    if (currentStagesIndex === -1) {
      throw { status: 409, message: "expected_stage_id is not part of this job's stage list" };
    }
    const isLastStage = currentStagesIndex === jobStage.stages.length - 1;
    const nextStage = isLastStage ? jobStage.stages[currentStagesIndex] : jobStage.stages[currentStagesIndex + 1];

    const candRows = await CandidatePipeline.getCandidateStagesForBulk(candidate_ids, job.id);
    const candById = new Map(candRows.map((r) => [r.id, r]));

    const notFound = candidate_ids.filter((id) => !candById.has(id));
    if (notFound.length > 0) {
      throw { status: 404, message: `Candidate(s) not found in this job: ${notFound.join(', ')}` };
    }

    const eligible = [];
    const skipped = [];
    for (const id of candidate_ids) {
      const cand = candById.get(id);
      if (cand.latest_stage !== expected_stage_id) {
        skipped.push({ candidate_id: id, reason: 'stage changed since selection' });
      } else if (cand.rejected) {
        skipped.push({ candidate_id: id, reason: 'rejected at current stage' });
      } else {
        eligible.push(id);
      }
    }

    if (eligible.length === 0) {
      return { advanced: [], skipped, nextStage };
    }

    const result = await CandidatePipeline.addStageBulk(eligible, nextStage.id, decision);

    // Same best-effort policy as addStage: a side-effect failure must not
    // roll back the stage move that already succeeded above.
    try {
      if (nextStage.category === 'Assessment') {
        await assessmentModel.ensureCandidateAssessmentsForCandidatesBulk(eligible, job.id, job.company_id);
      } else if (nextStage.category === 'Interview') {
        await interviewModel.ensureInterviewsForCandidatesBulk(eligible, job.id, job.company_id);
      } else if (nextStage.category === 'Background Check') {
        await backgroundCheckModel.ensureBgChecksForCandidatesBulk(eligible, job.id, job.company_id);
      } else if (nextStage.category === 'Offering & Contract') {
        await offerModel.createOffersBulk(eligible, job.id, job.company_id, job.job_title || null, null);
    } 
    } catch (sideEffectErr) {
      console.error('advanceBulk side-effect error:', sideEffectErr?.message || sideEffectErr);
    }

    return { ...result, advanced: eligible, skipped, nextStage };
  }

  async rejectBulk(job_id, candidate_ids, expected_stage_id, decision) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    if (!Array.isArray(candidate_ids) || candidate_ids.length === 0) {
      throw { status: 400, message: 'candidate_ids must be a non-empty array' };
    }
    if (!candidate_ids.every((id) => Number.isInteger(id))) {
      throw { status: 400, message: 'candidate_ids must all be integers' };
    }
    if (!expected_stage_id) throw { status: 400, message: 'expected_stage_id is required' };

    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };

    const jobStage = await jobStageService.getByJobId(job_id);
    if (!jobStage.stages || jobStage.stages.length === 0) {
      throw { status: 409, message: 'This job has no pipeline stages configured' };
    }
    
    const currentStagesIndex = jobStage.stages.findIndex((s) => s.id === expected_stage_id);
    if (currentStagesIndex === -1) {
      throw { status: 409, message: "expected_stage_id is not part of this job's stage list" };
    }

    const candRows = await CandidatePipeline.getCandidateStagesForBulk(candidate_ids, job.id);
    const candById = new Map(candRows.map((r) => [r.id, r]));
    
    const currentStage = jobStage.stages[currentStagesIndex];
    
    const notFound = candidate_ids.filter((id) => !candById.has(id));
    if (notFound.length > 0) {
      throw { status: 404, message: `Candidate(s) not found in this job: ${notFound.join(', ')}` };
    }

    const eligible = [];
    const skipped = [];
    for (const id of candidate_ids) {
      const cand = candById.get(id);
      if (cand.latest_stage !== expected_stage_id) {
        skipped.push({ candidate_id: id, reason: 'stage changed since selection' });
      } else if (cand.rejected) {
        skipped.push({ candidate_id: id, reason: 'rejected at current stage' });
      } else {
        eligible.push(id);
      }
    }

    if (eligible.length === 0) {
      return { rejected: [], skipped, currentStage };
    }

    const rejection = { ...decision, at: new Date().toISOString() };
    const result = await CandidatePipeline.markCurrentStageFailedBulk(eligible, currentStage.category, rejection);

    try {
      if (currentStage.category === 'Screening & Matching') {
        await screeningModel.rejectScreeningsBulk(eligible, job.id, {
          decision_reason: decision?.decision_reason ?? null,
          decided_by: decision?.decided_by ?? null,
        });
      } else if (currentStage.category === 'Assessment') {
        await assessmentModel.rejectCandidateAssessmentsBulk(eligible, job.id, {
            decision_reason: decision?.decision_reason ?? null,
            decided_by: decision?.decided_by ?? null,
          }
        )
      } else if (currentStage.category === 'Interview') {
        await interviewModel.rejectInterviewsBulk(eligible, job.id, {
          reject_reason: decision?.reject_reason ?? null,
          reject_note: decision?.reject_note ?? null,
          decided_by: decision?.decided_by ?? null,
        });
      } else if (currentStage.category === 'Background Check') {
        await backgroundCheckModel.rejectBgChecksBulk(eligible, job.id, {
          verdict_note: decision?.verdict_note ?? null,
          decided_by: decision?.decided_by ?? null,
        });
      } else if (currentStage.category === 'Offering & Contract') {
        await offerModel.rejectOffersBulk(eligible, job.id);
      }
    } catch (sideEffectErr) {
      console.error('rejectBulk side-effect error:', sideEffectErr?.message || sideEffectErr);
    }

    return {
      rejected: result.rejected,
      skipped: [...skipped, ...result.skipped],
      currentStage,
    };
  }

  async getProgress(candidate_id) {
    const pipeline = await CandidatePipeline.getById(candidate_id);
    if (!pipeline) throw { status: 404, message: 'Candidate pipeline not found' };

    const result = await CandidatePipeline.getProgress(candidate_id);

    return result;
  }
}

export default new CandidatePipelineService();