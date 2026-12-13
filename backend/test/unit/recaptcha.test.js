import { test, describe, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { silentLogger, src } from './helpers/ai-mocks.js';

mock.module(src('shared/utils/logger.js'), { defaultExport: silentLogger });

const { default: recaptchaService } = await import('../../src/shared/services/recaptcha.service.js');
const { default: requireRecaptcha } = await import('../../src/shared/middleware/recaptcha.middleware.js');

const ENV_KEYS = ['RECAPTCHA_SITE_KEY', 'RECAPTCHA_SECRET_KEY'];
const originalEnv = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
const originalFetch = globalThis.fetch;

let calls;
let reply;

beforeEach(() => {
  process.env.RECAPTCHA_SITE_KEY = 'site-key';
  process.env.RECAPTCHA_SECRET_KEY = 'secret-key';
  calls = [];
  reply = () => ({ success: true });
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    const body = reply();
    return { json: async () => body };
  };
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  for (const k of ENV_KEYS) {
    if (originalEnv[k] === undefined) delete process.env[k];
    else process.env[k] = originalEnv[k];
  }
});

describe('recaptchaService', () => {
  test('exposes the site key but never the secret', () => {
    assert.deepEqual(recaptchaService.getConfig(), { enabled: true, siteKey: 'site-key' });
  });

  for (const missing of ENV_KEYS) {
    test(`is off and skips verification without ${missing}`, async () => {
      delete process.env[missing];
      assert.deepEqual(recaptchaService.getConfig(), { enabled: false, siteKey: null });
      await recaptchaService.verifyOrThrow(undefined);
      assert.equal(calls.length, 0);
    });
  }

  test('sends the secret and token to Google', async () => {
    await recaptchaService.verifyOrThrow('tok');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].options.body.get('secret'), 'secret-key');
    assert.equal(calls[0].options.body.get('response'), 'tok');
  });

  test('rejects a missing token without calling Google', async () => {
    await assert.rejects(recaptchaService.verifyOrThrow(''), { status: 400 });
    assert.equal(calls.length, 0);
  });

  test('rejects a token Google does not accept', async () => {
    reply = () => ({ success: false, 'error-codes': ['timeout-or-duplicate'] });
    await assert.rejects(recaptchaService.verifyOrThrow('used'), { status: 400 });
  });

  test('reports 503 when Google is unreachable', async () => {
    reply = () => { throw new Error('network down'); };
    await assert.rejects(recaptchaService.verifyOrThrow('tok'), { status: 503 });
  });
});

describe('requireRecaptcha', () => {
  const run = async (body) => {
    const out = { nextCalls: 0, status: null, body: null };
    const res = {
      status(code) { out.status = code; return this; },
      json(payload) { out.body = payload; return this; },
    };
    await requireRecaptcha({ body }, res, () => { out.nextCalls += 1; });
    return out;
  };

  test('continues with a valid token', async () => {
    assert.deepEqual(await run({ recaptcha_token: 'tok' }), { nextCalls: 1, status: null, body: null });
  });

  test('stops the request when the token or body is missing', async () => {
    for (const body of [{}, undefined]) {
      const out = await run(body);
      assert.equal(out.nextCalls, 0);
      assert.equal(out.status, 400);
      assert.ok(out.body.message);
    }
  });
});
