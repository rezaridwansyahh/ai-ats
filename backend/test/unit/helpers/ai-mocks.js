// Shared fakes for unit-testing code that calls an LLM. Nothing here touches
// the network or the database.
//
// Usage (mocks must be registered BEFORE the module under test is imported):
//
//   const ai = createOpenAIMock();
//   mock.module('openai', { defaultExport: ai.FakeOpenAI });
//   const { default: service } = await import('../../src/.../x.service.js');
//   ai.queueJson({ ... });            // next chat.completions.create() result
//   await service.doThing();
//   assert.equal(ai.state.calls.length, 1);

export const DEFAULT_USAGE = { prompt_tokens: 120, completion_tokens: 40, total_tokens: 160 };

// A non-streaming chat completion whose message content is `body`
// (objects are JSON-encoded, strings are used verbatim).
export function jsonCompletion(body, { id = 'chatcmpl-test', usage = DEFAULT_USAGE } = {}) {
  return {
    id,
    usage,
    choices: [{ message: { content: typeof body === 'string' ? body : JSON.stringify(body) } }],
  };
}

// A streaming completion: one delta chunk per text piece, then a final
// usage-only chunk, the same shape the SDK yields with include_usage.
export function streamCompletion(pieces, { id = 'chatcmpl-stream', usage = DEFAULT_USAGE } = {}) {
  return (async function* () {
    for (const content of pieces) {
      yield { id, choices: [{ delta: { content } }] };
    }
    yield { id, choices: [], usage };
  })();
}

export function createOpenAIMock() {
  const state = {
    calls: [],            // params passed to chat.completions.create
    responses: [],        // queued results (object, Error, or fn(params))
    uploads: [],          // params passed to files.create
    deletedFiles: [],     // ids passed to files.delete
    uploadError: null,    // set to an Error to make files.create fail
  };

  class FakeOpenAI {
    constructor() {
      this.chat = {
        completions: {
          create: async (params) => {
            state.calls.push(params);
            if (state.responses.length === 0) throw new Error('ai-mocks: no completion queued');
            const next = state.responses.shift();
            if (next instanceof Error) throw next;
            return typeof next === 'function' ? next(params) : next;
          },
        },
      };
      this.files = {
        create: async (params) => {
          if (state.uploadError) throw state.uploadError;
          state.uploads.push(params);
          return { id: `file-${state.uploads.length}` };
        },
        delete: async (id) => {
          state.deletedFiles.push(id);
          return { id, deleted: true };
        },
      };
    }
  }

  return {
    FakeOpenAI,
    state,
    queue(...results) { state.responses.push(...results); },
    queueJson(body, opts) { state.responses.push(jsonCompletion(body, opts)); },
    queueStream(pieces, opts) { state.responses.push(() => streamCompletion(pieces, opts)); },
    lastPrompt() {
      const call = state.calls.at(-1);
      if (!call) return '';
      return call.messages
        .map((m) => (typeof m.content === 'string'
          ? m.content
          : m.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n')))
        .join('\n');
    },
    reset() {
      state.calls.length = 0;
      state.responses.length = 0;
      state.uploads.length = 0;
      state.deletedFiles.length = 0;
      state.uploadError = null;
    },
  };
}

// Stand-in for company-usage.service: records budget checks and usage logs,
// and can be told to reject the budget check.
export function createUsageMock() {
  const state = { budgetChecks: [], logs: [], budgetError: null };
  const service = {
    async checkBudgetOrThrow(companyId) {
      state.budgetChecks.push(companyId);
      if (state.budgetError) throw state.budgetError;
    },
    async log(entry) {
      state.logs.push(entry);
    },
  };
  return {
    service,
    state,
    reset() {
      state.budgetChecks.length = 0;
      state.logs.length = 0;
      state.budgetError = null;
    },
  };
}

export const silentLogger = { info() {}, warn() {}, error() {}, debug() {} };

// Absolute URL for a backend source file, so mock.module() and import()
// resolve to the same module no matter which test file calls them.
export const src = (path) => new URL(`../../../src/${path}`, import.meta.url).href;
