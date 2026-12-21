import leaveService from './leave.service.js';

const cid = (req) => {
  const id = req.user?.company_id;
  if (!id) throw { status: 403, message: 'This action requires a company account' };
  return id;
};

class LeaveController {
  async getAll(req, res) {
    try {
      const result = await leaveService.getAll(req.query, cid(req));
      res.status(200).json({ message: 'List leave requests', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async create(req, res) {
    try {
      const result = await leaveService.create(req.body, cid(req));
      res.status(201).json({ message: 'Leave request created', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async getLink(req, res) {
    try {
      const result = await leaveService.getLink(req.params.id, cid(req));
      res.status(200).json({ message: 'Approval link', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async resend(req, res) {
    try {
      const result = await leaveService.resend(req.params.id, cid(req));
      res.status(200).json({ message: 'Approval link regenerated', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async getSaldo(req, res) {
    try {
      const result = await leaveService.getSaldo(req.query, cid(req));
      res.status(200).json({ message: 'Leave balances', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async getSaldoByNik(req, res) {
    try {
      const result = await leaveService.getSaldoByNik(req.params.nik, req.query, cid(req));
      res.status(200).json({ message: 'Leave balance', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async setBalance(req, res) {
    try {
      const result = await leaveService.setBalance(req.params.nik, req.body, cid(req));
      res.status(200).json({ message: 'Leave balance saved', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }
}

export default new LeaveController();