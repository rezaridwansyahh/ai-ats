import assessmentModel from './assessment.model.js';
import { ASSESSMENT_ID_BY_BATTERY } from './assessment-battery.constants.js';

class AssessmentService {
  async getWorkboard(company_id) {
    if (!company_id) throw { status: 400, message: 'company_id is required' };
    return await assessmentModel.getWorkboardData(company_id);
  }

  async getByJobId(job_id) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    return await assessmentModel.getByJobId(job_id);
  }

  // Resolves the ONE battery this job is configured to use (core_job.assessment_battery
  // — a job has exactly one, set at job-setup time) into the matching master_assessment
  // row, so the UI can show which test this job's candidates take. 'External' jobs have
  // no internal battery at all — that path is candidate_external_assessment instead.
  async getBatteryForJob(job_id) {
    if (!job_id) throw { status: 400, message: 'job_id is required' };
    const job = await assessmentModel.getJobBattery(job_id);
    if (!job) throw { status: 404, message: 'Job not found' };

    if (!job.assessment_battery) {
      return { battery: null, assessment: null, is_external: false };
    }
    if (job.assessment_battery === 'External') {
      return { battery: 'External', assessment: null, is_external: true };
    }

    const assessmentId = ASSESSMENT_ID_BY_BATTERY[job.assessment_battery];
    if (!assessmentId) throw { status: 400, message: `Unknown battery: ${job.assessment_battery}` };

    const assessment = await assessmentModel.getMasterAssessmentById(assessmentId);
    return { battery: job.assessment_battery, assessment, is_external: false };
  }
}

export default new AssessmentService();
