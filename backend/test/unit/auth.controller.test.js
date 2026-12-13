import { test, describe, mock } from 'node:test';
import assert from 'node:assert/strict';
import { silentLogger, src } from './helpers/ai-mocks.js';

const calls = [];
mock.module(src('shared/utils/logger.js'), { defaultExport: silentLogger });
mock.module(src('modules/auth/auth.service.js'), {
  defaultExport: {
    async register(...args) {
      calls.push(['register', ...args]);
      if (args[0] === 'taken@acme.test') throw { status: 400, message: 'Email already exist' };
      return { message: 'User registered successfully', user: { id: 7 } };
    },
    async login(...args) {
      calls.push(['login', ...args]);
      return { token: 'jwt', role: [], permissions: [] };
    },
  },
});

const { default: authController } = await import('../../src/modules/auth/auth.controller.js');

const register = async (email) => {
  calls.length = 0;
  const out = { cookies: [] };
  const res = {
    cookie(name, value) { out.cookies.push([name, value]); return this; },
    status(code) { out.status = code; return this; },
    json(body) { out.body = body; return this; },
  };
  await authController.register(
    { body: { email, password: 'pw', username: 'Ann', company_name: 'Acme' } }, res,
  );
  return out;
};

describe('authController.register', () => {
  test('signs the new user in within the same request', async () => {
    const out = await register('ann@acme.test');
    assert.equal(out.status, 201);
    assert.equal(out.body.user.id, 7);
    assert.equal(out.body.session.token, 'jwt');
    assert.deepEqual(out.cookies, [['ats_token', 'jwt']]);
    assert.deepEqual(calls.map(([name]) => name), ['register', 'login']);
  });

  test('issues no session when registration fails', async () => {
    const out = await register('taken@acme.test');
    assert.equal(out.status, 400);
    assert.deepEqual(out.cookies, []);
    assert.deepEqual(calls.map(([name]) => name), ['register']);
  });
});
