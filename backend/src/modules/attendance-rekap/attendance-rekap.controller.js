import rekapService from './attendance-rekap.service.js';

const cid = (req) => {
  const id = req.user?.company_id;
  if (!id) throw { status: 403, message: 'This action requires a company account' };
  return id;
};

class AttendanceRekapController {
  async getAll(req, res) {
    try {
      const result = await rekapService.getAll(req.query, cid(req));
      res.status(200).json({ message: 'Attendance rekap', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async getByNik(req, res) {
    try {
      const result = await rekapService.getByNik(req.params.nik, req.query, cid(req));
      res.status(200).json({ message: 'Attendance detail', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async exportXlsx(req, res) {
    try {
      const { buffer, filename } = await rekapService.exportXlsx(req.query, cid(req));
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(buffer);
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }
}

export default new AttendanceRekapController();