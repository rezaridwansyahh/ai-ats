import service from './attendance.service.js';

const cid = (req) => {
  const id = req.user?.company_id;
  if (!id) throw { status: 403, message: 'This action requires a company account' };
  return id;
};

const handle = (fn) => async (req, res) => {
  try {
    res.json(await fn(req));
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message || 'Internal server error' });
  }
};

class AttendanceController {
  home = handle((req) => service.home(req.query, cid(req)));
  dashboard = handle((req) => service.dashboard(req.query, cid(req)));
  recap = handle((req) => service.recap(req.query, cid(req)));
}

export default new AttendanceController();