import changelogService from './changelog.service.js';

class ChangelogController {
  getVersion = async (req, res) => {
    try {
      res.json(await changelogService.getVersion());
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  getReleases = async (req, res) => {
    try {
      const [releases, repo_url] = await Promise.all([
        changelogService.getReleases(),
        changelogService.getRepoUrl(),
      ]);
      res.json({ releases, repo_url });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  getCommits = async (req, res) => {
    try {
      const { page, limit, type } = req.query;
      const [result, repo_url] = await Promise.all([
        changelogService.getCommits({ page, limit, type: type || undefined }),
        changelogService.getRepoUrl(),
      ]);
      res.json({ ...result, repo_url });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }
}

export default new ChangelogController();
