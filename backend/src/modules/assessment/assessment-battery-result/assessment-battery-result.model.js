import getDb from "../../../config/postgres.js"
import assessmentModel from "../assessment.model.js";

// core_applicant_assessment no longer carries candidate_id directly — that
// now lives on its candidate_assessment parent row (same decision-parent
// role candidate_screening plays for Screening & Matching). assessment_id
// STAYS on this table though: a candidate can legitimately have more than
// one result row under the same candidate_assessment parent (e.g. a
// separate Insights result alongside their main battery), so "which
// battery this particular result is for" can't be collapsed onto the
// parent — the parent's own assessment_id means something different (the
// one battery the job is configured to use for advancing the stage).
//
// Every read here still accepts the same (candidate_id, assessment_id)
// shape callers already use — candidate_id is already 1:1 with job_id in
// this schema (one master_candidate row per job application), so nothing
// about the lookup semantics changes, only which table candidate_id lives on.
const RESULT_SELECT = `
  SELECT caa.id,
         caa.candidate_assessment_id,
         ca.candidate_id,
         ca.job_id,
         caa.assessment_id,
         caa.status,
         caa.results,
         caa.summary,
         caa.narrative_report,
         caa.strengths,
         caa.development_areas,
         caa.recommended_roles,
         caa.ai_section_narratives,
         caa.ai_evidence_bundle,
         caa.ai_report_status,
         caa.ai_report_generated_at,
         caa.ai_report_error,
         caa.started_at,
         caa.completed_at,
         caa.assessment_date,
         caa.created_at,
         caa.updated_at,
         mc.name        AS candidate_name,
         map.email       AS candidate_email,
         mc.education   AS candidate_education,
         ma.assessment_code,
         map.name AS assessment_name,
         cj.job_title   AS job_title
  FROM core_applicant_assessment caa
  JOIN candidate_assessment ca ON ca.id = caa.candidate_assessment_id
  JOIN master_candidate mc ON mc.id = ca.candidate_id
  LEFT JOIN master_applicant map ON map.id = mc.applicant_id
  LEFT JOIN master_assessment ma ON ma.id = caa.assessment_id
  LEFT JOIN core_job cj ON cj.id = ca.job_id
`;

class AssessmentBatteryResult {
  static async getAll() {
    const result = await getDb().query(`
      ${RESULT_SELECT}
      ORDER BY caa.created_at DESC
    `);
    return result.rows;
  }

  static async getById(id) {
    const result = await getDb().query(`
      ${RESULT_SELECT}
      WHERE caa.id = $1
    `, [id]);
    return result.rows[0];
  }

  static async getByParticipantId(candidate_id) {
    const result = await getDb().query(`
      ${RESULT_SELECT}
      WHERE ca.candidate_id = $1
      ORDER BY caa.assessment_date DESC, caa.created_at DESC
    `, [candidate_id]);
    return result.rows;
  }

  static async getByParticipantAndAssessment(candidate_id, assessment_id) {
    const result = await getDb().query(`
      ${RESULT_SELECT}
      WHERE ca.candidate_id = $1
        AND caa.assessment_id  = $2
      ORDER BY caa.assessment_date DESC
      LIMIT 1
    `, [candidate_id, assessment_id]);
    return result.rows[0];
  }

  static async getLatestByParticipantAssessment(candidate_id, assessment_id) {
    const result = await getDb().query(`
      ${RESULT_SELECT}
      WHERE ca.candidate_id = $1
        AND caa.assessment_id  = $2
      ORDER BY caa.created_at DESC
      LIMIT 1
    `, [candidate_id, assessment_id]);
    return result.rows[0];
  }

  static async getActiveByParticipantAssessment(candidate_id, assessment_id) {
    const result = await getDb().query(`
      ${RESULT_SELECT}
      WHERE ca.candidate_id = $1
        AND caa.assessment_id  = $2
      LIMIT 1
    `, [candidate_id, assessment_id]);
    return result.rows[0];
  }

  // Locks only the result row (FOR UPDATE OF caa) — not the shared
  // candidate_assessment parent row, which other flows (e.g. the external
  // path) may need to touch concurrently for an unrelated reason.
  static async getForUpdate(client, candidate_id, assessment_id) {
    const res = await client.query(`
      SELECT caa.*
      FROM core_applicant_assessment caa
      JOIN candidate_assessment ca ON ca.id = caa.candidate_assessment_id
      WHERE ca.candidate_id = $1 AND caa.assessment_id = $2
      FOR UPDATE OF caa
    `, [candidate_id, assessment_id]);
    return res.rows[0];
  }

  // Resolves (or creates) the candidate_assessment parent row before
  // inserting the result — job_id/company_id come from master_candidate/
  // core_job via candidate_id, which every caller already has. Runs on its
  // own connection (not the transaction `client`), same as every other
  // stage's side-effect row creation in this codebase: idempotent
  // (ON CONFLICT), so if the surrounding transaction rolls back afterward
  // the worst case is a harmless, reusable 'pending' row left behind.
  //
  // Note: if a candidate ends up with more than one result under the same
  // parent (e.g. Insights alongside their main battery), the parent's own
  // assessment_id reflects whichever one was created FIRST — ON CONFLICT
  // here only touches updated_at, it doesn't overwrite assessment_id on a
  // second call. That's an accepted, narrow edge case, not a bug: the
  // parent's assessment_id is informational (which battery this job is
  // configured to use), not the source of truth for any individual result
  // — each result's own assessment_id (kept on core_applicant_assessment)
  // is what actually distinguishes them.
  static async create(client, { candidate_id, assessment_id, status, results, summary, started_at, completed_at }) {
    const ctx = await client.query(
      `SELECT mc.job_id, cj.company_id FROM master_candidate mc JOIN core_job cj ON cj.id = mc.job_id WHERE mc.id = $1`,
      [candidate_id]
    );
    if (!ctx.rows[0]) throw { status: 404, message: `master_candidate ${candidate_id} not found` };
    const { job_id, company_id } = ctx.rows[0];

    const parent = await assessmentModel.findOrCreateCandidateAssessment({ candidate_id, job_id, company_id, assessment_id });

    const res = await client.query(`
      INSERT INTO core_applicant_assessment
        (candidate_assessment_id, assessment_id, status, results, summary, started_at, completed_at)
      VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7)
      RETURNING *
    `, [
      parent.id,
      assessment_id,
      status,
      JSON.stringify(results),
      summary ? JSON.stringify(summary) : null,
      started_at || null,
      completed_at || null,
    ]);
    return res.rows[0];
  }

  static async update(client, id, fields) {
    const JSONB_FIELDS = new Set(['results', 'summary']);
    const keys = Object.keys(fields);
    if (keys.length === 0) return null;

    const setClause = keys
      .map((k, i) => JSONB_FIELDS.has(k) ? `${k} = $${i + 1}::jsonb` : `${k} = $${i + 1}`)
      .join(', ');
    const values = keys.map((k) => {
      const v = fields[k];
      if (JSONB_FIELDS.has(k)) return v == null ? null : JSON.stringify(v);
      return v ?? null;
    });

    const res = await client.query(`
      UPDATE core_applicant_assessment
      SET ${setClause}, updated_at = NOW()
      WHERE id = $${keys.length + 1}
      RETURNING *
    `, [...values, id]);
    return res.rows[0];
  }

  static async updateReport(id, { summary, narrative_report, strengths, development_areas, recommended_roles }) {
    const result = await getDb().query(`
      UPDATE core_applicant_assessment
      SET summary            = COALESCE($1::jsonb, summary),
          narrative_report   = COALESCE($2, narrative_report),
          strengths          = COALESCE($3, strengths),
          development_areas  = COALESCE($4, development_areas),
          recommended_roles  = COALESCE($5, recommended_roles),
          updated_at         = NOW()
      WHERE id = $6
      RETURNING *
    `, [
      summary ? JSON.stringify(summary) : null,
      narrative_report ?? null,
      strengths ?? null,
      development_areas ?? null,
      recommended_roles ?? null,
      id,
    ]);
    return result.rows[0];
  }

  // Used by the AI pre-generation service. Any field not provided keeps its existing
  // value (COALESCE pattern), so we can call this with a partial payload (e.g. just
  // ai_report_status='generating') to flip the state mid-flight.
  //
  // For ai_report_error, pass empty string '' to CLEAR a previous error (the
  // COALESCE preserves the prior value when passed null).
  static async updateAiReport(id, fields = {}) {
    const {
      ai_section_narratives,
      ai_evidence_bundle,
      ai_report_status,
      ai_report_generated_at,
      ai_report_error,
      narrative_report,
      strengths,
      development_areas,
      recommended_roles,
    } = fields;

    const result = await getDb().query(`
      UPDATE core_applicant_assessment
      SET ai_section_narratives  = COALESCE($1::jsonb, ai_section_narratives),
          ai_evidence_bundle     = COALESCE($2::jsonb, ai_evidence_bundle),
          ai_report_status       = COALESCE($3,        ai_report_status),
          ai_report_generated_at = COALESCE($4,        ai_report_generated_at),
          ai_report_error        = COALESCE($5,        ai_report_error),
          narrative_report       = COALESCE($6,        narrative_report),
          strengths              = COALESCE($7,        strengths),
          development_areas      = COALESCE($8,        development_areas),
          recommended_roles      = COALESCE($9,        recommended_roles),
          updated_at             = NOW()
      WHERE id = $10
      RETURNING *
    `, [
      ai_section_narratives ? JSON.stringify(ai_section_narratives) : null,
      ai_evidence_bundle    ? JSON.stringify(ai_evidence_bundle)    : null,
      ai_report_status       ?? null,
      ai_report_generated_at ?? null,
      ai_report_error        ?? null,
      narrative_report       ?? null,
      strengths              ?? null,
      development_areas      ?? null,
      recommended_roles      ?? null,
      id,
    ]);
    return result.rows[0];
  }

  static async delete(id) {
    const result = await getDb().query(`
      DELETE FROM core_applicant_assessment
      WHERE id = $1
      RETURNING *
    `, [id]);
    return result.rows[0];
  }
}

export default AssessmentBatteryResult;
