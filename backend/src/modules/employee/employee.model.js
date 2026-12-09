import getDb from '../../config/postgres.js';

export const WRITABLE = [
  'nik', 'nama', 'jk', 'tgl_lahir', 'pendidikan', 'divisi', 'jabatan', 'level', 'atasan',
  'lokasi', 'status', 'tgl_masuk', 'akhir_kontrak', 'aktif', 'tgl_keluar', 'alasan', 'email',
];

const pick = (fields) => Object.fromEntries(Object.entries(fields).filter(([k]) => WRITABLE.includes(k)));

class EmployeeModel {
  async getAll(companyId) {
    const result = await getDb().query(
      `SELECT * FROM master_employee WHERE company_id = $1 ORDER BY id ASC`,
      [companyId]
    );
    return result.rows;
  }

  async getById(id, companyId) {
    const result = await getDb().query(
      `SELECT * FROM master_employee WHERE id = $1 AND company_id = $2`,
      [id, companyId]
    );
    return result.rows[0];
  }

  async create(companyId, fields) {
    const data = { ...pick(fields), company_id: companyId };
    const keys = Object.keys(data);

    const result = await getDb().query(`
      INSERT INTO master_employee (${keys.join(', ')})
      VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')})
      RETURNING *
    `, Object.values(data));
    return result.rows[0];
  }

  async update(id, companyId, fields) {
    const data = pick(fields);
    const keys = Object.keys(data);
    const setClause = keys.map((k, i) => `${k} = $${i + 1}`).join(', ');

    const result = await getDb().query(`
      UPDATE master_employee
      SET ${setClause}, updated_at = NOW()
      WHERE id = $${keys.length + 1} AND company_id = $${keys.length + 2}
      RETURNING *
    `, [...Object.values(data), id, companyId]);
    return result.rows[0];
  }

  async delete(id, companyId) {
    const result = await getDb().query(
      `DELETE FROM master_employee WHERE id = $1 AND company_id = $2 RETURNING *`,
      [id, companyId]
    );
    return result.rows[0];
  }

  async nextNik(yy, companyId, db = getDb()) {
    const result = await db.query(`
      SELECT COALESCE(MAX(SUBSTRING(nik FROM 5)::int), 0) + 1 AS n
      FROM master_employee
      WHERE company_id = $1 AND nik ~ $2
    `, [companyId, `^CS${yy}[0-9]+$`]);
    return `CS${yy}${String(result.rows[0].n).padStart(3, '0')}`;
  }

  async getSummary(employee_id) {
    const result = await getDb().query(`
      SELECT s.employee_id, s.summary, s.generated_at,
             (e.updated_at > s.generated_at) AS stale
      FROM employee_ai_summary s
      JOIN master_employee e ON e.id = s.employee_id
      WHERE s.employee_id = $1
    `, [employee_id]);
    return result.rows[0];
  }

  async saveSummary(employee_id, summary) {
    await getDb().query(`
      INSERT INTO employee_ai_summary (employee_id, summary, generated_at)
      VALUES ($1, $2, NOW())
      ON CONFLICT (employee_id) DO UPDATE
      SET summary = EXCLUDED.summary, generated_at = NOW()
    `, [employee_id, summary]);
    return this.getSummary(employee_id);
  }

}

export default new EmployeeModel();