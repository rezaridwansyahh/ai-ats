import importService from './attendance-import.service.js';

const cid = (req) => {
  const id = req.user?.company_id;
  if (!id) throw { status: 403, message: 'This action requires a company account' };
  return id;
};

class AttendanceImportController {
  async preview(req, res) {
    try {
      const result = await importService.preview(req.file, cid(req));
      res.status(200).json({ message: 'Import preview', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async validate(req, res) {
    try {
      const result = await importService.validate(req.file, req.body, cid(req));
      res.status(200).json({ message: 'Import validated', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async commit(req, res) {
    try {
      const result = await importService.commit(req.file, req.body, cid(req));
      res.status(201).json({ message: 'Import completed', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async undo(req, res) {
    try {
      const result = await importService.undo(req.params.id, cid(req));
      res.status(200).json({ message: 'Import undone', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async template(req, res) {
    try {
      const { buffer, filename } = await importService.template();
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(buffer);
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }
}

export default new AttendanceImportController();