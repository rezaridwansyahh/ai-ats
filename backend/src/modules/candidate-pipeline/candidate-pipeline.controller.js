import candidatePipelineService from './candidate-pipeline.service.js';

class CandidatePipelineController {
  async getAll(req, res) {
    try {
      const { pipelines, total } = await candidatePipelineService.getAll(req.companyScope, req.query);
      res.status(200).json({ message: 'List all candidate pipelines', pipelines, total });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async getById(req, res) {
    try {
      const pipeline = await candidatePipelineService.getById(req.params.id);
      res.status(200).json({ message: 'Candidate pipeline found', pipeline });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async getSummary(req, res) {
    const query = req.query
    try {
      const summary = await candidatePipelineService.getSummary(query, req.companyScope);
      res.status(200).json({ message: 'Candidate pipeline summary', summary });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async getNoApplicants(req, res) {
    try {
      const days = req.query.days ? Number(req.query.days) : 5;
      const jobs = await candidatePipelineService.getNoApplicants(req.companyScope, days);
      res.status(200).json({ message: 'Jobs with no applicants', jobs });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async getTimeToHire(req, res) {
    try {
      const days = req.query.days ? Number(req.query.days) : 30;
      const tth = await candidatePipelineService.getTimeToHire(req.companyScope, days);
      res.status(200).json({ message: 'Time to hire', tth });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async getByJobId(req, res) {
    const query = req.query
    try {
      const { pipelines, total } = await candidatePipelineService.getByJobId(req.params.job_id, query, req.companyScope.company_id);
      res.status(200).json({ message: 'Candidate pipelines for job', pipelines, total });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async exportByJobId(req, res) {
    try {
      const { buffer, filename } = await candidatePipelineService.exportXlsx(
        req.params.job_id, req.query, req.companyScope.company_id
      );
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(buffer);
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async getJobPipelineCounts(req, res) {
    try {
      const counts = await candidatePipelineService.getJobPipelineCounts(req.params.job_id, req.companyScope.company_id);
      res.status(200).json({ message: 'Candidate pipeline counts for job', counts });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async getByApplicantId(req, res) {
    try {
      const pipelines = await candidatePipelineService.getByApplicantId(req.params.applicant_id, req.companyScope);
      res.status(200).json({ message: 'Candidate pipelines for applicant', pipelines });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async create(req, res) {
    try {
      const pipeline = await candidatePipelineService.create(req.body);
      res.status(201).json({ message: 'Candidate pipeline created', pipeline });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async update(req, res) {
    try {
      const pipeline = await candidatePipelineService.update(req.params.id, req.body);
      res.status(200).json({ message: 'Candidate pipeline updated', pipeline });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async delete(req, res) {
    try {
      const pipeline = await candidatePipelineService.delete(req.params.id);
      res.status(200).json({ message: 'Candidate pipeline deleted', pipeline });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async getStages(req, res) {
    try {
      const stages = await candidatePipelineService.getStages(req.params.id);
      res.status(200).json({ message: 'Candidate pipeline stage history', stages });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async addStage(req, res) {
    try {
      const { job_stage_id, decision } = req.body;
      const result = await candidatePipelineService.addStage(req.params.id, job_stage_id, decision);
      res.status(201).json({ message: 'Stage recorded', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async advanceBulk(req, res) {
    try {
      const job_id = Number(req.params.job_id);
      const { candidate_ids, expected_stage_id, decision } = req.body || {};
      const result = await candidatePipelineService.advanceBulk(job_id, candidate_ids, expected_stage_id, decision);
      res.status(200).json({ message: 'Advance-bulk complete', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async rejectBulk(req, res) {
    try {
      const job_id = Number(req.params.job_id);
      const { candidate_ids, expected_stage_id, decision } = req.body || {};
      const result = await candidatePipelineService.rejectBulk(job_id, candidate_ids, expected_stage_id, decision);
      res.status(200).json({ message: 'Reject-bulk complete', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async email(req, res) {
    try {
      const result = await candidatePipelineService.email(req.params.id);
      res.status(200).json({ message: 'Email sent', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async previewEmail(req, res) {
    try {
      const result = await candidatePipelineService.previewEmail(req.params.id);
      res.status(200).json({ message: 'Email preview', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }

  async getProgress(req, res) {
    try {
      const result = await candidatePipelineService.getProgress(req.params.id);
      res.status(200).json({ message: 'Test email sent', ...result });
    } catch (err) {
      res.status(err.status || 500).json({ message: err.message });
    }
  }
}

export default new CandidatePipelineController();
