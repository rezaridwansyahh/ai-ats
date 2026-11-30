import getDb from "../../../config/postgres.js"
import assessmentModel from "../assessment.model.js";

// candidate_external_assessment holds only the external-specific detail
// (assessment_url, sent_at/sent_by) behind a candidate_assessment_id FK —
// candidate_id/job_id/company_id/status/decision all live on the parent
// candidate_assessment row now. Every method here keeps returning the same
// combined shape callers already expect (status/decision/candidate_id
// alongside assessment_url) by joining back through the parent, so
// external.service.js needs no changes.
const COMBINED_SELECT = `
  SELECT
    cea.id,
    cea.candidate_assessment_id,
    cea.assessment_url,
    cea.sent_at,
    cea.sent_by,
    cea.created_at,
    cea.updated_at,
    ca.candidate_id,
    ca.job_id,
    ca.company_id,
    ca.status,
    ca.decision,
    ca.decided_at,
    ca.decided_by
  FROM candidate_external_assessment cea
  JOIN candidate_assessment ca ON ca.id = cea.candidate_assessment_id
`;

class ExternalAssessment {
  static async getById(id) {
    const result = await getDb().query(`
      ${COMBINED_SELECT}
      WHERE cea.id = $1
    `, [id]);
    return result.rows[0];
  }

  static async getByCandidateJob(candidate_id, job_id) {
    const result = await getDb().query(`
      ${COMBINED_SELECT}
      WHERE ca.candidate_id = $1 AND ca.job_id = $2
    `, [candidate_id, job_id]);
    return result.rows[0];
  }

  static async getCandidateContext(candidate_id, job_id) {
    const result = await getDb().query(`
      SELECT
        mc.name       AS candidate_name,
        ma.email      AS candidate_email,
        cj.job_title,
        cj.company_id
      FROM master_candidate mc
      LEFT JOIN master_applicant ma ON ma.id = mc.applicant_id
      LEFT JOIN core_job cj ON cj.id = $2
      WHERE mc.id = $1
    `, [candidate_id, job_id]);
    return result.rows[0] || null;
  }

  static async upsert({ candidate_id, job_id, company_id, assessment_url }) {
    const parent = await assessmentModel.findOrCreateCandidateAssessment({ candidate_id, job_id, company_id, assessment_id: null });

    const detail = await getDb().query(`
      INSERT INTO candidate_external_assessment (candidate_assessment_id, assessment_url)
      VALUES ($1, $2)
      ON CONFLICT (candidate_assessment_id) DO UPDATE
        SET assessment_url = EXCLUDED.assessment_url, updated_at = NOW()
      RETURNING id
    `, [parent.id, assessment_url]);

    return await this.getById(detail.rows[0].id);
  }

  static async markSent(id, sent_by) {
    const detail = await getDb().query(`SELECT candidate_assessment_id FROM candidate_external_assessment WHERE id = $1`, [id]);
    if (!detail.rows[0]) return null;

    await getDb().query(`
      UPDATE candidate_external_assessment
      SET sent_at = NOW(), sent_by = $2, updated_at = NOW()
      WHERE id = $1
    `, [id, sent_by]);
    await assessmentModel.setCandidateAssessmentStatus(detail.rows[0].candidate_assessment_id, 'sent');

    return await this.getById(id);
  }

  static async recordDecision(id, { decision, decided_by }) {
    const detail = await getDb().query(`SELECT candidate_assessment_id FROM candidate_external_assessment WHERE id = $1`, [id]);
    if (!detail.rows[0]) return null;

    await assessmentModel.recordCandidateAssessmentDecision(detail.rows[0].candidate_assessment_id, { decision, decided_by });

    return await this.getById(id);
  }
}

export default ExternalAssessment;
