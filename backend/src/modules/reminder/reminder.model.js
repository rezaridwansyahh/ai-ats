import getDb from '../../config/postgres.js';
import { EMP_COLS } from '../employee/employee.model.js';

class ReminderModel {
  async getActiveEmployees(companyId) {
    const result = await getDb().query(`
      SELECT ${EMP_COLS('e')}, b.nama AS atasan_nama, b.jabatan AS atasan_jabatan
      FROM master_employee e
      LEFT JOIN master_employee b ON b.nik = e.atasan AND b.company_id = e.company_id
      WHERE e.aktif = 'Aktif' AND e.company_id = $1
      ORDER BY e.id ASC
    `, [companyId]);
    return result.rows;
  }

  async getReviews(companyId) {
    const result = await getDb().query(`
      SELECT r.employee_id, r.jenis, to_char(r.due_date, 'YYYY-MM-DD') AS due_date
      FROM reminder_review r
      JOIN master_employee e ON e.id = r.employee_id
      WHERE e.company_id = $1
    `, [companyId]);
    return result.rows;
  }

  async markReviewed(employee_id, jenis, due_date) {
    const result = await getDb().query(`
      INSERT INTO reminder_review (employee_id, jenis, due_date)
      VALUES ($1, $2, $3)
      ON CONFLICT (employee_id, jenis, due_date) DO UPDATE SET reviewed_at = NOW()
      RETURNING id, employee_id, jenis, to_char(due_date, 'YYYY-MM-DD') AS due_date, reviewed_at
    `, [employee_id, jenis, due_date]);
    return result.rows[0];
  }
}

export default new ReminderModel();