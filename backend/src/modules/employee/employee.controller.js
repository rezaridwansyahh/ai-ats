import employeeService from './employee.service.js';

const cid = (req) => {
  const id = req.user?.company_id;
  if (!id) throw { status: 403, message: 'This action requires a company account' };
  return id;
};
const uid = (req) => req.user?.user_id ?? null;

class EmployeeController {
  async getAll(req, res) {
    try {
      const employees = await employeeService.getAll(cid(req));
      res.status(200).json({ message: 'List all Employees', employees });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async getById(req, res) {
    try {
      const employee = await employeeService.getById(req.params.id, cid(req));
      res.status(200).json({ message: 'Employee details', employee });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async create(req, res) {
    try {
      const employee = await employeeService.create(cid(req), req.body);
      res.status(201).json({ message: 'Employee created successfully', employee });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async update(req, res) {
    try {
      const employee = await employeeService.update(req.params.id, cid(req), req.body);
      res.status(200).json({ message: 'Employee updated successfully', employee });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async delete(req, res) {
    try {
      const employee = await employeeService.delete(req.params.id, cid(req));
      res.status(200).json({ message: 'Employee deleted successfully', employee });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async getSummary(req, res) {
    try {
      const ai_summary = await employeeService.getSummary(req.params.id, cid(req));
      res.status(200).json({ message: 'Employee AI summary', ai_summary });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async generateSummary(req, res) {
    try {
      const ai_summary = await employeeService.summarize(req.params.id, cid(req), uid(req));
      res.status(200).json({ message: 'Employee AI summary generated', ai_summary });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async scan(req, res) {
    try {
      const fields = await employeeService.scanDocument(req.file, cid(req), uid(req));
      res.status(200).json({ message: 'Document scanned', fields });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async exportXlsx(req, res) {
    try {
      const { buffer, filename } = await employeeService.exportXlsx(cid(req));
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(buffer);
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }
}

export default new EmployeeController();