import settingService from './attendance-setting.service.js';

const cid = (req) => {
  const id = req.user?.company_id;
  if (!id) throw { status: 403, message: 'This action requires a company account' };
  return id;
};

class AttendanceSettingController {
  async getAll(req, res) {
    try {
      const result = await settingService.getAll(cid(req));
      res.status(200).json({ message: 'Attendance settings', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async update(req, res) {
    try {
      const result = await settingService.update(cid(req), req.body);
      res.status(200).json({ message: 'Settings updated successfully', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }
}

export default new AttendanceSettingController();