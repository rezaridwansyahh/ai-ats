import getDb from '../../config/postgres.js';

class ReminderModel {
  async getActiveEmployees() {
    const result = await getDb().query(`
      SELECT e.*, b.nama AS atasan_nama, b.jabatan AS atasan_jabatan
      FROM master_employee e
      LEFT JOIN master_employee b ON b.nik = e.atasan
      WHERE e.aktif = 'Aktif'
      ORDER BY e.id ASC
    `);
    return result.rows;
  }

  async getReviews() {
    const result = await getDb().query(`
      SELECT employee_id, jenis, to_char(due_date, 'YYYY-MM-DD') AS due_date
      FROM reminder_review
    `);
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