import JobModel from './job.model.js';

// Closing is permanent and has its own permission-checked endpoint, so the
// general status/update paths may neither close a job nor revive a closed one.
function assertStatusChangeAllowed(job, status) {
  if (status === undefined || status === job.status) return;
  if (job.status === 'Expired') throw { status: 409, message: 'This job is closed and cannot be reopened' };
  if (status === 'Expired') throw { status: 400, message: 'Use the close action to close a job' };
}

// Another company's job is reported as missing rather than forbidden.
function assertJobAccess(job, user) {
  const allowed = job && (user?.isSuperAdmin === true || Number(job.company_id) === Number(user?.company_id));
  if (!allowed) throw { status: 404, message: 'Job not found' };
}

class JobService {
  async getAll(company_id) {
    return await JobModel.getAll(company_id);
  }

  async getById(id) {
    const job = await JobModel.getById(id);
    if (!job) throw { status: 404, message: 'Job not found' };
    return job;
  }

  async getByStatus(status, company_id) {
    const validStatuses = ['Draft', 'Active', 'Running', 'Expired', 'Failed', 'Blocked'];
    if (!validStatuses.includes(status)) {
      throw { status: 400, message: `status must be one of: ${validStatuses.join(', ')}` };
    }
    return await JobModel.getByStatus(status, company_id);
  }

  async getWithCandidates(id) {
    const job = await JobModel.getWithCandidates(id);
    if (!job) throw { status: 404, message: 'Job not found' };
    return job;
  }

  async create(data) {
    const { job_title, job_desc, job_location, work_option, work_type,
            pay_type, currency, pay_min, pay_max, pay_display,
            company, seniority_level, company_url,
            qualifications, required_skills, preferred_skills, benefits,
            sla_start_date, sla_end_date, company_id, assessment_battery } = data;

    if (!job_title) throw { status: 400, message: 'job_title is required' };

    const fields = {};
    if (company_id) fields.company_id = company_id;
    if (job_title) fields.job_title = job_title;
    if (job_desc) fields.job_desc = job_desc;
    if (job_location) fields.job_location = job_location;
    if (work_option) fields.work_option = work_option;
    if (work_type) fields.work_type = work_type;
    if (pay_type) fields.pay_type = pay_type;
    if (currency) fields.currency = currency;
    if (pay_min != null) fields.pay_min = pay_min;
    if (pay_max != null) fields.pay_max = pay_max;
    if (pay_display) fields.pay_display = pay_display;
    if (company) fields.company = company;
    if (seniority_level) fields.seniority_level = seniority_level;
    if (company_url) fields.company_url = company_url;
    if (qualifications) fields.qualifications = qualifications;
    if (required_skills) fields.required_skills = JSON.stringify(required_skills);
    if (preferred_skills) fields.preferred_skills = JSON.stringify(preferred_skills);
    if (benefits) fields.benefits = JSON.stringify(benefits);
    if (sla_start_date) fields.sla_start_date = sla_start_date;
    if (sla_end_date) fields.sla_end_date = sla_end_date;
    if (assessment_battery) fields.assessment_battery = assessment_battery;

    return await JobModel.create(fields);
  }

  async update(id, data) {
    const job = await JobModel.getById(id);
    if (!job) throw { status: 404, message: 'Job not found' };

    assertStatusChangeAllowed(job, data.status);

    const allowedFields = ['job_title', 'job_desc', 'job_location', 'work_option', 'work_type',
                           'pay_type', 'currency', 'pay_min', 'pay_max', 'pay_display',
                           'company', 'seniority_level', 'company_url', 'status',
                           'qualifications', 'required_skills', 'preferred_skills', 'benefits',
                           'sla_start_date', 'sla_end_date', 'assessment_battery',
                           'additional_application_questions'];

    const jsonFields = new Set(['required_skills', 'preferred_skills', 'benefits', 'additional_application_questions']);

    const VALID_BATTERIES = new Set(['A', 'B', 'C', 'D', 'External']);
    if (data.assessment_battery !== undefined && data.assessment_battery !== null
        && !VALID_BATTERIES.has(data.assessment_battery)) {
      throw { status: 400, message: 'assessment_battery must be one of A, B, C, D, External' };
    }    

    const fields = {};
    for (const key of allowedFields) {
      if (data[key] !== undefined) {
        if (jsonFields.has(key) && typeof data[key] !== 'string') {
          fields[key] = JSON.stringify(data[key]);
        } else {
          fields[key] = data[key];
        }
      }
    }

    if (Object.keys(fields).length === 0) {
      throw { status: 400, message: 'No fields provided for update' };
    }

    return await JobModel.update(id, fields);
  }

  async updateStatus(id, status, user) {
    const validStatuses = ['Draft', 'Active', 'Running', 'Expired', 'Failed', 'Blocked'];
    if (!validStatuses.includes(status)) {
      throw { status: 400, message: `status must be one of: ${validStatuses.join(', ')}` };
    }

    const job = await JobModel.getById(id);
    assertJobAccess(job, user);
    assertStatusChangeAllowed(job, status);

    return await JobModel.updateStatus(id, status);
  }

  async close(id, user) {
    const job = await JobModel.getById(id);
    assertJobAccess(job, user);
    if (job.status === 'Expired') throw { status: 409, message: 'This job is already closed' };

    const closed = await JobModel.close(id);
    if (!closed) throw { status: 409, message: 'Only an active job can be closed' };
    return closed;
  }

  async delete(id) {
    const job = await JobModel.getById(id);
    if (!job) throw { status: 404, message: 'Job not found' };
    await JobModel.delete(id);
    return job;
  }
}

export default new JobService();
