import appService from './app.service.js';

class AppController {
  getAll = async (req, res) => {
    try {
      const apps = await appService.getAll();
      res.json({ apps });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  // Drives the app picker and the sidebar app switcher.
  getMine = async (req, res) => {
    try {
      const apps = await appService.getForUser(req.user.company_id, req.user.role);
      res.json({ apps });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  getForCompany = async (req, res) => {
    try {
      const apps = await appService.getForCompany(Number(req.params.id));
      res.json({ apps });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  setCompanyGrant = async (req, res) => {
    try {
      const apps = await appService.setGrant(
        Number(req.params.id),
        Number(req.params.appId),
        req.body?.granted,
        req.user.user_id
      );
      res.json({ message: 'App access updated', apps });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }
}

export default new AppController();
