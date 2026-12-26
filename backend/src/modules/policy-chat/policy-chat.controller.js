import PolicyChatService from './policy-chat.service.js';

class PolicyChatController {
  async list(req, res) {
    try {
      const messages = await PolicyChatService.list(req.user.user_id, req.user.company_id);
      console.log('req.user', req.user);
      res.status(200).json({ message: 'Messages fetched', messages });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async create(req, res) {
    try {
      const messages = await PolicyChatService.ask(req.user.user_id, req.user.company_id, req.body?.content);
      console.log('req.user', req.user);
      res.status(201).json({ message: 'Message sent', messages });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }
}

export default new PolicyChatController();