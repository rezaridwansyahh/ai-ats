import reminderService from './reminder.service.js';

// Superadmin's JWT has company_id: null, so reject instead of querying with null
const cid = (req) => {
  const id = req.user?.company_id;
  if (!id) throw { status: 403, message: 'This action requires a company account' };
  return id;
};
const uid = (req) => req.user?.user_id ?? null;

class ReminderController {
  async getAll(req, res) {
    try {
      const reminders = await reminderService.getAll(cid(req));
      res.status(200).json({ message: 'List all Reminders', reminders });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async markReviewed(req, res) {
    try {
      const review = await reminderService.markReviewed(cid(req), req.body);
      res.status(200).json({ message: 'Reminder marked as reviewed', review });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async supervisorSummary(req, res) {
    try {
      const summary = await reminderService.summarizeForSupervisors(cid(req), uid(req));
      res.status(200).json({ message: 'Supervisor summary drafts generated', summary });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }
}

export default new ReminderController();