import getDb from '../../config/postgres.js';

class LeaveModel {
  async getAll(companyId, { status = null, nik = null } = {}) {
    const result = await getDb().query(`
      SELECT r.id, e.nik, r.jenis, r.alasan, r.status, r.catatan_atasan, r.decided_at, r.token_expires_at,
             to_char(r.tgl_mulai, 'YYYY-MM-DD')   AS tgl_mulai,
             to_char(r.tgl_selesai, 'YYYY-MM-DD') AS tgl_selesai,
             e.nama, e.divisi,
             (SELECT COUNT(DISTINCT o.employee_id)::int
                FROM leave_request o
                JOIN master_employee oe ON oe.id = o.employee_id
               WHERE o.id <> r.id AND o.employee_id <> r.employee_id AND o.status <> 'Ditolak'
                 AND oe.company_id = e.company_id AND oe.divisi = e.divisi
                 AND o.tgl_mulai <= r.tgl_selesai AND o.tgl_selesai >= r.tgl_mulai) AS bersamaan
      FROM leave_request r
      JOIN master_employee e ON e.id = r.employee_id
      WHERE e.company_id = $1
        AND ($2::text IS NULL OR r.status = $2)
        AND ($3::text IS NULL OR e.nik = $3)
      ORDER BY (r.status = 'Menunggu atasan') DESC, r.tgl_mulai ASC, r.id ASC
    `, [companyId, status, nik]);
    return result.rows;
  }

  async getById(id, companyId) {
    const result = await getDb().query(`
      SELECT r.id, e.nik, r.status, r.token, r.token_expires_at,
             (r.token_expires_at IS NOT NULL AND r.token_expires_at < NOW()) AS expired
      FROM leave_request r
      JOIN master_employee e ON e.id = r.employee_id
      WHERE r.id = $1 AND e.company_id = $2
    `, [id, companyId]);
    return result.rows[0];
  }

  async getEmployee(companyId, nik) {
    const result = await getDb().query(`
      SELECT id, nik, nama, aktif, atasan
      FROM master_employee
      WHERE company_id = $1 AND nik = $2
    `, [companyId, nik]);
    return result.rows[0];
  }

  async countOverlap(employeeId, from, to) {
    const result = await getDb().query(`
      SELECT COUNT(*)::int AS n
      FROM leave_request
      WHERE employee_id = $1 AND status <> 'Ditolak' AND tgl_mulai <= $3 AND tgl_selesai >= $2
    `, [employeeId, from, to]);
    return result.rows[0].n;
  }

  async create(employeeId, { jenis, tgl_mulai, tgl_selesai, alasan }) {
    const result = await getDb().query(`
      INSERT INTO leave_request (employee_id, jenis, tgl_mulai, tgl_selesai, alasan, token_expires_at)
      VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '72 hours')
      RETURNING id, token, token_expires_at
    `, [employeeId, jenis, tgl_mulai, tgl_selesai, alasan]);
    return result.rows[0];
  }

  async regenerateToken(id, companyId) {
    const result = await getDb().query(`
      UPDATE leave_request r
      SET token = gen_random_uuid(), token_expires_at = NOW() + INTERVAL '72 hours'
      FROM master_employee e
      WHERE r.id = $1 AND r.status = 'Menunggu atasan'
        AND e.id = r.employee_id AND e.company_id = $2
      RETURNING r.token, r.token_expires_at
    `, [id, companyId]);
    return result.rows[0];
  }

  async getEmployees(companyId, nik = null) {
    const result = await getDb().query(`
      SELECT nik, nama, divisi, to_char(tgl_masuk, 'YYYY-MM-DD') AS tgl_masuk
      FROM master_employee
      WHERE company_id = $1 AND nik IS NOT NULL
        AND (($2::text IS NULL AND aktif = 'Aktif') OR nik = $2)
      ORDER BY nama ASC
    `, [companyId, nik]);
    return result.rows;
  }

  async getBalances(companyId, tahun, nik = null) {
    const result = await getDb().query(`
      SELECT e.nik, b.terpakai_awal, b.penyesuaian, b.catatan
      FROM leave_balance b
      JOIN master_employee e ON e.id = b.employee_id
      WHERE e.company_id = $1 AND b.tahun = $2 AND ($3::text IS NULL OR e.nik = $3)
    `, [companyId, tahun, nik]);
    return result.rows;
  }

  async getUsedCuti(companyId, from, to, nik = null) {
    const result = await getDb().query(`
      SELECT e.nik, COUNT(*)::int AS n
      FROM attendance_day d
      JOIN master_employee e ON e.id = d.employee_id
      WHERE e.company_id = $1 AND e.nik IS NOT NULL
        AND d.status = 'Cuti' AND d.tgl BETWEEN $2 AND $3
        AND ($4::text IS NULL OR e.nik = $4)
      GROUP BY e.nik
    `, [companyId, from, to, nik]);
    return result.rows;
  }

  async getApprovedCuti(companyId, from, to, nik = null) {
    const result = await getDb().query(`
      SELECT e.nik,
             to_char(r.tgl_mulai, 'YYYY-MM-DD')   AS tgl_mulai,
             to_char(r.tgl_selesai, 'YYYY-MM-DD') AS tgl_selesai
      FROM leave_request r
      JOIN master_employee e ON e.id = r.employee_id
      WHERE e.company_id = $1 AND e.nik IS NOT NULL
        AND r.status = 'Disetujui' AND r.jenis = 'Cuti tahunan'
        AND r.tgl_selesai >= $2 AND r.tgl_mulai <= $3
        AND ($4::text IS NULL OR e.nik = $4)
    `, [companyId, from, to, nik]);
    return result.rows;
  }

  async upsertBalance(employeeId, tahun, { terpakai_awal, penyesuaian, catatan }) {
    const result = await getDb().query(`
      INSERT INTO leave_balance (employee_id, tahun, terpakai_awal, penyesuaian, catatan)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (employee_id, tahun) DO UPDATE
      SET terpakai_awal = EXCLUDED.terpakai_awal, penyesuaian = EXCLUDED.penyesuaian,
          catatan = EXCLUDED.catatan, updated_at = NOW()
      RETURNING tahun, terpakai_awal, penyesuaian, catatan
    `, [employeeId, tahun, terpakai_awal, penyesuaian, catatan]);
    return result.rows[0];
  }
}

export default new LeaveModel();