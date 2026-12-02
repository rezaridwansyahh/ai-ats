import reminderService from './reminder.service.js';

class ReminderController {
  async getAll(req, res) {
    try {
      const reminders = await reminderService.getAll();
      res.status(200).json({ message: 'List all Reminders', reminders });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async markReviewed(req, res) {
    try {
      const review = await reminderService.markReviewed(req.body);
      res.status(200).json({ message: 'Reminder marked as reviewed', review });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async supervisorSummary(req, res) {
    try {
      const summary = await reminderService.summarizeForSupervisors();
      res.status(200).json({ message: 'Supervisor summary drafts generated', summary });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

}

export default new ReminderController();