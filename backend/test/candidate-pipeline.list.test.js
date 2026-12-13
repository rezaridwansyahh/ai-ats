import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import '../src/config/env.js';
import getDb from '../src/config/postgres.js';
import candidatePipelineService from '../src/modules/candidate-pipeline/candidate-pipeline.service.js';

// 23 candidates sharing one created_at, like a bulk import: the case where
// paging without a tie-breaker repeats or skips rows.
const COUNT = 23;
const db = () => getDb();
const companies = [];
let scope;
let ids;

async function createCompany(label, names) {
  const company = (await db().query(
    `INSERT INTO core_company (name) VALUES ($1) RETURNING id`, [`TEST FIXTURE list ${label}`])).rows[0].id;
  companies.push(company);
  const job = (await db().query(
    `INSERT INTO core_job (job_title, company_id) VALUES ('TEST FIXTURE list job', $1) RETURNING id`, [company])).rows[0].id;
  const rows = (await db().query(
    `INSERT INTO master_candidate (job_id, name, information, created_at)
     SELECT $1, n, '{"skills": ["x"]}', '2026-01-01' FROM unnest($2::text[]) n RETURNING id`, [job, names])).rows;
  return { company, ids: rows.map((r) => r.id) };
}

before(async () => {
  const names = Array.from({ length: COUNT - 3 }, (_, i) => `Person ${String(i).padStart(2, '0')}`);
  const own = await createCompany('own', [...names, 'Budi Santoso', '100% Match', 'under_score']);
  await createCompany('other', ['Budi Other']);
  scope = { company_id: own.company, allCompanies: false };
  ids = own.ids;
});

after(async () => {
  await db().query(`DELETE FROM core_company WHERE id = ANY($1::int[])`, [companies]);
  await db().end();
});

const list = (query) => candidatePipelineService.getAll(scope, query);
const names = ({ pipelines }) => pipelines.map((c) => c.candidate_name);

test('returns 10 rows by default, with only the columns the table shows', async () => {
  const { pipelines, total } = await list();

  assert.equal(pipelines.length, 10);
  assert.equal(total, COUNT);
  assert.deepEqual(Object.keys(pipelines[0]).sort(), [
    'address', 'candidate_email', 'candidate_name', 'id', 'job_title', 'last_position', 'latest_stage_name',
  ]);
});

test('every candidate appears exactly once across the pages', async () => {
  const seen = [];
  for (const page of ['1', '2', '3']) {
    seen.push(...(await list({ page, pageSize: '10' })).pipelines.map((c) => c.id));
  }
  assert.deepEqual(seen, [...ids].sort((a, b) => b - a));
});

test('a page past the end is empty but keeps the total', async () => {
  assert.deepEqual(await list({ page: '99' }), { pipelines: [], total: COUNT });
});

test('search covers all pages of the company, ignores case and counts matches', async () => {
  const result = await list({ search: 'bUDI' });

  assert.deepEqual(names(result), ['Budi Santoso']);
  assert.equal(result.total, 1);
  assert.equal((await list({ search: 'person', pageSize: '5' })).total, COUNT - 3);
});

test('wildcard characters are searched for literally', async () => {
  assert.deepEqual(names(await list({ search: '%' })), ['100% Match']);
  assert.deepEqual(names(await list({ search: '_' })), ['under_score']);
  assert.deepEqual(names(await list({ search: '\\' })), []);
});

test('pageSize is capped and invalid values fall back to the defaults', async () => {
  const many = Array.from({ length: 120 }, (_, i) => `Bulk ${i}`);
  const big = await createCompany('big', many);
  const result = await candidatePipelineService.getAll({ company_id: big.company }, { pageSize: '5000' });
  assert.equal(result.pipelines.length, 100);

  for (const query of [{ page: 'abc', pageSize: 'abc' }, { page: '-3', pageSize: '0' }, { page: '1.7' }]) {
    assert.equal((await list(query)).pipelines.length, 10, JSON.stringify(query));
  }
  assert.deepEqual((await list({ page: '1e300' })).pipelines, []);
});
