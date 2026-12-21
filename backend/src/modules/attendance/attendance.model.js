import getDb from '../../config/postgres.js';

class AttendanceModel {
  async getActiveEmployees(companyId) {
    const result = await getDb().query(`
      SELECT nik, nama, divisi, lokasi, to_char(tgl_masuk, 'YYYY-MM-DD') AS masuk
      FROM master_employee
      WHERE aktif = 'Aktif' AND company_id = $1
      ORDER BY id ASC
    `, [companyId]);
    return result.rows;
  }

  async getDays(companyId, from, to) {
    const result = await getDb().query(`
      SELECT e.nik,
             to_char(d.tgl, 'YYYY-MM-DD')      AS tgl,
             d.status,
             to_char(d.jam_masuk, 'HH24:MI')   AS jam_masuk,
             to_char(d.jam_pulang, 'HH24:MI')  AS jam_pulang
      FROM attendance_day d
      JOIN master_employee e ON e.id = d.employee_id
      WHERE e.company_id = $1 AND e.nik IS NOT NULL AND d.tgl BETWEEN $2 AND $3
    `, [companyId, from, to]);
    return result.rows;
  }

  async getLatestMonth(companyId) {
    const result = await getDb().query(`
      SELECT to_char(date_trunc('month', MAX(d.tgl)), 'YYYY-MM-DD') AS month_start,
             to_char(date_trunc('month', MAX(d.tgl)) + INTERVAL '1 month - 1 day', 'YYYY-MM-DD') AS month_end
      FROM attendance_day d
      JOIN master_employee e ON e.id = d.employee_id
      WHERE e.company_id = $1
    `, [companyId]);
    return result.rows[0].month_start ? result.rows[0] : null;
  }
}

export default new AttendanceModel();