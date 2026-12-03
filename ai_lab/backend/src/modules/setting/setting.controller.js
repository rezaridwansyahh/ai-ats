import settingService from './setting.service.js';

class SettingController {
  async getAll(req, res) {
    try {
      const result = await settingService.getAll();
      res.status(200).json({ message: 'People Hub settings', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async update(req, res) {
    try {
      const result = await settingService.update(req.body);
      res.status(200).json({ message: 'Settings updated successfully', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }
}

export default new SettingController();