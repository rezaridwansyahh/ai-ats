import PolicyService from './policy.service.js';

class PolicyController {
  async upload(req, res) {
    try {
      const document = await PolicyService.upload(req.user.company_id, req.body, req.file);
      res.status(201).json({ message: 'Document uploaded', document });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message || 'Failed to upload document.' });
    }
  }

  async list(req, res) {
    try {
      const documents = await PolicyService.list(req.user.company_id);
      res.status(200).json({ message: 'Documents fetched', documents });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async get(req, res) {
    try {
      const document = await PolicyService.get(req.params.id, req.user.company_id);
      res.status(200).json({ message: 'Document fetched', document });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async update(req, res) {
    try {
      const document = await PolicyService.update(req.params.id, req.user.company_id, req.body || {});
      res.status(200).json({ message: 'Document updated', document });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async publish(req, res) {
    try {
      const document = await PolicyService.publish(req.params.id, req.user.company_id);
      res.status(200).json({ message: 'Document published', document });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async archive(req, res) {
    try {
      const document = await PolicyService.archive(req.params.id, req.user.company_id);
      res.status(200).json({ message: 'Document deactivated', document });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async remove(req, res) {
    try {
      await PolicyService.remove(req.params.id, req.user.company_id);
      res.status(200).json({ message: 'Document removed' });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }
}

export default new PolicyController();