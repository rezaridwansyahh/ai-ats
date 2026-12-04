import screeningModel from './screening.model.js';
import jobModel from '../job/job.model.js';
import getDb from '../../config/postgres.js';
import CandidatePipelineService from '../candidate-pipeline/candidate-pipeline.service.js';
import jobStageService from '../stages/job-stage/job-stage.service.js';
import automationModel from '../automation-setting/automation.model.js';
import aiService from '../../shared/services/ai.service.js';
import { sendTemplatedEmail } from '../../shared/services/candidate-mailer.js';
import EmailTemplateService, { STAGE_SCREENING } from '../email-template/email-template.service.js';
import { getApplicationFormTemplate } from './screening-applicationForm.js';
import formService from '../application-form/form.services.js';

const FINAL_SCREENING_DECISIONS = ['advance', 'reject'];

class ScreeningService {
  // Layer 1 — extract facets from a CV file (multer file object).
  // Sends the file buffer directly to OpenAI — no local pdf-parse needed.
  async extractFacetsFromFile(applicant_id, file, context = {}) {
    if (!applicant_id) throw { status: 400, message: 'applicant_id is required' };
    if (!file) throw { status: 400, message: 'cv file is required' };

    const applicant = await screeningModel.getApplicant(applicant_id);
    if (!applicant) throw { status: 404, message: 'Applicant not found' };

    const aiContext = {
      ...context,
      metadata: { applicant_id, ...(context.metadata || {}) },
    };

    let facets;
    try {
      facets = await aiService.extractFacetsFromFile(file.buffer, file.originalname, aiContext);
    } catch (err) {
      throw { status: 400, message: `Failed to extract CV: ${err.message}` };
    }

    const updated = await screeningModel.setApplicantInformation(applicant_id, facets);
    return { applicant: updated, facets };
  }

  // Layer 1 — extract facets from raw text (useful when CV text is already available).
  async extractFacetsFromText(applicant_id, cvText, context = {}) {
    if (!applicant_id) throw { status: 400, message: 'applicant_id is required' };
    if (!cvText || typeof cvText !== 'string' || !cvText.trim()) {
      throw { status: 400, message: 'cv_text is required' };
    }
    const applicant = await screeningModel.getApplicant(applicant_id);
    if (!applicant) throw { status: 404, message: 'Applicant not found' };

    const aiContext = {
      ...context,
      metadata: { applicant_id, ...(context.metadata || {}) },
    };
    const facets = await aiService.extractFacets(cvText, aiContext);
    const updated = await screeningModel.setApplicantInformation(applicant_id, facets);
    return { applicant: updated, facets };
  }

  // Layer 2 — score one applicant against one job.
  async scoreApplicantForJob(applicant_id, job_id, context = {}) {
    if (!applicant_id) throw { status: 400, message: 'applicant_id is required' };
    if (!job_id) throw { status: 400, message: 'job_id is required' };

    const applicant = await screeningModel.getApplicant(applicant_id);
    if (!applicant) throw { status: 404, message: 'Applicant not found' };
    if (!applicant.information) {
      throw {
        status: 400,
        message: 'Applicant has no extracted facets. Run Layer 1 (extract-facets) first.',
      };
    }

    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };

    const aiContext = {
      ...context,
      metadata: { applicant_id, job_id, ...(context.metadata || {}) },
    };
    const score = await aiService.scoreApplicantAgainstJob(job, applicant.information, aiContext);
    const stored = await screeningModel.upsertScore({
      applicant_id,
      job_id,
      ...score,
    });
    return stored;
  }

  // Bulk re-score every candidate already in the pipeline for this job.
  async scoreBulkForJob(job_id, context = {}) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };

    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };

    const candidates = await screeningModel.getCandidatesByJob(job_id);
    const results = [];
    const errors = [];

    for (const c of candidates) {
      try {
        const stored = await this.scoreApplicantForJob(c.applicant_id, job_id, context);
        results.push(stored);
      } catch (err) {
        errors.push({ applicant_id: c.applicant_id, message: err.message || String(err) });
      }
    }
    return { scored: results.length, errors, results };
  }

  // Returns the automation decision applied for a candidate after Layer 2.
  // Caller is responsible for actually moving the candidate's stage / sending notifications.
  async resolveAutomationDecision(job_id, score) {
    if (!score || typeof score.overall_score !== 'number') return { action: 'review' };
    const settings = await automationModel.getByJobId(job_id);
    if (!settings || !settings.ai_screening) return { action: 'review' };

    if (settings.auto_reject && score.overall_score <= settings.reject_threshold) {
      return { action: 'reject', threshold: settings.reject_threshold };
    }
    if (settings.auto_advance && score.overall_score >= settings.advance_threshold) {
      return { action: 'advance', threshold: settings.advance_threshold };
    }
    return { action: 'review' };
  }

  // -------- Rubric flow (the new AI Matching menu) --------

  validateRubric(rubric) {
    if (!rubric || typeof rubric !== 'object') {
      throw { status: 400, message: 'rubric is required' };
    }
    const fixed = rubric.fixed_criteria || {};
    const required = ['skills', 'experience', 'education'];
    for (const key of required) {
      const w = Number(fixed[key]?.weight);
      if (!Number.isFinite(w) || w < 0 || w > 100) {
        throw { status: 400, message: `fixed_criteria.${key}.weight must be a number 0-100` };
      }
    }
    const customCriteria = Array.isArray(rubric.custom_criteria) ? rubric.custom_criteria : [];
    let total = required.reduce((s, k) => s + Number(fixed[k].weight), 0);
    for (const c of customCriteria) {
      const w = Number(c.weight);
      if (!c.description || typeof c.description !== 'string') {
        throw { status: 400, message: 'every custom_criteria entry needs a description string' };
      }
      if (!Number.isFinite(w) || w < 0 || w > 100) {
        throw { status: 400, message: 'custom_criteria weight must be a number 0-100' };
      }
      total += w;
    }
    if (Math.round(total) !== 100) {
      throw { status: 400, message: `weights must sum to 100 (got ${total})` };
    }
  }

  computeOverall(rubric, llmResult) {
    const fixed = rubric.fixed_criteria || {};
    const customCriteria = Array.isArray(rubric.custom_criteria) ? rubric.custom_criteria : [];

    let weightedSum =
      (llmResult.skills_score     || 0) * (Number(fixed.skills?.weight)     || 0) +
      (llmResult.experience_score || 0) * (Number(fixed.experience?.weight) || 0) +
      (llmResult.education_score  || 0) * (Number(fixed.education?.weight) || 0);

    const resultsByDescription = new Map(
      (llmResult.custom_criteria_results || []).map((r) => [r.description, r])
    );
    for (const c of customCriteria) {
      const r = resultsByDescription.get(c.description);
      const score = r ? Number(r.score) || 0 : 0;
      weightedSum += score * (Number(c.weight) || 0);
    }

    return Math.max(0, Math.min(100, Math.round(weightedSum / 100)));
  }

  async getRubric(job_id) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };
    return await screeningModel.getRubric(job_id);
  }

  async saveRubric(job_id, rubric) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };
    this.validateRubric(rubric);
    return await screeningModel.saveRubric(job_id, rubric);
  }

  // Score ALL candidates in a job (uses / saves rubric). Previously named runMatching.
  async scoreAllCandidates(job_id, { rubric: providedRubric, context = {} } = {}) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };

    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };

    let rubric = providedRubric;
    if (rubric) {
      this.validateRubric(rubric);
      await screeningModel.saveRubric(job_id, rubric);
    } else {
      rubric = await screeningModel.getRubric(job_id);
      if (!rubric) {
        throw { status: 400, message: 'No rubric provided and no saved rubric exists for this job' };
      }
    }

    const candidates = await screeningModel.getCandidatesByJob(job_id);
    const results = [];
    const errors = [];

    for (const c of candidates) {
      try {
        const applicant = await screeningModel.getApplicant(c.applicant_id);
        if (!applicant?.information) {
          errors.push({ applicant_id: c.applicant_id, message: 'No facets — run extract-facets first' });
          continue;
        }

        const aiContext = {
          ...context,
          metadata: { applicant_id: c.applicant_id, job_id, ...(context.metadata || {}) },
        };
        const llm = await aiService.scoreWithRubric(job, applicant.information, rubric, aiContext);
        const overall_score = this.computeOverall(rubric, llm);

        const stored = await screeningModel.upsertScore({
          applicant_id: c.applicant_id,
          job_id,
          overall_score,
          skills_score: llm.skills_score,
          skills_reason: llm.skills_reason,
          experience_score: llm.experience_score,
          experience_reason: llm.experience_reason,
          education_score: llm.education_score,
          education_reason: llm.education_reason,
          matched_skills: llm.matched_skills,
          missing_skills: llm.missing_skills,
          custom_criteria_results: llm.custom_criteria_results,
          rubric_snapshot: rubric,
          summary: llm.summary,
        });
        results.push(stored);
      } catch (err) {
        errors.push({ applicant_id: c.applicant_id, message: err.message || String(err) });
      }
    }

    return { scored: results.length, total_candidates: candidates.length, errors, results };
  }

  // Score ONE candidate against a job. Saves rubric if provided (so UI changes persist).
  // Use this from the candidate detail page so the UI rubric is respected.
  async scoreCandidate(job_id, applicant_id, { rubric: providedRubric, context = {} } = {}) {
    if (!job_id)      throw { status: 400, message: 'job_id is required' };
    if (!applicant_id) throw { status: 400, message: 'applicant_id is required' };

    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };

    let rubric = providedRubric;
    if (rubric) {
      this.validateRubric(rubric);
      await screeningModel.saveRubric(job_id, rubric);
    } else {
      rubric = await screeningModel.getRubric(job_id);
      if (!rubric) throw { status: 400, message: 'No rubric provided and no saved rubric exists for this job' };
    }

    const applicant = await screeningModel.getApplicant(applicant_id);
    if (!applicant?.information) {
      throw { status: 400, message: 'No CV facets — run Extract CV first' };
    }

    const aiContext = {
      ...context,
      metadata: { applicant_id, job_id, ...(context.metadata || {}) },
    };
    const llm = await aiService.scoreWithRubric(job, applicant.information, rubric, aiContext);
    const overall_score = this.computeOverall(rubric, llm);

    const stored = await screeningModel.upsertScore({
      applicant_id,
      job_id,
      overall_score,
      skills_score:              llm.skills_score,
      skills_reason:             llm.skills_reason,
      experience_score:          llm.experience_score,
      experience_reason:         llm.experience_reason,
      education_score:           llm.education_score,
      education_reason:          llm.education_reason,
      matched_skills:            llm.matched_skills,
      missing_skills:            llm.missing_skills,
      custom_criteria_results:   llm.custom_criteria_results,
      rubric_snapshot:           rubric,
      summary:                   llm.summary,
    });

    return { scored: 1, result: stored };
  }

  // Best-effort auto-match, called right after a candidate is added to a
  // job's pipeline (sync auto-promote, backfill, or manual "Add to Candidate")
  // so a score shows up without a manual "Run Matching" click. Silently no-ops
  // — never throws — if the job has no saved rubric yet or the applicant has
  // no parsed facets yet; those are normal, expected states, not failures.
  async autoScoreIfPossible(applicant_id, job_id) {
    try {
      const job = await jobModel.getById(job_id);
      const context = { company_id: job?.company_id ?? null };
      return await this.scoreCandidate(job_id, applicant_id, { context });
    } catch (err) {
      console.error(`Auto-match skipped for applicant ${applicant_id} → job ${job_id}: ${err.message}`);
      return null;
    }
  }

  async getMatchingResults(job_id) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };
    return await screeningModel.getResultsByJob(job_id);
  }

  // L3 Candidate detail — get the parent row hydrated with everything the page needs.
  // Lazy-creates the candidate_screening row if missing (e.g. for master_candidate
  // rows created before this table existed). Optionally scoped to caller's company.
  async getScreening(screening_id, { company_id = null } = {}) {
    if (!screening_id) throw { status: 400, message: 'screening_id is required' };
    const row = await screeningModel.getScreeningById(screening_id);
    if (!row) throw { status: 404, message: 'Screening not found' };
    if (company_id && row.company_id && row.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }
    return row;
  }

  // L3 Candidate detail — by master_candidate.id (lazy-creates the screening row).
  async getScreeningByCandidateId(candidate_id, { company_id = null } = {}) {
    if (!candidate_id) throw { status: 400, message: 'candidate_id is required' };
    const screening_id = await screeningModel.ensureScreeningForCandidate(candidate_id);
    return this.getScreening(screening_id, { company_id });
  }

  // L4 Calibration — ready cohort for one job (scored, no decision yet).
  async getCalibration(job_id, { company_id = null } = {}, query = {}) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };
    if (company_id && job.company_id && job.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }
    const { search, bucket, min_score, qa_filled, page, pageSize } = query;
    return await screeningModel.getCalibrationCohort(job_id, { search, bucket, min_score, qa_filled, page, pageSize });
  }

  async advanceBulk(job_id, { candidate_ids, decision_reason, decided_by, company_id = null }) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    if (!Array.isArray(candidate_ids) || candidate_ids.length === 0) {
      throw { status: 400, message: 'candidate_ids must be a non-empty array' };
    }
    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };
    if (company_id && job.company_id && job.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }

    const advanced = [];
    const skipped = [];
    const errors = [];
    const interview_ids = [];

    for (const candidate_id of candidate_ids) {
      try {
        const screening_id = await screeningModel.ensureScreeningForCandidate(candidate_id);
        const existing = await screeningModel.getScreeningById(screening_id);
        if (!existing) { errors.push({ candidate_id, message: 'not found' }); continue; }
        if (company_id && existing.company_id && existing.company_id !== company_id) {
          errors.push({ candidate_id, message: 'cross-tenant denied' });
          continue;
        }
        if (existing.decision) {
          skipped.push({ candidate_id, reason: `already ${existing.decision}` });
          continue;
        }

        await CandidatePipelineService.addStage(existing.candidate_id, existing.latest_stage, 'advance');
        await screeningModel.setScreeningDecision({
          screening_id, decision: 'advance', decision_reason, decided_by,
        });

        const interviewRow = await getDb().query(
          `SELECT id FROM candidate_interview WHERE candidate_id = $1 AND job_id = $2`,
          [existing.candidate_id, existing.job_id]
        );
        if (interviewRow.rows[0]) interview_ids.push(interviewRow.rows[0].id);

        advanced.push(candidate_id);
      } catch (err) {
        errors.push({ candidate_id, message: err.message || String(err) });
      }
    }

    return { advanced, skipped, errors, interview_ids };
  }

  // Bulk reject for the Screening & Matching stage — thin wrapper around
  // candidate-pipeline's fixed-query rejectBulk (which flags the pipeline
  // stage and flips candidate_screening.decision via rejectScreeningsBulk).
  // Unlike advanceBulk above, this never loops per candidate.
  async rejectBulk(job_id, { candidate_ids, decision_reason, decided_by, company_id = null } = {}) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    if (!Array.isArray(candidate_ids) || candidate_ids.length === 0) {
      throw { status: 400, message: 'candidate_ids must be a non-empty array' };
    }
    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };
    if (company_id && job.company_id && job.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }

    const jobStage = await jobStageService.getByJobId(job_id);
    const screeningStage = jobStage.stages?.find((s) => s.category === 'Screening & Matching');
    if (!screeningStage) {
      throw { status: 409, message: 'This job has no Screening & Matching stage configured' };
    }

    return await CandidatePipelineService.rejectBulk(job_id, candidate_ids, screeningStage.id, {
      decision_reason, decided_by,
    });
  }

  async setDecision({ screening_id, decision, decision_reason, decided_by, company_id = null }) {
    if (!screening_id) throw { status: 400, message: 'screening_id is required' };
    const valid = ['advance', 'hold', 'reject'];
    if (!valid.includes(decision)) {
      throw { status: 400, message: `decision must be one of: ${valid.join(', ')}` };
    }
    const existing = await screeningModel.getScreeningById(screening_id);
    
    if (!existing) throw { status: 404, message: 'Screening not found' };
    if (company_id && existing.company_id && existing.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }
    // Advance and reject are final (the UI locks them too). Without this a
    // repeated advance would move the candidate one more stage each time.
    if (FINAL_SCREENING_DECISIONS.includes(existing.decision)) {
      throw { status: 409, message: `Decision already recorded as "${existing.decision}" and cannot be changed` };
    }

    // addStage always moves the candidate to the NEXT stage, so only an
    // advance may call it. Hold and reject keep the candidate where they are;
    // reject also flags that stage as failed in the pipeline.
    let updateStage = null;
    if (decision === 'advance') {
      updateStage = await CandidatePipelineService.addStage(existing.candidate_id, existing.latest_stage, decision);
    } else if (decision === 'reject') {
      updateStage = await CandidatePipelineService.rejectStage(existing.candidate_id, {
        category: 'Screening & Matching',
        source: 'screening',
        reason: decision_reason || null,
      });
    }
    const updateDecision = await screeningModel.setScreeningDecision({
      screening_id, decision, decision_reason, decided_by,
    });
    return {updateStage, updateDecision}
  }

  async markScoreViewed(score_id) {
    if (!score_id) throw { status: 400, message: 'score_id is required' };
    const updated = await screeningModel.markScoreViewed(score_id);
    if (!updated) throw { status: 404, message: 'Score not found' };
    return updated;
  }

  // L1 Workboard — cross-position triage for the caller's company.
  async getWorkboard(company_id) {
    if (!company_id) throw { status: 400, message: 'company_id is required' };
    return await screeningModel.getWorkboardData(company_id);
  }


  async getLaneCandidates(job_id, engine, { page, pageSize, search } = {}) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    const validEngines = ['parse', 'match', 'qa', 'ready'];
    if (engine && !validEngines.includes(engine)) {
      throw { status: 400, message: `engine must be one of: ${validEngines.join(', ')}` };
    }
    return await screeningModel.getCandidatesByJobAndEngine(job_id, engine || null, { page, pageSize, search });
  }

  // Summary-tile counts only — see getEngineCounts() model comment.
  async getEngineCounts(job_id) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    return await screeningModel.getEngineCounts(job_id);
  }

  // Parse a list of applicants (one extractFacets call each). Used by L1 multi-select.
  async parseBulk(applicant_ids, context = {}) {
    if (!Array.isArray(applicant_ids) || applicant_ids.length === 0) {
      throw { status: 400, message: 'applicant_ids must be a non-empty array' };
    }
    const results = [];
    const errors = [];
    for (const id of applicant_ids) {
      try {
        const applicant = await screeningModel.getApplicant(id);
        if (!applicant) { errors.push({ applicant_id: id, message: 'Applicant not found' }); continue; }
        if (applicant.information) { results.push({ applicant_id: id, skipped: true, reason: 'already parsed' }); continue; }
        if (!applicant.attachment) { errors.push({ applicant_id: id, message: 'No CV attachment to parse' }); continue; }
        // For v1 we expect a cv_text to be supplied at parse time; without an
        // attachment-fetch pipeline, mark as skipped and surface the gap.
        errors.push({ applicant_id: id, message: 'CV file fetch not implemented — use extract-facets manually' });
      } catch (err) {
        errors.push({ applicant_id: id, message: err.message || String(err) });
      }
    }
    return { parsed: results.length, total: applicant_ids.length, results, errors };
  }

  // Score a specific list of applicants against one job. Skips already-scored unless force=true.
  // Previously named matchBulk.
  async scoreCandidatesList(job_id, applicant_ids, { force = false, context = {} } = {}) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    if (!Array.isArray(applicant_ids) || applicant_ids.length === 0) {
      throw { status: 400, message: 'applicant_ids must be a non-empty array' };
    }
    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };

    const rubric = await screeningModel.getRubric(job_id);
    if (!rubric) throw { status: 400, message: 'Job has no rubric — save one from AI Screening first' };
    this.validateRubric(rubric);

    const results = [];
    const errors = [];

    for (const applicant_id of applicant_ids) {
      try {
        if (!force) {
          const existing = await screeningModel.getByApplicantAndJob(applicant_id, job_id);
          if (existing) { results.push({ applicant_id, skipped: true, reason: 'already scored' }); continue; }
        }

        const applicant = await screeningModel.getApplicant(applicant_id);
        if (!applicant?.information) {
          errors.push({ applicant_id, message: 'No facets — run parse first' });
          continue;
        }

        const aiContext = {
          ...context,
          metadata: { applicant_id, job_id, ...(context.metadata || {}) },
        };
        const llm = await aiService.scoreWithRubric(job, applicant.information, rubric, aiContext);
        const overall_score = this.computeOverall(rubric, llm);

        const stored = await screeningModel.upsertScore({
          applicant_id,
          job_id,
          overall_score,
          skills_score: llm.skills_score,
          skills_reason: llm.skills_reason,
          experience_score: llm.experience_score,
          experience_reason: llm.experience_reason,
          education_score: llm.education_score,
          education_reason: llm.education_reason,
          matched_skills: llm.matched_skills,
          missing_skills: llm.missing_skills,
          custom_criteria_results: llm.custom_criteria_results,
          rubric_snapshot: rubric,
          summary: llm.summary,
        });
        results.push(stored);
      } catch (err) {
        errors.push({ applicant_id, message: err.message || String(err) });
      }
    }

    return { scored: results.length, total: applicant_ids.length, errors, results };
  }

  // -------- end rubric flow --------

  async getResult(applicant_id, job_id) {
    if (!applicant_id || !job_id) {
      throw { status: 400, message: 'applicant_id and job_id are required' };
    }
    return await screeningModel.getByApplicantAndJob(applicant_id, job_id);
  }

  async search(params) {
    return await screeningModel.search(params);
  }


  async qaGenerate(screening_id, { focus_area, num_questions, language } = {}, context = {}) {
    if (!screening_id) throw { status: 400, message: 'screening_id is required' };

    const ctx = await screeningModel.getQaContext(screening_id);
    if (!ctx) throw { status: 404, message: 'Screening not found' };
    if (!ctx.facets) throw { status: 400, message: 'Candidate CV not parsed yet — cannot generate questions' };

    // Follow-up Q&A is the step after AI Matching — require a score first.
    const score = await screeningModel.getByApplicantAndJob(ctx.applicant_id, ctx.job_id);
    if (!score) {
      throw { status: 400, message: 'Run AI Matching for this candidate before generating follow-up Q&A' };
    }

    const job = await jobModel.getById(ctx.job_id);
    if (!job) throw { status: 404, message: 'Job not found' };

    const aiContext = { ...context, metadata: { screening_id, ...(context.metadata || {}) } };
    const { questions } = await aiService.generateFollowupQuestions(
      job,
      ctx.facets,
      { focusArea: focus_area, numQuestions: num_questions, language },
      aiContext
    );

    return await screeningModel.upsertQa({
      screening_id,
      focus_area: focus_area || null,
      language: language || null,
      num_questions: questions.length,
      questions,
      created_by: context.user_id || null,
    });
  }

  // The standard Application Form template (static single source of truth).
  // Recruiter UI fetches this for the read-only preview.
  getApplicationFormTemplate() {
    return getApplicationFormTemplate();
  }

  // Read the current Q&A set (without response data — answers + submitted form are
  // the deferred inbox, surfaced via qaGetWithAnswers). Keeps the schema snapshot.
  async qaGet(screening_id) {
    const qa = await screeningModel.getQaByScreening(screening_id);
    if (!qa) return null;
    const { answers, application_form, ...rest } = qa;
    return rest;
  }

  // Persist recruiter edits to the drafted questions.
  async qaUpdate(screening_id, questions) {
    if (!Array.isArray(questions) || questions.length === 0) {
      throw { status: 400, message: 'questions[] is required' };
    }
    const clean = questions
      .filter((q) => q && typeof q === 'object' && typeof q.text === 'string' && q.text.trim())
      .map((q) => ({ topic: typeof q.topic === 'string' ? q.topic.trim() : '', text: q.text.trim() }));
    if (clean.length === 0) throw { status: 400, message: 'No valid questions provided' };

    const updated = await screeningModel.updateQaQuestions(screening_id, clean);
    if (!updated) throw { status: 404, message: 'No Q&A set for this screening — generate first' };
    return updated;
  }

// Email the questions to the candidate via the portal link; mark the set sent.
  async qaSend(screening_id, company_id) {
    const qa = await screeningModel.getQaByScreening(screening_id);
    if (!qa) throw { status: 404, message: 'No Q&A set for this screening — generate first' };
    if (!Array.isArray(qa.questions) || qa.questions.length === 0) {
      throw { status: 400, message: 'Q&A set has no questions' };
    }

    const ctx = await screeningModel.getQaContext(screening_id);
    if (!ctx?.candidate_email) {
      throw { status: 400, message: `Candidate "${ctx?.candidate_name || screening_id}" has no email on the linked applicant` };
    }
    if (company_id && ctx.company_id && ctx.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }

    const expired_at = new Date(Date.now() + 48 * 60 * 60 * 1000);
    // Company's default questions + this job's additional ones, combined —
    // never the static template. A company form that isn't set up yet
    // doesn't block this; the job's own questions can stand alone.
    const combined = await formService.getCombinedForm(ctx.company_id, ctx.job_id);
    const sent = await screeningModel.markQaSent(screening_id, expired_at, combined.schema);

    const origin = (process.env.PORTAL_BASE_URL || 'http://localhost:5173')
      .replace(/\/+$/, '')
      .replace(/\/portal$/, '');
    const link = `${origin}/portal/qa/${qa.token}`;

    const template = await EmailTemplateService.getResolved(company_id, STAGE_SCREENING, 'qa_invite');    
    await sendTemplatedEmail({
      candidateName: ctx.candidate_name,
      candidateEmail: ctx.candidate_email,
      template,
      link,
      vars: { CANDIDATE_NAME: ctx.candidate_name, JOB_TITLE: ctx.job_title },
    });

    return { sent_to: ctx.candidate_email, link, status: sent.status, expired_at: sent.expired_at };
  }

  async previewQa(screening_id, company_id) {
    const qa = await screeningModel.getQaByScreening(screening_id);
    if (!qa) throw { status: 404, message: 'No Q&A set for this screening — generate first' };

    const ctx = await screeningModel.getQaContext(screening_id);
    if (!ctx?.candidate_email) {
      throw { status: 400, message: `Candidate "${ctx?.candidate_name || screening_id}" has no email on the linked applicant` };
    }

    const origin = (process.env.PORTAL_BASE_URL || 'http://localhost:5173')
      .replace(/\/+$/, '')
      .replace(/\/portal$/, '');
    const link = `${origin}/portal/qa/${qa.token}`;

    const template = await EmailTemplateService.getResolved(company_id, STAGE_SCREENING, 'qa_invite');
    const vars = { CANDIDATE_NAME: ctx.candidate_name, JOB_TITLE: ctx.job_title };

    const interpolate = (str) => {
      let out = str;
      for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{{${k}}}`, v ?? '');
      return out.replace(/\{\{LINK\}\}/g, link);
    };

    return { to: ctx.candidate_email, subject: interpolate(template.subject), body: interpolate(template.body) };
  }

  async qaGetWithAnswers(screening_id) {
    if (!screening_id) throw { status: 400, message: 'screening_id is required' };
    return await screeningModel.getQaByScreening(screening_id);
  }

  async qaInbox(company_id) {
    if (!company_id) throw { status: 400, message: 'company_id is required' };
    return await screeningModel.qaInbox(company_id);
  }
}

export default new ScreeningService();
