import express from 'express';
const router = express.Router();

import candidatePipelineController from './candidate-pipeline.controller.js';
import authToken from '../../shared/middleware/auth.middleware.js';
import {
  resolveCompanyScope, checkCandidateParam, checkJobParam, checkCreateTargets,
} from './candidate-pipeline.middleware.js';

router.use(authToken, resolveCompanyScope);

// Run for every route below that has the parameter, including ones added later.
router.param('id', checkCandidateParam);
router.param('job_id', checkJobParam);

router.get('/', candidatePipelineController.getAll);
router.get('/summary', candidatePipelineController.getSummary);
router.get('/no-applicants', candidatePipelineController.getNoApplicants);
router.get('/time-to-hire', candidatePipelineController.getTimeToHire);
router.get('/job/:job_id', candidatePipelineController.getByJobId);
router.get('/job/:job_id/counts', candidatePipelineController.getJobPipelineCounts);
router.get('/job/:job_id/export', candidatePipelineController.exportByJobId);
router.get('/applicant/:applicant_id', candidatePipelineController.getByApplicantId);
router.get('/:id/stages', candidatePipelineController.getStages);
router.get('/:id', candidatePipelineController.getById);
router.get('/:id/progress', candidatePipelineController.getProgress);
router.get('/:id/email/preview', candidatePipelineController.previewEmail);

router.post('/', checkCreateTargets, candidatePipelineController.create);
router.post('/:id/stages', candidatePipelineController.addStage);
router.post('/:id/email', candidatePipelineController.email);
router.post('/job/:job_id/advance-bulk', candidatePipelineController.advanceBulk);
router.post('/job/:job_id/reject-bulk', candidatePipelineController.rejectBulk);

router.put('/:id', candidatePipelineController.update);

router.delete('/:id', candidatePipelineController.delete);

export default router;
