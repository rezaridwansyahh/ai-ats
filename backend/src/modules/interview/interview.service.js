import interviewModel from './interview.model.js';
import jobModel from '../job/job.model.js';
import aiService from '../../shared/services/ai.service.js';
import interviewPackService from '../interview-pack/interview-pack.service.js';
import interviewPackModel from '../interview-pack/interview-pack.model.js';
import candidatePipelineService from '../candidate-pipeline/candidate-pipeline.service.js';
import getDb from '../../config/postgres.js';

const DEFAULT_RUBRIC_ITEMS = [
  { competency_code: 'HRD-01', competency_name: 'Leadership',                           weight: 1 },
  { competency_code: 'HRD-02', competency_name: 'Planning & Organizing',                weight: 1 },
  { competency_code: 'HRD-03', competency_name: 'Problem Solving & Decision Making',    weight: 1 },
  { competency_code: 'HRD-04', competency_name: 'Value for Best Quality',               weight: 1 },
  { competency_code: 'HRD-05', competency_name: 'Creativity',                           weight: 1 },
  { competency_code: 'HRD-06', competency_name: 'Teamwork',                             weight: 1 },
];

class InterviewService {
  async getWorkboard(company_id) {
    if (!company_id) throw { status: 400, message: 'company_id is required' };
    return await interviewModel.getWorkboardData(company_id);
  }

  async getScorecardsOwed(company_id) {
    if (!company_id) throw { status: 400, message: 'company_id is required' };
    return await interviewModel.getScorecardsOwed(company_id);
  }

  async getInterview(interview_id, { company_id = null } = {}) {
    if (!interview_id) throw { status: 400, message: 'interview_id is required' };
    const row = await interviewModel.getById(interview_id);
    if (!row) throw { status: 404, message: 'Interview not found' };
    if (company_id && row.company_id && row.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }
    return row;
  }

  async getInterviewByCandidateId(candidate_id, { company_id = null } = {}) {
    if (!candidate_id) throw { status: 400, message: 'candidate_id is required' };
    const row = await interviewModel.ensureInterviewForCandidate(candidate_id);
    if (company_id && row.company_id && row.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }
    // Fetch full hydrated object (same shape as getById)
    return await interviewModel.getById(row.id);
  }

  async getInterviewsByJob(job_id, { company_id = null } = {}) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };
    if (company_id && job.company_id && job.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }
    return await interviewModel.getCandidateByJob(job_id);
  }

  async updateStatus(interview_id, { status, company_id = null } = {}) {
    if (!interview_id) throw { status: 400, message: 'interview_id is required' };
    const valid = ['setup', 'scheduled', 'ongoing', 'result', 'cancelled', 'done'];
    if (!valid.includes(status)) {
      throw { status: 400, message: `status must be one of: ${valid.join(', ')}` };
    }
    const existing = await interviewModel.getById(interview_id);
    if (!existing) throw { status: 404, message: 'Interview not found' };
    if (company_id && existing.company_id && existing.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }
    return await interviewModel.updateInterviewStatus(interview_id, status);
  }

  async getSchedules(interview_id, { company_id = null } = {}) {
    if (!interview_id) throw { status: 400, message: 'interview_id is required' };
    const interview = await interviewModel.getById(interview_id);
    if (!interview) throw { status: 404, message: 'Interview not found' };
    if (company_id && interview.company_id && interview.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }
    return await interviewModel.getSchedulesByInterview(interview_id);
  }

  async createSchedule(interview_id, { title, description, scheduled_at, company_id = null, created_by = null } = {}) {
    if (!interview_id) throw { status: 400, message: 'interview_id is required' };
    if (!title || !title.trim()) throw { status: 400, message: 'title is required' };
    if (!scheduled_at) throw { status: 400, message: 'scheduled_at is required' };

    const interview = await interviewModel.getById(interview_id);
    if (!interview) throw { status: 404, message: 'Interview not found' };
    if (company_id && interview.company_id && interview.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }

    const count = await interviewModel.countSchedules(interview_id);
    if (count >= 3) {
      throw { status: 400, message: 'Maximum 3 sessions per interview round' };
    }

    const locked = await interviewModel.isScheduleCreationLocked(interview_id);
    if (locked) {
      throw {
        status: 400,
        message: 'A session is already active for this round. Resolve it, or start a new round via "Interview Again".',
      };
    }

    const schedule = await interviewModel.createSchedule({
      interview_id,
      company_id:  company_id || interview.company_id || null,
      title:       title.trim(),
      description: description || null,
      scheduled_at,
      created_by,
    });

    await interviewModel.syncScheduledAt(interview_id);
    return schedule;
  }

  async updateSchedule(schedule_id, fields, { company_id = null } = {}) {
    if (!schedule_id) throw { status: 400, message: 'schedule_id is required' };

    const existing = await interviewModel.getScheduleById(schedule_id);
    if (!existing) throw { status: 404, message: 'Schedule not found' };

    if (company_id) {
      const interview = await interviewModel.getById(existing.interview_id);
      if (interview?.company_id && interview.company_id !== company_id) {
        throw { status: 403, message: 'Cross-tenant access denied' };
      }
    }

    const allowed = {};
    if (fields.title        !== undefined) allowed.title        = fields.title.trim();
    if (fields.description  !== undefined) allowed.description  = fields.description || null;
    if (fields.scheduled_at !== undefined) allowed.scheduled_at = fields.scheduled_at;

    if (Object.keys(allowed).length === 0) {
      throw { status: 400, message: 'No valid fields to update' };
    }

    const updated = await interviewModel.updateSchedule(schedule_id, allowed);
    await interviewModel.syncScheduledAt(existing.interview_id);
    return updated;
  }

  async confirmSchedule(schedule_id, { confirmed_by = null, confirmation_note = null, company_id = null } = {}) {
    if (!schedule_id) throw { status: 400, message: 'schedule_id is required' };

    const existing = await interviewModel.getScheduleById(schedule_id);
    if (!existing) throw { status: 404, message: 'Schedule not found' };

    if (company_id) {
      const interview = await interviewModel.getById(existing.interview_id);
      if (interview?.company_id && interview.company_id !== company_id) {
        throw { status: 403, message: 'Cross-tenant access denied' };
      }
    }

    if (existing.confirmed) return existing; 
    return await interviewModel.confirmSchedule(schedule_id, { confirmed_by, confirmation_note });
  }

  async unconfirmSchedule(schedule_id, { company_id = null } = {}) {
    if (!schedule_id) throw { status: 400, message: 'schedule_id is required' };

    const existing = await interviewModel.getScheduleById(schedule_id);
    if (!existing) throw { status: 404, message: 'Schedule not found' };

    if (company_id) {
      const interview = await interviewModel.getById(existing.interview_id);
      if (interview?.company_id && interview.company_id !== company_id) {
        throw { status: 403, message: 'Cross-tenant access denied' };
      }
    }

    if (!existing.confirmed) return existing; 
    return await interviewModel.unconfirmSchedule(schedule_id);
  }

  async deleteSchedule(schedule_id, { company_id = null } = {}) {
    if (!schedule_id) throw { status: 400, message: 'schedule_id is required' };

    const existing = await interviewModel.getScheduleById(schedule_id);
    if (!existing) throw { status: 404, message: 'Schedule not found' };

    if (company_id) {
      const interview = await interviewModel.getById(existing.interview_id);
      if (interview?.company_id && interview.company_id !== company_id) {
        throw { status: 403, message: 'Cross-tenant access denied' };
      }
    }

    if (existing.confirmed) {
      throw { status: 400, message: 'Cannot delete a confirmed session — unconfirm it first' };
    }

    const deleted = await interviewModel.deleteSchedule(schedule_id);
    await interviewModel.syncScheduledAt(existing.interview_id);
    return deleted;
  }

  async recordOutcome(schedule_id, { status, outcome_note = null, company_id = null } = {}) {
    if (!schedule_id) throw { status: 400, message: 'schedule_id is required' };

    const validOutcomes = ['interviewed', 'no_show', 'reschedule'];
    if (!validOutcomes.includes(status)) {
      throw { status: 400, message: `status must be one of: ${validOutcomes.join(', ')}` };
    }

    const existing = await interviewModel.getScheduleById(schedule_id);
    if (!existing) throw { status: 404, message: 'Schedule not found' };

    // only confirmed sessions can have an outcome recorded
    if (!existing.confirmed) {
      throw { status: 400, message: 'Session must be confirmed before recording an outcome' };
    }

    if (company_id) {
      const interview = await interviewModel.getById(existing.interview_id);
      if (interview?.company_id && interview.company_id !== company_id) {
        throw { status: 403, message: 'Cross-tenant access denied' };
      }
    }

    const updated = await interviewModel.recordOutcome(schedule_id, { status, outcome_note });

    // 'reschedule' means the meeting never happened — loop the candidate back
    // to the Schedule sub-stage instead of parking them in Result.
    const cascadeStatus = status === 'reschedule' ? 'scheduled' : 'result';
    await interviewModel.updateInterviewStatus(existing.interview_id, cascadeStatus);

    return updated;
  }

  async clearOutcome(schedule_id, { company_id = null } = {}) {
    if (!schedule_id) throw { status: 400, message: 'schedule_id is required' };

    const existing = await interviewModel.getScheduleById(schedule_id);
    if (!existing) throw { status: 404, message: 'Schedule not found' };

    if (company_id) {
      const interview = await interviewModel.getById(existing.interview_id);
      if (interview?.company_id && interview.company_id !== company_id) {
        throw { status: 403, message: 'Cross-tenant access denied' };
      }
    }

    const cleared = await interviewModel.clearOutcome(schedule_id);

    // revert parent status back to ongoing since the session is still confirmed
    // (outcomes can only be recorded on confirmed sessions — see recordOutcome)
    await interviewModel.updateInterviewStatus(existing.interview_id, 'ongoing');

    return cleared;
  }

  // "Interview Again" — starts a fresh round for this candidate. Prior
  // schedule + scorecard history stays untouched (queryable via
  // getScheduleHistory / getScorecardHistory), the candidate re-enters the
  // Schedule sub-stage under the new round.
  async reInterview(interview_id, { company_id = null } = {}) {
    if (!interview_id) throw { status: 400, message: 'interview_id is required' };

    const existing = await interviewModel.getById(interview_id);
    if (!existing) throw { status: 404, message: 'Interview not found' };
    if (company_id && existing.company_id && existing.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }
    if (!['result', 'done'].includes(existing.status)) {
      throw { status: 400, message: 'Interview Again is only available after a result or completed scorecard for the current round' };
    }

    return await interviewModel.startNextRound(interview_id);
  }

  async getPrep(job_id, { company_id = null } = {}) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };
    if (company_id && job.company_id && job.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }
    return await interviewModel.getPrepByJob(job_id);
  }

  async generateQuestions(job_id, { num_questions, language, company_id = null } = {}, context = {}) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };

    const ctx = await interviewModel.getPrepContext(job_id);
    const job = ctx
      ? { job_title: ctx.job_title, job_desc: ctx.job_desc, required_skills: ctx.required_skills, preferred_skills: ctx.preferred_skills, qualifications: ctx.qualifications }
      : await jobModel.getById(job_id);

    if (!job) throw { status: 404, message: 'Job not found' };

    const hasScorecard = await interviewModel.hasSubmittedScorecardsByJob(job_id);
    if (hasScorecard) {
      throw { status: 400, message: 'Cannot regenerate — scorecards already submitted for this job' };
    }

    const aiContext = {
      ...context,
      metadata: { job_id, ...(context.metadata || {}) },
    };

    const { questions } = await aiService.generateInterviewQuestions(
      job,
      { numQuestions: num_questions, language, rubric_items: ctx?.rubric_items || [] },
      aiContext
    );

    const existingRubric = ctx?.rubric_items || [];

    return await interviewModel.upsertPrep({
      job_id,
      company_id:  company_id || job.company_id || null,
      questions,
      rubric_items: existingRubric,
      created_by:  context.user_id || null,
    });
  }

  async updateQuestions(job_id, questions, { company_id = null } = {}) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    if (!Array.isArray(questions) || questions.length === 0) {
      throw { status: 400, message: 'questions[] is required' };
    }

    const prep = await interviewModel.getPrepByJob(job_id);
    if (!prep) throw { status: 404, message: 'No prep found for this job — generate first' };
    if (company_id && prep.company_id && prep.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }
    const hasScorecard = await interviewModel.hasSubmittedScorecardsByJob(job_id);
    if (hasScorecard) {
      throw { status: 400, message: 'Cannot edit — scorecards already submitted for this job' };
    }

    const clean = questions
      .filter((q) => q && typeof q === 'object' && typeof q.text === 'string' && q.text.trim())
      .map((q) => ({
        id:        q.id ?? null,
        competency: typeof q.competency === 'string' ? q.competency.trim() : null,
        source:    q.source === 'open' ? 'open' : 'jd_generated',
        text:      q.text.trim(),
        follow_up: typeof q.follow_up === 'string' ? q.follow_up.trim() : null,
      }));

    if (clean.length === 0) throw { status: 400, message: 'No valid questions provided' };

    const updated = await interviewModel.updatePrepQuestions(job_id, clean);
    if (!updated) throw { status: 404, message: 'Prep not found' };
    return updated;
  }

  async getScorecard(interview_id, { company_id = null } = {}) {
    if (!interview_id) throw { status: 400, message: 'interview_id is required' };
    const interview = await interviewModel.getById(interview_id);
    if (!interview) throw { status: 404, message: 'Interview not found' };
    if (company_id && interview.company_id && interview.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }
    return await interviewModel.getScorecardByInterview(interview_id);
  }

  async saveScorecard(interview_id, {
    competency_scores, competency_comments,
    recommendation, standout_strengths, concerns,
    is_draft = true, company_id = null, submitted_by = null,
  } = {}) {
    if (!interview_id) throw { status: 400, message: 'interview_id is required' };
    if (!competency_scores || typeof competency_scores !== 'object') {
      throw { status: 400, message: 'competency_scores is required' };
    }

    const interview = await interviewModel.getById(interview_id);
    if (!interview) throw { status: 404, message: 'Interview not found' };
    if (company_id && interview.company_id && interview.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }

    const prep = await interviewModel.getPrepByJob(interview.job_id);
    
    // pull rubric_items so the model can compute weighted_total — also used
    // below to validate incoming codes against THIS job's actual rubric,
    // since competencies are no longer a fixed global set.
    const rubric_items = (prep?.rubric_items && prep.rubric_items.length > 0)
      ? prep.rubric_items
      : Object.keys(competency_scores).map((code) => ({
        competency_code: code,
        weight: 1,
      }));
    
    // validate scores are 1–7, and codes match this job's configured rubric
    const validCodes = rubric_items.map((item) => item.competency_code);
    for (const [code, score] of Object.entries(competency_scores)) {
      if(!validCodes.includes(code)){
        throw { status: 400, message: `Unknown competency code: ${code}` };
      }
      const n = Number(score);
      if(!Number.isFinite(n) || n < 1 || n > 7){
        throw { status: 400, message: `Score for ${code} must be between 1 and 7` };
      }
    }

    const scorecard = await interviewModel.upsertScorecard({
      interview_id,
      company_id:          company_id || interview.company_id || null,
      competency_scores,
      competency_comments: competency_comments || {},
      recommendation:      recommendation || null,
      standout_strengths:  standout_strengths || null,
      concerns:            concerns || null,
      rubric_items,
      submitted_by,
      is_draft,
    });

    // when submitted (not draft) flip candidate_interview status to 'done'
    if (is_draft === false) {
      await interviewModel.updateInterviewStatus(interview_id, 'done');
    }

    return scorecard;
  }

  async deleteScorecard(interview_id, { company_id = null } = {}) {
    if (!interview_id) throw { status: 400, message: 'interview_id is required' };
    const interview = await interviewModel.getById(interview_id);
    if (!interview) throw { status: 404, message: 'Interview not found' };
    if (company_id && interview.company_id && interview.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }
    return await interviewModel.deleteScorecard(interview_id);
  }  

  async getDecideByJob(job_id, { company_id = null } = {}) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };
    if (company_id && job.company_id && job.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }
    return await interviewModel.getDecideByJob(job_id);
  }

  // Mirrors an interview verdict onto the candidate's pipeline stage: a reject
  // flags the Interview stage as failed, anything else clears that flag (the
  // decision can be changed or reset here, unlike screening). Best effort —
  // the candidate_interview row is the record of the decision, so a failure is
  // logged rather than undoing it. Never throws.
  async _syncStageRejection(candidate_id, decision, reject_reason = null) {
    try {
      if (decision === 'rejected') {
        await candidatePipelineService.rejectStage(candidate_id, {
          category: 'Interview',
          source: 'interview',
          reason: reject_reason,
        });
      } else {
        await candidatePipelineService.clearRejection(candidate_id, 'Interview');
      }
    } catch (err) {
      console.error(`Failed to sync interview decision to pipeline for candidate ${candidate_id}:`, err?.message || err);
    }
  }

  // Single-candidate decide — used by the Advance/Reject buttons on the
  // candidate detail page's Decide tab. Never touches a decisions[] array,
  // so there is no loop/array path that could ever affect another candidate.
  async decideCandidate(interview_id, { decision, reject_reason, reject_note, company_id = null, decided_by = null } = {}) {
    if (!interview_id) throw { status: 400, message: 'interview_id is required' };

    const validDecisions = ['advanced', 'rejected'];
    if (!validDecisions.includes(decision)) {
      throw { status: 400, message: `decision must be one of: ${validDecisions.join(', ')}` };
    }
    const validRejectReasons = [
      'skill_gap_core_competency', 'below_score_band_rubric',
      'stronger_candidate_selected', 'communication_culture_fit',
      'withdrew_counter_offer', 'other',
    ];
    if (decision === 'rejected') {
      if (!reject_reason) throw { status: 400, message: 'reject_reason is required for rejected candidates' };
      if (!validRejectReasons.includes(reject_reason)) throw { status: 400, message: `invalid reject_reason: ${reject_reason}` };
    }

    const existing = await interviewModel.getById(interview_id);
    if (!existing) throw { status: 404, message: 'Interview not found' };
    if (company_id && existing.company_id && existing.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }

    const updated = await interviewModel.decideOne(interview_id, {
      decision, reject_reason, reject_note, decided_by,
    });
    if (!updated) throw { status: 404, message: 'Interview not found' };

    // Clear/flag the rejection first: addStage refuses a candidate who is
    // still marked rejected, which matters when a reject is changed to advance.
    await this._syncStageRejection(updated.candidate_id, decision, reject_reason);

    // Advance this ONE candidate's pipeline stage — no array, no loop, and no
    // raw SQL against master_candidate; addStage already knows how to find
    // the candidate's current stage and move to next.
    if (decision === 'advanced') {
      try {
        const pipeline = await candidatePipelineService.getById(updated.candidate_id);
        if (pipeline?.latest_stage) {
          candidatePipelineService.addStage(updated.candidate_id, pipeline.latest_stage, 'advanced')
            .catch((err) => console.error(
              `Failed to advance pipeline for candidate ${updated.candidate_id}:`,
              err?.message || err
            ));
        }
      } catch (err) {
        console.error(`Failed to look up pipeline for candidate ${updated.candidate_id}:`, err?.message || err);
      }
    }

    return updated;
  }

  async bulkDecide(job_id, { decisions, company_id = null, decided_by = null } = {}) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    if (!Array.isArray(decisions) || decisions.length === 0) {
      throw { status: 400, message: 'decisions[] is required' };
    }
    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };
    if (company_id && job.company_id && job.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }
    const validDecisions    = ['advanced', 'rejected', 'hold'];
    const validRejectReasons = [
      'skill_gap_core_competency', 'below_score_band_rubric',
      'stronger_candidate_selected', 'communication_culture_fit',
      'withdrew_counter_offer', 'other',
    ];
    for (const d of decisions) {
      if (!d.candidateInterviewId) throw { status: 400, message: 'each decision needs a candidateInterviewId' };
      if (!validDecisions.includes(d.decision)) throw { status: 400, message: `decision must be one of: ${validDecisions.join(', ')}` };
      if (d.decision === 'rejected') {
        if (!d.reject_reason) throw { status: 400, message: 'reject_reason is required for rejected candidates' };
        if (!validRejectReasons.includes(d.reject_reason)) throw { status: 400, message: `invalid reject_reason: ${d.reject_reason}` };
      }
    }
    const result = await interviewModel.bulkDecide(job_id, decisions, decided_by);

    const decidedRows = await getDb().query(
      `SELECT ci.id, ci.candidate_id
         FROM candidate_interview ci
        WHERE ci.id = ANY($1::int[]) AND ci.job_id = $2`,
      [decisions.map((d) => d.candidateInterviewId), job_id]
    );
    const candidateByInterview = new Map(decidedRows.rows.map((r) => [r.id, r.candidate_id]));

    for (const d of decisions) {
      const candidate_id = candidateByInterview.get(d.candidateInterviewId);
      if (candidate_id) await this._syncStageRejection(candidate_id, d.decision, d.reject_reason);
    }

    // For every candidate marked 'advanced', advance their pipeline stage.
    // This moves latest_stage → next stage (Background Check) and auto-creates
    // the candidate_bg row via the side-effect in candidatePipelineService.addStage.
    const advancedIds = decisions
      .filter((d) => d.decision === 'advanced')
      .map((d) => d.candidateInterviewId);

    if (advancedIds.length > 0) {
      const rows = decidedRows.rows.filter((r) => advancedIds.includes(r.id));
      for (const row of rows) {
        try {
          const pipeline = await candidatePipelineService.getById(row.candidate_id);
          if (pipeline?.latest_stage) {
            candidatePipelineService.addStage(row.candidate_id, pipeline.latest_stage, 'advanced')
              .catch((err) => console.error(
                `Failed to advance pipeline for candidate ${row.candidate_id}:`,
                err?.message || err
              ));
          }
        } catch (err) {
          console.error(`Failed to look up pipeline for candidate ${row.candidate_id}:`, err?.message || err);
        }
      }
    }

    return result;
  }

  async resetDecision(job_id, candidateInterviewId, { company_id = null } = {}) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    if (!candidateInterviewId) throw { status: 400, message: 'candidateInterviewId is required' };
    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };
    if (company_id && job.company_id && job.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }
    const result = await interviewModel.resetDecision(job_id, candidateInterviewId);
    if (!result) throw { status: 404, message: 'Candidate interview not found' };
    await this._syncStageRejection(result.candidate_id, result.decision);
    return result;
  }

  async getCalibration(job_id, { company_id = null } = {}) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    if (!company_id) throw { status: 400, message: 'company_id is required' };
    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };
    if (company_id && job.company_id && job.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }
    const candidates = await interviewModel.getCalibrationData(job_id, company_id);
    return {
      job: { job_id: job.id, job_title: job.job_title, job_location: job.job_location, seniority_level: job.seniority_level },
      candidates,
    };
  }

  async batchDecide(job_id, { decisions, company_id = null, decided_by = null } = {}) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    if (!company_id) throw { status: 400, message: 'company_id is required' };
    if (!Array.isArray(decisions) || decisions.length === 0) {
      throw { status: 400, message: 'decisions must be a non-empty array' };
    }
    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };
    if (company_id && job.company_id && job.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }
    const verdictMap = { advance: 'advanced', hold: 'hold', reject: 'rejected' };
    const validVerdicts = Object.keys(verdictMap);
    
    for (const dec of decisions) {
      if (!dec.interview_id) {
        throw { status: 400, message: 'Each decision must have interview_id' };
      }
      if (!dec.verdict || !validVerdicts.includes(dec.verdict)) {
        throw { status: 400, message: `verdict must be one of: ${validVerdicts.join(', ')}` };
      }
      const scorecard = await interviewModel.getScorecardByInterview(dec.interview_id);
      if (!scorecard || scorecard.is_draft) {
        throw { status: 400, message: `Interview ${dec.interview_id} has no submitted scorecard` };
      }
    }

    const mapped = decisions.map((d) => {
      const decision = verdictMap[d.verdict];
      if (!decision) throw { status: 400, message: `Unknown verdict: ${d.verdict}` };
      return {
        interview_id:  d.interview_id,
        decision,
        reject_reason: d.verdict === 'reject' ? (d.reject_reason || null) : null,
        reject_note:   d.decision_note || null,
        decided_by:    decided_by || null,
      };
    });

    const recorded = await interviewModel.batchRecordDecisions(mapped, company_id);
    for (const row of recorded) {
      await this._syncStageRejection(row.candidate_id, row.decision, row.reject_reason);
    }
    return recorded;
  }

  async getInterviewsByJobWithSubStage(job_id, { company_id = null } = {}) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    return await interviewModel.getInterviewsByJobWithSubStage(job_id);
  }

  async generatePackLink(job_id, { company_id = null, user_id = null, candidates = [], title = null, interviewer_name = null } = {}) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    if (!Array.isArray(candidates) || candidates.length === 0) {
      throw { status: 400, message: 'At least one candidate must be selected.' };
    }
    if (!interviewer_name || !String(interviewer_name).trim()) {
      throw { status: 400, message: 'interviewer_name is required.' };
    }

    // Validate prep exists with rubric + questions
    const prep = await interviewModel.getPrepByJob(job_id);
    if (!prep) throw { status: 400, message: 'Setup not complete. Please configure rubric and questions first.' };
    if (!prep.rubric_items || prep.rubric_items.length === 0) {
      throw { status: 400, message: 'Rubric must be configured before generating a link.' };
    }
    if (!prep.questions || prep.questions.length === 0) {
      throw { status: 400, message: 'Questions must be configured before generating a link.' };
    }

   // Build rubric_snapshot from prep rubric_items. competency_name is the
    // human-readable label ("Leadership") — competency_code is just an
    // internal id ("HRD-01"). The old fallback chain checked item.label
    // (a field rubric_items never actually has) before competency_code,
    // so it always fell through to showing the raw code to interviewers
    // on the pack portal, never the name.
    const rubric_snapshot = {
      custom_criteria: prep.rubric_items.map((item) => ({
        description: item.competency_name || item.name || item.label || item.competency_code || String(item),
        weight: Number(item.weight) || 1,
      })),
    };

    // Snapshot questions as they exist right now — so if the recruiter later
    // edits/regenerates prep.questions, already-issued packs stay unaffected.
    const questions_snapshot = prep.questions.map((q) => ({
      id: q.id ?? null,
      competency: q.competency ?? null,
      text: q.text,
      follow_up: q.follow_up ?? null,
    }));
    console.log('🔍 STEP 1 - questions_snapshot built:', JSON.stringify(questions_snapshot).slice(0, 200));

    const job = await jobModel.getById(job_id);

    const packData = {
      company_id: company_id || job?.company_id || null,
      job_id,
      title: title || `Interview Pack — ${job?.job_title || 'Position'}`,
      interviewer_name: String(interviewer_name).trim(),
      rubric_snapshot,
      questions_snapshot,
      candidates: candidates.map((c, i) => ({
        applicant_id: c.applicant_id,
        sort_order: c.sort_order ?? i,
      })),
    };

    const pack = await interviewPackService.create(packData, user_id);

    return {
      pack,
      portal_link: `/portal/interview/${pack.token}`,
    };
  }

  async getPacksByJob(job_id, { company_id = null } = {}) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    return await interviewPackModel.getByJob(job_id);
  }

  async getPackOutcome(interview_id, { company_id = null } = {}) {
    if (!interview_id) throw { status: 400, message: 'interview_id is required' };
    return await interviewModel.getPackOutcomeForInterview(interview_id);
  }

  async getRounds(interview_id, { company_id = null } = {}) {
    if (!interview_id) throw { status: 400, message: 'interview_id is required' };
    const existing = await interviewModel.getById(interview_id);
    if (!existing) throw { status: 404, message: 'Interview not found' };
    if (company_id && existing.company_id && existing.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }
    return await interviewModel.getRoundsWithOutcomes(interview_id);
  }

  async updateRubric(job_id, rubric_items, { company_id = null } = {}) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    if (!Array.isArray(rubric_items) || rubric_items.length === 0) {
      throw { status: 400, message: 'rubric_items[] is required' };
    }

    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };

    const prep = await interviewModel.getPrepByJob(job_id);
    if (company_id && prep?.company_id && prep.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }
    const hasScorecard = await interviewModel.hasSubmittedScorecardsByJob(job_id);
    if (hasScorecard) {
      throw { status: 400, message: 'Cannot edit — scorecards already submitted for this job' };
    }

    this._validateRubricItems(rubric_items);

    // Rubric-first flow: no prep yet → create it now with empty questions
    if (!prep) {
      return await interviewModel.upsertRubricOnly(
        job_id, company_id || job.company_id || null, rubric_items, null
      );
    }

    const updated = await interviewModel.updatePrepRubric(job_id, rubric_items);
    if (!updated) throw { status: 404, message: 'Prep not found' };
    return updated;
  }

  async updateCandidateQuestions(interview_id, { custom_questions, company_id } = {}) {
    const row = await interviewModel.getById(interview_id);
    if (!row) throw { status: 404, message: 'Interview not found' };
    if (company_id && row.company_id !== company_id) throw { status: 403, message: 'Forbidden' };
    await interviewModel.updateCandidateQuestions(interview_id, custom_questions || []);
    return { success: true };
  }

  async generateRubricAnchors(job_id, { company_id = null } = {}, context = {}) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };

    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };
    if (company_id && job.company_id && job.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }

    const hasScorecard = await interviewModel.hasSubmittedScorecardsByJob(job_id);
    if (hasScorecard) {
      throw { status: 400, message: 'Cannot edit — scorecards already submitted for this job' };
    }

    const prep = await interviewModel.getPrepByJob(job_id);
    const rubric_items = prep?.rubric_items?.length ? prep.rubric_items : DEFAULT_RUBRIC_ITEMS;

    const anchors = await aiService.generateRubricAnchors(job, rubric_items, {
      company_id: company_id || job.company_id || null,
      ...context,
    });

    // Merge generated anchors back into rubric items
    const merged = rubric_items.map((item) => {
      const match = anchors.find((a) => a.competency_code === item.competency_code);
      return match
        ? { ...item, anchor_1: match.anchor_1, anchor_7: match.anchor_7 }
        : item;
    });

    return await interviewModel.upsertRubricOnly(
      job_id, company_id || job.company_id || null, merged, context.user_id || null
    );
  }

  _validateRubricItems(rubric_items) {
    for (const item of rubric_items) {
      if (!item.competency_code || typeof item.competency_code !== 'string') {
        throw { status: 400, message: 'each rubric item needs a competency_code string' };
      }
      if (!item.competency_name || typeof item.competency_name !== 'string') {
        throw { status: 400, message: 'each rubric item needs a competency_name string' };
      }
      const weight = Number(item.weight);
      if (!Number.isFinite(weight) || weight <= 0) {
        throw { status: 400, message: `rubric item "${item.competency_code}" weight must be a positive number` };
      }
    }
  }

  // ==================== DECIDE TAB ====================

  async recordDecision(interview_id, { verdict, decision_note, decided_by, company_id = null } = {}) {
    if (!interview_id) throw { status: 400, message: 'interview_id is required' };

    const valid = ['advance', 'hold', 'reject'];
    if (!verdict || !valid.includes(verdict)) {
      throw { status: 400, message: `verdict must be one of: ${valid.join(', ')}` };
    }

    const existing = await interviewModel.getById(interview_id);
    if (!existing) throw { status: 404, message: 'Interview not found' };

    if (company_id && existing.company_id && existing.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }

    // Check if scorecard exists and is submitted
    const scorecard = await interviewModel.getScorecardByInterview(interview_id);
    if (!scorecard || scorecard.is_draft) {
      throw { status: 400, message: 'Cannot decide without a submitted scorecard from Evaluate tab' };
    }

    return await interviewModel.recordDecision(interview_id, {
      verdict,
      decision_note,
      decided_by,
    });
  }

  async getDecision(interview_id, { company_id = null } = {}) {
    if (!interview_id) throw { status: 400, message: 'interview_id is required' };

    const existing = await interviewModel.getById(interview_id);
    if (!existing) throw { status: 404, message: 'Interview not found' };

    if (company_id && existing.company_id && existing.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }

    return await interviewModel.getDecision(interview_id);
  }

  async undoDecision(interview_id, { company_id = null } = {}) {
    if (!interview_id) throw { status: 400, message: 'interview_id is required' };

    const existing = await interviewModel.getById(interview_id);
    if (!existing) throw { status: 404, message: 'Interview not found' };

    if (company_id && existing.company_id && existing.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }

    return await interviewModel.undoDecision(interview_id);
  }

  // ==================== L4 CALIBRATION ====================

  async getCalibration(job_id, { company_id = null } = {}) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    if (!company_id) throw { status: 400, message: 'company_id is required' };

    const job = await jobModel.getById(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };

    if (company_id && job.company_id && job.company_id !== company_id) {
      throw { status: 403, message: 'Cross-tenant access denied' };
    }

    const candidates = await interviewModel.getCalibrationData(job_id, company_id);

    return {
      job: {
        job_id: job.id,
        job_title: job.job_title,
        job_location: job.job_location,
        seniority_level: job.seniority_level,
      },
      candidates,
    };
  }

}

export default new InterviewService();