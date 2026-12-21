import getDb from '../../config/postgres.js';

class PortalLeaveModel {
  async transaction(fn) {
    const client = await getDb().connect();
    try {
      await client.query('BEGIN');
      const out = await fn(client);
      await client.query('COMMIT');
      return out;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async getByToken(token) {
    const result = await getDb().query(`
      SELECT r.id, e.id AS employee_id, e.company_id, e.nik, r.jenis, r.alasan, r.status,
             to_char(r.tgl_mulai, 'YYYY-MM-DD')   AS tgl_mulai,
             to_char(r.tgl_selesai, 'YYYY-MM-DD') AS tgl_selesai,
             r.token_expires_at,
             (r.token_expires_at IS NOT NULL AND r.token_expires_at < NOW()) AS expired,
             e.nama AS karyawan_nama, e.jabatan, e.divisi,
             a.id AS atasan_id, a.nama AS atasan_nama
      FROM leave_request r
      JOIN master_employee e ON e.id = r.employee_id
      LEFT JOIN master_employee a ON a.nik = e.atasan AND a.company_id = e.company_id
      WHERE r.token = $1::uuid
    `, [token]);
    return result.rows[0];
  }

  async decide(db, id, { status, catatan, decided_by }) {
    const result = await db.query(`
      UPDATE leave_request
      SET status = $2, catatan_atasan = $3, decided_by = $4, decided_at = NOW()
      WHERE id = $1
        AND status = 'Menunggu atasan'
        AND (token_expires_at IS NULL OR token_expires_at > NOW())
      RETURNING decided_at
    `, [id, status, catatan, decided_by]);
    return result.rows[0];
  }

  async insertDays(db, employeeId, dates, status) {
    const result = await db.query(`
      INSERT INTO attendance_day (employee_id, tgl, status, source)
      SELECT $1::integer, d, $3::varchar, 'pengajuan'::varchar
      FROM unnest($2::date[]) AS d
      ON CONFLICT (employee_id, tgl) DO NOTHING
    `, [employeeId, dates, status]);
    return result.rowCount;
  }
}

export default new PortalLeaveModel();