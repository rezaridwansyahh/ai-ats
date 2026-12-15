import getDb from "../../config/postgres.js"

class JobModel {
  async getAll(company_id) {
    const result = await getDb().query(`
      SELECT
        j.*,
        (SELECT COUNT(*)::int FROM master_candidate mc WHERE mc.job_id = j.id) AS candidate_count
      FROM core_job j
      WHERE j.company_id = $1
      ORDER BY j.created_at DESC
    `, [company_id]);
    return result.rows;
  }

  async getById(id) {
    const result = await getDb().query(`
      SELECT
        j.*,
        (SELECT COUNT(*)::int FROM master_candidate mc WHERE mc.job_id = j.id) AS candidate_count
      FROM core_job j
      WHERE j.id = $1
    `, [id]);
    return result.rows[0];
  }

  async getByStatus(status, company_id) {
    const result = await getDb().query(`
      SELECT
        j.*,
        (SELECT COUNT(*)::int FROM master_candidate mc WHERE mc.job_id = j.id) AS candidate_count
      FROM core_job j
      WHERE j.status = $1 AND j.company_id = $2
      ORDER BY j.created_at DESC
    `, [status, company_id]);
    return result.rows;
  }

  async getWithCandidates(id) {
    const result = await getDb().query(`
      SELECT
        cj.*,
        json_agg(
          json_build_object(
            'id', mc.id,
            'name', mc.name,
            'last_position', mc.last_position,
            'address', mc.address,
            'education', mc.education,
            'information', mc.information,
            'date', mc.date,
            'attachment', mc.attachment
          )
        ) FILTER (WHERE mc.id IS NOT NULL) AS candidates
      FROM core_job cj
      LEFT JOIN master_candidate mc ON cj.id = mc.job_id
      WHERE cj.id = $1
      GROUP BY cj.id
    `, [id]);
    return result.rows[0];
  }

  async create(fields) {
    const keys = Object.keys(fields);
    const values = Object.values(fields);
    const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ');
    const columns = keys.map(k => `"${k}"`).join(', ');

    const result = await getDb().query(`
      INSERT INTO core_job (${columns})
      VALUES (${placeholders})
      RETURNING *
    `, values);
    return result.rows[0];
  }

  async update(id, fields) {
    const keys = Object.keys(fields);
    const values = Object.values(fields);

    if (keys.length === 0) throw new Error('No fields provided for update');

    const setClause = keys.map((key, i) => `"${key}" = $${i + 1}`).join(', ');

    const result = await getDb().query(`
      UPDATE core_job
      SET ${setClause}, updated_at = NOW()
      WHERE id = $${keys.length + 1}
      RETURNING *
    `, [...values, id]);
    return result.rows[0];
  }

  async updateStatus(id, status) {
    const result = await getDb().query(`
      UPDATE core_job
      SET status = $1, updated_at = NOW()
      WHERE id = $2
      RETURNING *
    `, [status, id]);
    return result.rows[0];
  }

  // Only a live job can be closed; returns undefined if it no longer is, so
  // two simultaneous requests can't both succeed.
  async close(id) {
    const result = await getDb().query(`
      UPDATE core_job
      SET status = 'Expired', updated_at = NOW()
      WHERE id = $1 AND status IN ('Active', 'Running')
      RETURNING *
    `, [id]);
    return result.rows[0];
  }

  async delete(id) {
    const result = await getDb().query(`
      DELETE FROM core_job WHERE id = $1 RETURNING *
    `, [id]);
    return result.rows[0];
  }

  async markMatchRescoreRunning(id, total) {
    const result = await getDb().query(`
      UPDATE core_job
      SET match_rescore_status = 'running',
          match_rescore_total = $2,
          match_rescore_processed = 0,
          match_rescore_error = NULL,
          match_rescore_started_at = NOW(),
          match_rescore_finished_at = NULL,
          updated_at = NOW()
      WHERE id = $1
      RETURNING *
    `, [id, total]);
    return result.rows[0];
  }

  async markMatchRescoreDone(id, { processed, total, errorCount }) {
    const result = await getDb().query(`
      UPDATE core_job
      SET match_rescore_status = 'done',
          match_rescore_processed = $2,
          match_rescore_total = $3,
          match_rescore_error = $4,
          match_rescore_finished_at = NOW(),
          updated_at = NOW()
      WHERE id = $1
      RETURNING *
    `, [id, processed, total, errorCount > 0 ? `${errorCount} candidate(s) failed to score` : null]);
    return result.rows[0];
  }

  async markMatchRescoreFailed(id, message) {
    const result = await getDb().query(`
      UPDATE core_job
      SET match_rescore_status = 'failed',
          match_rescore_error = $2,
          match_rescore_finished_at = NOW(),
          updated_at = NOW()
      WHERE id = $1
      RETURNING *
    `, [id, message || 'Unknown error']);
    return result.rows[0];
  }
}

export default new JobModel();
