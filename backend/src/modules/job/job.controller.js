import jobService from './job.service.js';
import aiService from '../../shared/services/ai.service.js';

class JobController {
  async getAll(req, res) {
    try {
      const jobs = await jobService.getAll(req.user?.company_id);
      res.status(200).json({ message: 'List all Jobs', jobs });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async getById(req, res) {
    try {
      const job = await jobService.getById(req.params.id);
      res.status(200).json({ message: 'Job found', job });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async getByStatus(req, res) {
    try {
      const jobs = await jobService.getByStatus(req.query.status, req.user?.company_id);
      res.status(200).json({ message: `List of ${req.query.status} Jobs`, jobs });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async getWithCandidates(req, res) {
    try {
      const job = await jobService.getWithCandidates(req.params.id);
      res.status(200).json({ message: 'Job with candidates', job });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async create(req, res) {
    try {
      const job = await jobService.create({ ...req.body, company_id: req.user?.company_id });
      res.status(201).json({ message: 'Job created', job });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async update(req, res) {
    try {
      const job = await jobService.update(req.params.id, req.body);
      res.status(200).json({ message: 'Job updated', job });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async updateStatus(req, res) {
    try {
      const job = await jobService.updateStatus(req.params.id, req.body.status, req.user);
      res.status(200).json({ message: `Job status updated to ${req.body.status}`, job });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async close(req, res) {
    try {
      const job = await jobService.close(req.params.id, req.user);
      res.status(200).json({ message: 'Job closed', job });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async delete(req, res) {
    try {
      const job = await jobService.delete(req.params.id);
      res.status(200).json({ message: 'Job deleted', job });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async generate(req, res) {
    const { id } = req.body;

    try {
      const form = await jobService.getById(id);

      const requires = [
        "job_title", 
        "job_location", 
        "work_option", 
        "work_type", 
        "company",
        "seniority_level"
      ];

      const missing = [];

      for(const require of requires) {
        if(!form[require]) {
          missing.push(require);
        }
      }

      if(missing.length > 0) {
        return res.status(400).json({ message: "Column missing", missing });
      }

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      const aiContext = {
        company_id: req.user?.company_id ?? null,
        user_id:    req.user?.user_id    ?? null,
      };
      // Pass the multer file object directly — generateStream uploads to OpenAI for OCR
      for await (const chunk of aiService.generateStream(form, req.file || null, aiContext)) {
        res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
      }

      res.write('data: [DONE]\n\n');
      res.end();
    } catch (err) {
      if(!res.headersSent) {
        // Task 6.12: Pass through 402 budget exceeded error
        if (err.status === 402) {
          return res.status(402).json({
            message: err.message,
            budget: err.budget,
            spent: err.spent
          });
        }
        return res.status(err.status || 500).json({ message: err.message });
      }

      res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
      res.end();
    }
  }

  async generateSkills(req, res) {
    const { job_desc, qualifications } = req.body;

    if (!job_desc?.trim() && !qualifications?.trim()) {
      return res.status(400).json({ message: 'job_desc or qualifications is required' });
    }

    try {
      const aiContext = {
        company_id: req.user?.company_id ?? null,
        user_id:    req.user?.user_id    ?? null,
      };
      const result = await aiService.generateJobSkills(job_desc, qualifications, aiContext);
      res.status(200).json(result);
    } catch (err) {
      if (err.status === 402) {
        return res.status(402).json({
          message: err.message,
          budget: err.budget,
          spent: err.spent
        });
      }
      res.status(err.status || 500).json({ message: err.message });
    }
  }
}

export default new JobController();
