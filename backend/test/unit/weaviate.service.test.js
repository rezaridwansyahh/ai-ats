import { test, describe, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { src } from './helpers/ai-mocks.js';

// Fake weaviate-client: records what the service asks for and returns canned
// semantic-search results. The real client vectorizes with OpenAI.
const fake = { connects: [], nearText: [], inserts: [], deletes: [], created: [], existing: [], results: [] };

function filterFor(prop) {
  return { equal: (value) => ({ prop, value }) };
}
const collection = {
  query: {
    async nearText(query, opts) {
      fake.nearText.push({ query, opts });
      return { objects: fake.results.map((properties) => ({ properties })) };
    },
  },
  data: {
    async insert(obj) { fake.inserts.push(obj); },
    async deleteMany(filter) { fake.deletes.push(filter); },
  },
  filter: { byProperty: filterFor },
};
const client = {
  collections: {
    get: () => collection,
    listAll: async () => fake.existing.map((name) => ({ name })),
    create: async (schema) => { fake.created.push(schema); },
  },
};

mock.module('weaviate-client', {
  defaultExport: {
    connectToLocal: async (opts) => { fake.connects.push(opts); return client; },
  },
});

const { default: weaviateService } = await import(src('shared/services/weavite.service.js'));

beforeEach(() => {
  fake.nearText.length = 0;
  fake.inserts.length = 0;
  fake.deletes.length = 0;
  fake.created.length = 0;
  fake.existing = [];
  fake.results = [];
});

describe('queryContext', () => {
  test('runs a semantic search scoped to the company and maps the hits', async () => {
    fake.results = [
      { content: 'Annual leave is 12 days.', source: 'Leave Policy.pdf', sourceId: 3, companyId: 42 },
    ];
    const hits = await weaviateService.queryContext({ companyId: 42, query: 'leave days', limit: 2 });

    assert.deepEqual(hits, [{ content: 'Annual leave is 12 days.', source: 'Leave Policy.pdf' }]);
    assert.equal(fake.nearText[0].query, 'leave days');
    assert.equal(fake.nearText[0].opts.limit, 2);
    assert.deepEqual(fake.nearText[0].opts.filters, { prop: 'companyId', value: 42 });
  });

  test('defaults to 3 results', async () => {
    await weaviateService.queryContext({ companyId: 1, query: 'q' });
    assert.equal(fake.nearText[0].opts.limit, 3);
  });

  test('reuses one client connection', async () => {
    await weaviateService.queryContext({ companyId: 1, query: 'a' });
    await weaviateService.queryContext({ companyId: 1, query: 'b' });
    assert.equal(fake.connects.length, 1);
  });
});

describe('ensureSchema', () => {
  test('creates the collection with the OpenAI vectorizer when missing', async () => {
    await weaviateService.ensureSchema();
    assert.equal(fake.created.length, 1);
    assert.equal(fake.created[0].name, 'OnboardingDocumentChunk');
    assert.equal(fake.created[0].vectorizer, 'text2vec-openai');
    assert.ok(fake.created[0].properties.some((p) => p.name === 'companyId'), 'chunks must be scoped by company');
  });

  test('does nothing when the collection already exists', async () => {
    fake.existing = ['OnboardingDocumentChunk'];
    await weaviateService.ensureSchema();
    assert.equal(fake.created.length, 0);
  });
});

describe('indexing', () => {
  test('insertChunks stores one object per chunk with source and company', async () => {
    await weaviateService.insertChunks({ companyId: 42, sourceId: 3, sourceName: 'Policy.pdf', chunks: ['a', 'b'] });
    assert.deepEqual(fake.inserts, [
      { properties: { content: 'a', source: 'Policy.pdf', sourceId: 3, companyId: 42 } },
      { properties: { content: 'b', source: 'Policy.pdf', sourceId: 3, companyId: 42 } },
    ]);
  });

  test('deleteBySourceId removes only that source', async () => {
    await weaviateService.deleteBySourceId(3);
    assert.deepEqual(fake.deletes, [{ prop: 'sourceId', value: 3 }]);
  });
});
