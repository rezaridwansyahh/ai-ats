import getDb from "../../config/postgres.js"

// current_step drives the Report page's step filter (Setup / Take / Score & Decide).
// It mirrors the CandidateDetail tab flow: an active session means the recruiter
// has picked a battery (Take); a completed session means an assessment result
// exists (Score & Decide); neither means we're still at battery-pick (Setup).
//
// Candidate → participant link goes through master_applicant.email, since
// master_candidate has no direct participant_id (see candidate-resolver.js).
const CANDIDATE_PIPELINE_SELECT = `
  SELECT c.id,
         c.job_id,
         c.applicant_id,
         c.name AS candidate_name,
         c.last_position,
         c.address,
         c.education, 
         c.information,
         c.date,
         COALESCE(c.attachment, a.attachment) AS attachment,
         c.latest_stage,
         c.created_at,
         c.updated_at,
         a.email AS candidate_email,
         -- Careers-form / screening-backfilled number first, then whatever the
         -- CV parser found on the candidate row.
         COALESCE(NULLIF(BTRIM(a.phone), ''), NULLIF(BTRIM(c.information->>'phone'), '')) AS candidate_phone,
         COALESCE(js.name, 'Not Started') AS latest_stage_name,
         COALESCE(rsc.name, 'Not Started') AS latest_stage_category,
         CASE
           WHEN cj.assessment_battery = 'External' THEN
             CASE
               WHEN cea.status = 'decided' THEN 'decide'
               WHEN cea.status = 'sent'    THEN 'take'
               ELSE 'setup'
             END
           ELSE
             CASE
               WHEN latest_active.status = 'completed'         THEN 'decide'
               WHEN latest_active.status IS NOT NULL           THEN 'take'
               ELSE 'setup'
             END
         END AS current_step
  FROM master_candidate c
  LEFT JOIN job_stage js       ON js.id = c.latest_stage
  LEFT JOIN recruitment_stage_category rsc ON rsc.id = js.stage_type_id
  LEFT JOIN master_applicant a ON a.id  = c.applicant_id
  LEFT JOIN core_job cj        ON cj.id = c.job_id
  LEFT JOIN LATERAL (
    SELECT s.status
    FROM assessment_sessions s
    WHERE s.candidate_id = c.id
      AND s.job_id = c.job_id
      AND s.status IN ('invited', 'in_progress', 'completed')
    ORDER BY
      CASE s.status WHEN 'completed' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END,
      s.created_at DESC
    LIMIT 1
  ) latest_active ON TRUE
  LEFT JOIN LATERAL (
    SELECT status
    FROM candidate_assessment
    WHERE candidate_id = c.id AND job_id = c.job_id
  ) cea ON TRUE
`;

class CandidatePipeline {
  // Cross-company reads need an explicit allCompanies: true; a missing
  // company_id on its own matches nothing.
  static async getAll({ company_id, allCompanies = false }, { search, page, pageSize } = {}) {
    const limit  = Math.min(Math.max(Math.trunc(Number(pageSize)) || 10, 1), 100);
    const offset = (Math.min(Math.max(Math.trunc(Number(page)) || 1, 1), 1_000_000) - 1) * limit;
    // Escaped so that "%" and "_" are searched for literally.
    const searchParam = search ? `%${String(search).replace(/[\\%_]/g, '\\$&')}%` : null;

    // The total is counted separately so it stays correct when the requested
    // page is past the end. The id tie-breaker keeps rows that share a
    // created_at (bulk imports) from repeating or going missing between pages.
    const [list, count] = await Promise.all([
      getDb().query(`
        SELECT c.id,
               cj.job_title,
               c.name AS candidate_name,
               c.last_position,
               c.address,
               a.email AS candidate_email,
               COALESCE(js.name, 'Not Started') AS latest_stage_name
        FROM master_candidate c
        JOIN core_job cj ON cj.id = c.job_id
        LEFT JOIN job_stage js       ON js.id = c.latest_stage
        LEFT JOIN master_applicant a ON a.id  = c.applicant_id
        WHERE ($2::boolean OR cj.company_id = $1)
          AND ($3::text IS NULL OR c.name ILIKE $3)
        ORDER BY c.created_at DESC, c.id DESC
        LIMIT $4 OFFSET $5
      `, [company_id, allCompanies, searchParam, limit, offset]),
      getDb().query(`
        SELECT COUNT(*)::int AS total
        FROM master_candidate c
        JOIN core_job cj ON cj.id = c.job_id
        WHERE ($2::boolean OR cj.company_id = $1)
          AND ($3::text IS NULL OR c.name ILIKE $3)
      `, [company_id, allCompanies, searchParam]),
    ]);
    return { pipelines: list.rows, total: count.rows[0].total };
  }

  static async getById(id) {
    const result = await getDb().query(`
      ${CANDIDATE_PIPELINE_SELECT}
      WHERE c.id = $1
    `, [id]);
    return result.rows[0];
  }

  static async getSummary({ company_id, allCompanies = false }) {
    const result = await getDb().query(`
      SELECT j.id          AS job_id,
             j.job_title,
             COUNT(c.id)::int AS total
      FROM core_job j
      LEFT JOIN master_candidate c ON c.job_id = j.id
      WHERE ($2::boolean OR j.company_id = $1)
      GROUP BY j.id, j.job_title
      ORDER BY j.id ASC
    `, [company_id, allCompanies]);
    return result.rows;
  }

  // Active jobs that have gone `days` or more with zero candidates —
  // backs the dashboard's "At-Risk" widget.
  static async getNoApplicants({ company_id, allCompanies = false }, days = 5) {
    const result = await getDb().query(`
      SELECT j.id AS job_id, j.job_title, j.created_at
      FROM core_job j
      LEFT JOIN master_candidate c ON c.job_id = j.id
      WHERE ($3::boolean OR j.company_id = $1)
        AND j.status = 'Active'
        AND j.created_at <= NOW() - ($2 || ' days')::interval
      GROUP BY j.id, j.job_title, j.created_at
      HAVING COUNT(c.id) = 0
      ORDER BY j.created_at ASC
    `, [company_id, days, allCompanies]);
    return result.rows;
  }

  // Average days from application to the "Hired" stage, over candidates
  // hired in the last `days` — backs the dashboard's TTH stat.
  static async getTimeToHire({ company_id, allCompanies = false }, days = 30) {
    const result = await getDb().query(`
      SELECT
        AVG(EXTRACT(EPOCH FROM (s.created_at - mc.date)) / 86400.0) AS avg_days,
        COUNT(*)::int AS hired_count
      FROM candidate_stages s
      JOIN job_stage js ON js.id = s.job_stage_id
      JOIN master_candidate mc ON mc.id = s.candidate_id
      JOIN core_job cj ON cj.id = mc.job_id
      WHERE js.name ILIKE 'hired'
        AND ($3::boolean OR cj.company_id = $1)
        AND s.created_at >= NOW() - ($2 || ' days')::interval
        AND mc.date IS NOT NULL
    `, [company_id, days, allCompanies]);
    const row = result.rows[0];
    return {
      avg_days: row?.avg_days != null ? Number(row.avg_days) : null,
      hired_count: row?.hired_count ?? 0,
    };
  }

  static async getSummaryFiltered(category, { company_id, allCompanies = false }) {
    const result = await getDb().query(`
      SELECT j.id AS job_id,
             j.job_title,
             COUNT(c.id)::int AS total
      FROM core_job j
      LEFT JOIN master_candidate c ON c.job_id = j.id
      LEFT JOIN job_stage js ON js.id = c.latest_stage
      LEFT JOIN recruitment_stage_category rsc ON rsc.id = js.stage_type_id
      WHERE rsc.name = $1 AND ($3::boolean OR j.company_id = $2)
        AND j.status <> 'Expired'
      GROUP BY j.id, j.job_title
      ORDER BY j.id ASC
    `, [category, company_id, allCompanies]);

    return result.rows;
  }

  // Paginated + filtered candidate list for one job's pipeline board —
  // replaces fetching every candidate the job has ever had and filtering/
  // sorting/paging them in the browser. exp_years is parsed once in the
  // `filtered` CTE so the min/max filter and the optional experience sort
  // both reuse it instead of re-parsing the JSONB text per predicate.
  // Pagination is opt-in: JobDetail.jsx and PsychAssessment.jsx call this
  // with no page/pageSize at all and still expect every candidate back, so
  // omitting both keeps a NULL limit (Postgres treats LIMIT NULL as
  // unbounded) rather than silently truncating their results to a page.
  // `includeDerived` keeps exp_years / salary_parsed (the numeric values the
  // filters run on) on each row; the list endpoint drops them, the Excel
  // export needs them.
  static async getByJobId(job_id, company_id, {
    search, stage_id, min_exp, max_exp, sort, page, pageSize,
    duration_q, min_score, min_salary, max_salary, includeDerived = false,
  } = {}) {
    const limit  = pageSize !== undefined ? Math.min(Math.max(Number(pageSize) || 15, 1), 100) : null;
    const offset = (page !== undefined && limit != null) ? (Math.max(Number(page) || 1, 1) - 1) * limit : 0;

    const searchParam    = search ? `%${search}%` : null;
    const stageParam     = stage_id !== undefined && stage_id !== null && stage_id !== '' ? Number(stage_id) : null;
    const minExpParam    = min_exp !== undefined && min_exp !== null && min_exp !== '' ? Number(min_exp) : null;
    const maxExpParam    = max_exp !== undefined && max_exp !== null && max_exp !== '' ? Number(max_exp) : null;
    const sortParam      = sort === 'exp_asc' || sort === 'exp_desc' ? sort : null;
    const durationParam  = duration_q ? `%${duration_q}%` : null;
    const minScoreParam  = min_score !== undefined && min_score !== null && min_score !== '' ? Number(min_score) : null;
    const minSalaryParam = min_salary !== undefined && min_salary !== null && min_salary !== '' ? Number(min_salary) : null;
    const maxSalaryParam = max_salary !== undefined && max_salary !== null && max_salary !== '' ? Number(max_salary) : null;

    const result = await getDb().query(`
      WITH base AS (
        ${CANDIDATE_PIPELINE_SELECT}
        WHERE c.job_id = $1 AND cj.company_id = $2
      ),
      enriched AS (
        SELECT
          base.*,
          NULLIF(regexp_replace(COALESCE(base.information->'experience'->>'years_total', ''), '[^0-9.]', '', 'g'), '')::numeric AS exp_years,
          cjs_score.overall_score AS match_score,
          sal.salary_answer AS salary_raw,
          CASE
            WHEN sal.salary_answer IS NULL THEN NULL
            -- "Jt/Juta" and "Rb/Ribu" shorthand always carry a small figure
            -- (optionally one decimal, e.g. "7.5 Jt") — never thousands-grouped.
            WHEN sal.salary_answer ~* 'jt|juta' THEN
              NULLIF(replace((regexp_match(sal.salary_answer, '[0-9]+(?:[.,][0-9]+)?'))[1], ',', '.'), '')::numeric * 1000000
            WHEN sal.salary_answer ~* 'rb|ribu' THEN
              NULLIF(replace((regexp_match(sal.salary_answer, '[0-9]+(?:[.,][0-9]+)?'))[1], ',', '.'), '')::numeric * 1000
            -- Otherwise treat it as a full IDR figure where any "." or ","
            -- is a thousands separator (e.g. "Rp 12,000,000"), never a decimal.
            WHEN (regexp_match(sal.salary_answer, '[0-9][0-9.,]*[0-9]|[0-9]')) IS NULL THEN NULL
            ELSE
              NULLIF(regexp_replace((regexp_match(sal.salary_answer, '[0-9][0-9.,]*[0-9]|[0-9]'))[1], '[.,]', '', 'g'), '')::numeric
          END AS salary_parsed
        FROM base
        LEFT JOIN candidate_job_score cjs_score
          ON cjs_score.applicant_id = base.applicant_id AND cjs_score.job_id = base.job_id
        -- Desired-salary screening answer: the question KEY is whatever text
        -- that job's posting used (not a fixed schema), so match any key
        -- containing "gaji"/"salary" rather than an exact name. Joined through
        -- mapping_job_sourcing_job so this is the answer for THIS job
        -- specifically — an applicant can have sourcing rows from other jobs too.
        LEFT JOIN LATERAL (
          SELECT (kv.value ->> 'answer') AS salary_answer
          FROM mapping_applicant_sourcing mas
          JOIN core_job_sourcing mcjs ON mcjs.id = mas.job_sourcing_id
          JOIN mapping_job_sourcing_job mjsj ON mjsj.job_sourcing_id = mcjs.id
          CROSS JOIN LATERAL jsonb_each(COALESCE(mas.information, '{}'::jsonb)) AS kv(key, value)
          WHERE mas.applicant_id = base.applicant_id
            AND mjsj.job_id = base.job_id
            AND (kv.key ILIKE '%gaji%' OR kv.key ILIKE '%salary%')
          ORDER BY mas.created_at DESC
          LIMIT 1
        ) sal ON true
      ),
      filtered AS (
        SELECT *
        FROM enriched
        WHERE ($3::text IS NULL OR candidate_name ILIKE $3)
          AND ($4::int IS NULL OR latest_stage = $4)
          AND ($10::text IS NULL OR information -> 'job_position' ->> 'duration' ILIKE $10)
      )
      SELECT *, COUNT(*) OVER()::int AS total_count
      FROM filtered
      WHERE ($5::numeric IS NULL OR COALESCE(exp_years, -1) >= $5)
        AND ($6::numeric IS NULL OR COALESCE(exp_years, 999999) <= $6)
        AND ($11::int IS NULL OR COALESCE(match_score, -1) >= $11)
        AND ($12::numeric IS NULL OR COALESCE(salary_parsed, -1) >= $12)
        AND ($13::numeric IS NULL OR COALESCE(salary_parsed, 999999999999) <= $13)
      ORDER BY
        CASE WHEN $7 = 'exp_asc'  THEN exp_years END ASC NULLS LAST,
        CASE WHEN $7 = 'exp_desc' THEN exp_years END DESC NULLS LAST,
        created_at DESC
      LIMIT $8 OFFSET $9
    `, [
      job_id, company_id, searchParam, stageParam, minExpParam, maxExpParam, sortParam, limit, offset,
      durationParam, minScoreParam, minSalaryParam, maxSalaryParam,
    ]);

    const total = result.rows[0]?.total_count ?? 0;
    const pipelines = result.rows.map(({ total_count, exp_years, salary_parsed, ...rest }) => (
      includeDerived ? { ...rest, exp_years, salary_parsed } : rest
    ));
    return { pipelines, total };
  }

  // Excel export, AI Screening sheets: AI match, recruiter decision, follow-up
  // Q&A and the submitted application form (with the form schema frozen at
  // send time) for the given candidates. At most one row each
  // (candidate_screening and screening_qa are 1:1), keyed by candidate_id.
  static async getScreeningExportRows(candidate_ids) {
    if (!candidate_ids?.length) return [];
    const result = await getDb().query(`
      SELECT c.id AS candidate_id,
             s.overall_score, s.skills_score, s.skills_reason,
             s.experience_score, s.experience_reason,
             s.education_score, s.education_reason,
             s.matched_skills, s.missing_skills, s.custom_criteria_results,
             s.summary, s.scored_at,
             cs.decision, cs.decision_reason, cs.decided_at,
             q.status AS qa_status, q.sent_at AS qa_sent_at, q.responded_at AS qa_responded_at,
             q.questions AS qa_questions, q.answers AS qa_answers,
             q.application_form, q.application_form_schema
      FROM master_candidate c
      LEFT JOIN candidate_job_score s ON s.applicant_id = c.applicant_id AND s.job_id = c.job_id
      LEFT JOIN candidate_screening cs ON cs.candidate_id = c.id
      LEFT JOIN screening_qa q ON q.screening_id = cs.id
      WHERE c.id = ANY($1::int[])
    `, [candidate_ids]);
    return result.rows;
  }

  // Header summary (total in pipeline + total hired) for one job — kept
  // separate from the paginated/filtered list above so narrowing the table
  // doesn't make these counts move.
  static async getJobPipelineCounts(job_id, company_id) {
    const result = await getDb().query(`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE js.name ILIKE 'hired')::int AS total_hired
      FROM master_candidate c
      JOIN core_job cj ON cj.id = c.job_id
      LEFT JOIN job_stage js ON js.id = c.latest_stage
      WHERE c.job_id = $1 AND cj.company_id = $2
    `, [job_id, company_id]);
    return result.rows[0];
  }

  static async getByJobIdCategory(job_id, category, company_id) {
    const result = await getDb().query(`
      ${CANDIDATE_PIPELINE_SELECT}
      WHERE c.job_id = $1 AND rsc.name = $2 AND cj.company_id = $3
      ORDER BY c.created_at DESC
    `, [job_id, category, company_id]);
    return result.rows;
  }

  static async getByApplicantId(applicant_id, { company_id, allCompanies = false }) {
    const result = await getDb().query(`
      SELECT c.id, c.job_id, c.applicant_id, c.latest_stage, c.created_at,
             j.job_title, j.status AS job_status
      FROM master_candidate c
      JOIN core_job j ON j.id = c.job_id
      WHERE c.applicant_id = $1
        AND ($3::boolean OR j.company_id = $2)
      ORDER BY c.created_at DESC
    `, [applicant_id, company_id, allCompanies]);
    return result.rows;
  }

  static async createFromApplicant(applicant_id, job_id) {
    const result = await getDb().query(`
      INSERT INTO master_candidate (
        job_id, applicant_id, name, last_position, address,
        education, information, date, attachment, latest_stage
      )
      SELECT 
        $1 as job_id, 
        a.id, 
        a.name, 
        a.last_position, 
        a.address,
        a.education, 
        a.information, 
        a.date, 
        a.attachment,
        (
          SELECT COALESCE(
            -- Case 1: If custom stages exist in job_stages
            (
              SELECT js.id
              FROM job_stage js
              WHERE js.job_id = $1
              order by js.stage_order ASC 
              limit 1
            ),
            -- Case 2: If using template-based stages
            (
              SELECT js.id
              FROM job_stage js
              LEFT JOIN core_job_template cjt on cjt.job_id = $1
              WHERE js.master_id = cjt.template_stage_id
              order by js.stage_order ASC 
              limit 1
            )
          )
        ) as latest_stage
      FROM master_applicant a
      WHERE a.id = $2
      RETURNING *
    `, [job_id, applicant_id]);
    return result.rows[0];
  }

  // Dup-safe variant for the sync path: promotes an applicant to a candidate
  // for a job, but silently no-ops if they're already a candidate for it
  // (UNIQUE(name, job_id)). Returns the new row, or undefined if it already
  // existed — so a single duplicate never aborts a sync batch.
  static async createFromApplicantIfAbsent(applicant_id, job_id) {
    const result = await getDb().query(`
      INSERT INTO master_candidate (
        job_id, applicant_id, name, last_position, address,
        education, information, date, attachment, latest_stage
      )
      SELECT $1, a.id, a.name, a.last_position, a.address,
             a.education, a.information, a.date, a.attachment,
             (
               SELECT COALESCE(
                 -- Case 1: If custom stages exist in job_stages
                 (
                   SELECT js.id
                   FROM job_stage js
                   WHERE js.job_id = $1
                   ORDER BY js.stage_order ASC
                   LIMIT 1
                 ),
                 -- Case 2: If using template-based stages
                 (
                   SELECT js.id
                   FROM job_stage js
                   LEFT JOIN core_job_template cjt ON cjt.job_id = $1
                   WHERE js.master_id = cjt.template_stage_id
                   ORDER BY js.stage_order ASC
                   LIMIT 1
                 )
               )
             ) AS latest_stage
      FROM master_applicant a
      WHERE a.id = $2
      ON CONFLICT (name, job_id) DO NOTHING
      RETURNING *
    `, [job_id, applicant_id]);
    return result.rows[0];
  }

  static async getNotificationContext(candidate_id) {
    const result = await getDb().query(`
      SELECT c.name AS candidate_name,
            a.email AS candidate_email,
            j.job_title,
            j.company_id,
            COALESCE(auto.email_notify, false) AS email_notify
      FROM master_candidate c
      LEFT JOIN master_applicant a       ON a.id = c.applicant_id
      LEFT JOIN core_job j               ON j.id = c.job_id
      LEFT JOIN job_automation_settings auto ON auto.job_id = c.job_id
      WHERE c.id = $1
    `, [candidate_id])
    return result.rows[0]
  }


  static async update(id, fields) {
    const keys = Object.keys(fields);
    const values = Object.values(fields);

    const setClause = keys.map((k, i) => `${k} = $${i + 1}`).join(', ');

    const result = await getDb().query(`
      UPDATE master_candidate
      SET ${setClause}, updated_at = NOW()
      WHERE id = $${keys.length + 1}
      RETURNING *
    `, [...values, id]);
    return result.rows[0];
  }

  static async delete(id) {
    const result = await getDb().query(`
      DELETE FROM master_candidate
      WHERE id = $1
      RETURNING *
    `, [id]);
    return result.rows[0];
  }

  static async getListStages(candidate_id) {
      const result = await getDb().query(`
        SELECT 
          js.id,
          js.name,
          js.stage_order,
          CASE 
            WHEN js.master_id IS NOT NULL THEN 'From Template'
            ELSE 'Custom'
          END as stage_type,
          js.master_id,
          js.job_id
        FROM master_candidate c
        LEFT JOIN core_job_template cjt ON cjt.job_id = c.job_id
        JOIN job_stage js ON (js.job_id = c.job_id OR js.master_id = cjt.template_stage_id)
        WHERE c.id = $1
        ORDER BY js.stage_order ASC
      `, [candidate_id]);
      return result.rows;
    }

  // Single candidate's job_id/company_id/job_title — used by addStage's
  // Offering & Contract side-effect, which needs company_id to create the
  // candidate_offer row and job_title as its default position_title.
  static async getJobAndCompanyForCandidate(candidate_id) {
    const result = await getDb().query(
      `SELECT mc.job_id, cj.company_id, cj.job_title
         FROM master_candidate mc
         JOIN core_job cj ON cj.id = mc.job_id
        WHERE mc.id = $1`,
      [candidate_id]
    );
    return result.rows[0] || null;
  }

  // Batch version of the eligibility check advanceBulk/rejectBulk both
  // need: for every candidate_id, is it actually in this job, what's its
  // current latest_stage, and has it already been rejected there (per
  // markCurrentStageFailed's decision.status = 'failed' convention) — the
  // same stage-drift + already-rejected guard advanceBulk already used
  // inline, now shared so rejectBulk doesn't have to duplicate it.
  static async getCandidateStagesForBulk(candidate_ids, job_id) {
    const result = await getDb().query(
      `SELECT mc.id, mc.latest_stage,
              EXISTS (
                SELECT 1 FROM candidate_stages cs
                 WHERE cs.candidate_id = mc.id
                   AND cs.job_stage_id = mc.latest_stage
                   AND cs.decision->>'status' = 'failed'
              ) AS rejected
         FROM master_candidate mc
        WHERE mc.id = ANY($1::int[]) AND mc.job_id = $2`,
      [candidate_ids, job_id]
    );
    return result.rows;
  }

  static async getCurrentStages(candidate_id) {
    const result = await getDb().query(`
      SELECT s.id,
             s.candidate_id,
             s.job_stage_id,
             s.decision,
             s.created_at,
             s.updated_at,
             js.name AS stage_name,
             js.stage_order
      FROM candidate_stages s
      JOIN job_stage js ON js.id = s.job_stage_id
      WHERE s.candidate_id = $1
      ORDER BY s.created_at ASC
    `, [candidate_id]);
    return result.rows;
  }

  static async addStage(candidate_id, job_stage_id, decision) {
    const client = await getDb().connect();
    const decisionJson = JSON.stringify({decision: decision});
    try {
      await client.query('BEGIN');

      const stageInsert = await client.query(`
        INSERT INTO candidate_stages (candidate_id, job_stage_id, decision)
        VALUES ($1, $2, $3)
        RETURNING *
      `, [candidate_id, job_stage_id, decisionJson]);

      const candidateUpdate = await client.query(`
        UPDATE master_candidate
        SET latest_stage = $1, updated_at = NOW()
        WHERE id = $2
        RETURNING *
      `, [job_stage_id, candidate_id]);

      await client.query('COMMIT');
      return { stage: stageInsert.rows[0], candidate: candidateUpdate.rows[0] };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  static async addStageBulk(candidate_ids, job_stage_id, decision) {
    const client = await getDb().connect();
    const decisionJson = JSON.stringify({ decision });
    try {
      await client.query('BEGIN'); 

      const stageInsert = await client.query(`
        INSERT INTO candidate_stages (candidate_id, job_stage_id, decision)
        SELECT unnest($1::int[]), $2, $3::jsonb
        RETURNING *
      `, [candidate_ids, job_stage_id, decisionJson]);

      const candidateUpdate = await client.query(`
        UPDATE master_candidate
        SET latest_stage = $1, updated_at = NOW()
        WHERE id = ANY($2::int[])
        RETURNING *
      `, [job_stage_id, candidate_ids]);

      await client.query('COMMIT');
      return { stages: stageInsert.rows, candidates: candidateUpdate.rows };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  // A rejection is stored on the candidate_stages row for the candidate's
  // current stage as decision.status = 'failed' (details under
  // decision.rejection). latest_stage is never moved, so the pipeline keeps
  // showing where the candidate stopped. `category` must match the current
  // stage's category; otherwise nothing is written and null is returned, so a
  // late reject from an earlier stage can't flag the stage the candidate has
  // since moved on to.
  static async markCurrentStageFailed(candidate_id, category, rejection) {
    const client = await getDb().connect();
    try {
      await client.query('BEGIN');

      const current = await client.query(`
        SELECT mc.latest_stage, rsc.name AS category
          FROM master_candidate mc
          JOIN job_stage js ON js.id = mc.latest_stage
          JOIN recruitment_stage_category rsc ON rsc.id = js.stage_type_id
         WHERE mc.id = $1
         FOR UPDATE OF mc
      `, [candidate_id]);
      const stage = current.rows[0];
      if (!stage || stage.category !== category) {
        await client.query('ROLLBACK');
        return null;
      }

      const failedJson = JSON.stringify({ status: 'failed', rejection });
      const updated = await client.query(`
        UPDATE candidate_stages
           SET decision = decision || $3::jsonb,
               updated_at = NOW()
         WHERE id = (
           SELECT id FROM candidate_stages
            WHERE candidate_id = $1 AND job_stage_id = $2
            ORDER BY created_at DESC, id DESC
            LIMIT 1
         )
        RETURNING *
      `, [candidate_id, stage.latest_stage, failedJson]);

      let row = updated.rows[0];
      if (!row) {
        // Candidates placed straight into their first stage have no
        // candidate_stages row for it yet.
        const inserted = await client.query(`
          INSERT INTO candidate_stages (candidate_id, job_stage_id, decision)
          VALUES ($1, $2, $3::jsonb)
          RETURNING *
        `, [candidate_id, stage.latest_stage, failedJson]);
        row = inserted.rows[0];
      }

      await client.query('COMMIT');
      return row;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  // Batched version of markCurrentStageFailed — same semantics (merge into
  // the most recent candidate_stages row for the candidate's CURRENT stage,
  // insert one if none exists yet, never touch latest_stage, silently skip
  // anyone whose current stage category no longer matches), but a fixed
  // ~3 queries total instead of one round trip per candidate.
  static async markCurrentStageFailedBulk(candidate_ids, category, rejection) {
    const client = await getDb().connect();
    try {
      await client.query('BEGIN');

      const current = await client.query(`
        SELECT mc.id AS candidate_id, mc.latest_stage, rsc.name AS category
          FROM master_candidate mc
          JOIN job_stage js ON js.id = mc.latest_stage
          JOIN recruitment_stage_category rsc ON rsc.id = js.stage_type_id
         WHERE mc.id = ANY($1::int[])
         FOR UPDATE OF mc
      `, [candidate_ids]);

      const found = new Map(current.rows.map((r) => [r.candidate_id, r]));
      const eligible = [];
      const skipped = [];
      for (const id of candidate_ids) {
        const row = found.get(id);
        if (!row) {
          skipped.push({ candidate_id: id, reason: 'candidate not found' });
        } else if (row.category !== category) {
          skipped.push({ candidate_id: id, reason: 'stage changed since selection' });
        } else {
          eligible.push(id);
        }
      }

      if (eligible.length === 0) {
        await client.query('COMMIT');
        return { rejected: [], skipped };
      }

      const failedJson = JSON.stringify({ status: 'failed', rejection });

      // Merge into each eligible candidate's most recent candidate_stages
      // row, one statement for the whole batch.
      const updated = await client.query(`
        UPDATE candidate_stages cs
           SET decision = cs.decision || $2::jsonb,
               updated_at = NOW()
          FROM (
            SELECT DISTINCT ON (candidate_id) id, candidate_id
              FROM candidate_stages
             WHERE candidate_id = ANY($1::int[])
             ORDER BY candidate_id, created_at DESC, id DESC
          ) latest
         WHERE cs.id = latest.id
        RETURNING cs.candidate_id
      `, [eligible, failedJson]);

      // Candidates placed straight into their first stage have no
      // candidate_stages row yet — insert one for whoever the UPDATE above
      // didn't touch, using their own latest_stage from the lock query.
      const updatedIds = new Set(updated.rows.map((r) => r.candidate_id));
      const needsInsert = eligible.filter((id) => !updatedIds.has(id));
      if (needsInsert.length > 0) {
        const stageIds = needsInsert.map((id) => found.get(id).latest_stage);
        await client.query(`
          INSERT INTO candidate_stages (candidate_id, job_stage_id, decision)
          SELECT unnest($1::int[]), unnest($2::int[]), $3::jsonb
        `, [needsInsert, stageIds, failedJson]);
      }

      await client.query('COMMIT');
      return { rejected: eligible, skipped };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  // Undoes markCurrentStageFailed for the current stage, when it belongs to
  // `category`. Returns the number of rows cleared (0 when not rejected).
  static async clearCurrentStageFailure(candidate_id, category) {
    const result = await getDb().query(`
      UPDATE candidate_stages cs
         SET decision = cs.decision - 'status' - 'rejection',
             updated_at = NOW()
        FROM master_candidate mc
        JOIN job_stage js ON js.id = mc.latest_stage
        JOIN recruitment_stage_category rsc ON rsc.id = js.stage_type_id
       WHERE mc.id = $1
         AND rsc.name = $2
         AND cs.candidate_id = mc.id
         AND cs.job_stage_id = mc.latest_stage
         AND cs.decision->>'status' = 'failed'
      RETURNING cs.id
    `, [candidate_id, category]);
    return result.rowCount;
  }

  static async isRejectedAtCurrentStage(candidate_id) {
    const result = await getDb().query(`
      SELECT EXISTS (
        SELECT 1
          FROM master_candidate mc
          JOIN candidate_stages cs
            ON cs.candidate_id = mc.id AND cs.job_stage_id = mc.latest_stage
         WHERE mc.id = $1
           AND cs.decision->>'status' = 'failed'
      ) AS rejected
    `, [candidate_id]);
    return result.rows[0].rejected;
  }

  static async getProgress(candidate_id) {
    const result = await getDb().query(`
      WITH candidate_data AS (
          SELECT 
              mc.*,  -- This includes mc.applicant_id
              cs.decision as screening_decision,
              cs.decision_reason,
              cs.decided_at
          FROM master_candidate mc
          LEFT JOIN candidate_screening cs ON cs.candidate_id = mc.id
          WHERE mc.id = $1
      ),
      job_stages AS (
          SELECT
              rs.id AS stage_id,
              rs.stage_order,
              rs.name AS stage_name,
              rs.stage_type_id,
              rsc.name AS category,
              cjt.template_stage_id,
              mts.name AS template_name,
              CASE 
                  WHEN cjt.template_stage_id IS NOT NULL THEN 'from_template'
                  ELSE 'custom'
              END AS stage_source,
              cst.id AS candidate_stage_id,
              cst.decision AS stage_decision,
              CASE
                  WHEN rsc.name = 'Screening & Matching' THEN
                      jsonb_build_object(
                          'parse', jsonb_build_object('result', ma.information),
                          'match', jsonb_build_object('result', jsonb_build_object(
                            'score_data', row_to_json(cjs),
                            'additional_info', jsonb_build_object(
                                'required_skills', cj.required_skills,
                                'preferred_skills', cj.preferred_skills
                            ))),
                          'qa', jsonb_build_object('result', row_to_json(sq))
                      )
                  ELSE
                      jsonb_build_object('process', NULL)
              END AS process,
              -- Position relative to latest_stage, not the stored decision:
              -- candidate_stages rows record arrival at a stage, and the only
              -- status ever written to them is 'failed' (a rejection).
              CASE
                  WHEN cst.decision->>'status' = 'failed' THEN 'rejected'
                  WHEN rs.id = cd.latest_stage THEN 'current'
                  WHEN rs.stage_order < cur.stage_order THEN 'completed'
                  ELSE 'locked'
              END AS stage_status
          FROM candidate_data cd
          LEFT JOIN core_job_template cjt ON cjt.job_id = cd.job_id 
	        LEFT JOIN master_template_stage mts ON mts.id = cjt.template_stage_id
          LEFT JOIN job_stage rs ON (
              CASE
                  WHEN cjt.template_stage_id IS NOT NULL THEN rs.master_id = cjt.template_stage_id
                  ELSE rs.job_id = cd.job_id
              END
          )
          LEFT JOIN recruitment_stage_category rsc ON rsc.id = rs.stage_type_id
          LEFT JOIN job_stage cur ON cur.id = cd.latest_stage
          LEFT JOIN core_job cj ON cj.id = cd.job_id
          LEFT JOIN candidate_stages cst ON cst.job_stage_id = rs.id AND cst.candidate_id = cd.id
          LEFT JOIN master_applicant ma ON ma.id = cd.applicant_id
          LEFT JOIN candidate_screening csr ON csr.candidate_id = cd.id
          LEFT JOIN screening_qa sq ON sq.screening_id = csr.id 
          LEFT JOIN candidate_job_score cjs ON cjs.applicant_id = cd.applicant_id AND cjs.job_id = cd.job_id
      )
      SELECT 
          row_to_json(candidate_data) as candidate,
          COALESCE((SELECT json_agg(job_stages ORDER BY stage_order) FROM job_stages), '[]'::json) as stages
      FROM candidate_data;
    `, [candidate_id]);

    return result.rows[0];
  }
}

export default CandidatePipeline;
