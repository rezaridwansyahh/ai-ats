import { test, describe, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createOpenAIMock, jsonCompletion, src } from './helpers/ai-mocks.js';

const ai = createOpenAIMock();

// In-memory conversation store and retrieval results.
const store = { messages: [], context: [], ownershipError: null, queries: [] };

const MessageModel = {
  async create({ conversation_id, role, content, retrieved_context = null }) {
    const row = { id: store.messages.length + 1, conversation_id, role, content, retrieved_context };
    store.messages.push(row);
    return row;
  },
  async findByConversationId(conversation_id) {
    return store.messages.filter((m) => m.conversation_id === conversation_id);
  },
};
const ConversationService = {
  async assertOwnership(conversation_id) {
    if (store.ownershipError) throw store.ownershipError;
    return { id: conversation_id, company_id: 42 };
  },
};
const WeaviateService = {
  async queryContext(args) {
    store.queries.push(args);
    return store.context;
  },
};

mock.module('openai', { defaultExport: ai.FakeOpenAI });
mock.module(src('modules/chat-bot/message/message.model.js'), { defaultExport: MessageModel });
mock.module(src('modules/chat-bot/conversation/conversation.service.js'), { defaultExport: ConversationService });
mock.module(src('shared/services/weavite.service.js'), { defaultExport: WeaviateService });

const { default: messageService } = await import(src('modules/chat-bot/message/message.service.js'));

const reply = (text) => jsonCompletion(text);

beforeEach(() => {
  ai.reset();
  store.messages.length = 0;
  store.context = [];
  store.ownershipError = null;
  store.queries.length = 0;
});

describe('respondToMessage — validation (no model call)', () => {
  test('rejects an empty message', async () => {
    await assert.rejects(messageService.respondToMessage(1, 9, '   '), { status: 400, message: 'Message cannot be empty.' });
    assert.equal(ai.state.calls.length, 0);
    assert.equal(store.messages.length, 0);
  });

  test('rejects a message over 500 characters', async () => {
    await assert.rejects(messageService.respondToMessage(1, 9, 'a'.repeat(501)), { status: 400 });
    assert.equal(ai.state.calls.length, 0);
  });

  test('stops when the conversation does not belong to the onboarding', async () => {
    store.ownershipError = { status: 403, message: 'Forbidden' };
    await assert.rejects(messageService.respondToMessage(1, 9, 'Hi'), { status: 403 });
    assert.equal(ai.state.calls.length, 0);
  });
});

describe('respondToMessage — answering', () => {
  test('grounds the answer in retrieved company documents', async () => {
    store.context = [
      { source: 'Leave Policy.pdf', content: 'Employees get 12 days of annual leave.' },
      { source: 'Handbook.pdf', content: 'Leave requests go through HR.' },
    ];
    ai.queue(reply('You get 12 days of annual leave.'));

    const { userMessage, assistantMessage } = await messageService.respondToMessage(1, 9, '  How many leave days?  ');

    assert.equal(userMessage.content, 'How many leave days?', 'input is trimmed before saving');
    assert.deepEqual(store.queries[0], { companyId: 42, query: 'How many leave days?', limit: 3 });

    const system = ai.state.calls[0].messages[0];
    assert.equal(system.role, 'system');
    assert.match(system.content, /ONLY the company documents/);
    assert.match(system.content, /Source: Leave Policy\.pdf\nEmployees get 12 days/);

    assert.equal(assistantMessage.role, 'assistant');
    assert.equal(assistantMessage.content, 'You get 12 days of annual leave.');
    assert.deepEqual(JSON.parse(assistantMessage.retrieved_context), store.context);
  });

  test('tells the model when no documents matched', async () => {
    ai.queue(reply("I don't have that information."));
    const { assistantMessage } = await messageService.respondToMessage(1, 9, 'Where is the gym?');

    assert.match(ai.state.calls[0].messages[0].content, /No relevant company documents were found/);
    assert.equal(assistantMessage.retrieved_context, null);
  });

  test('sends only the last 10 messages of history', async () => {
    for (let i = 0; i < 14; i += 1) {
      await MessageModel.create({ conversation_id: 1, role: i % 2 ? 'assistant' : 'user', content: `old ${i}` });
    }
    ai.queue(reply('ok'));
    await messageService.respondToMessage(1, 9, 'latest question');

    const [system, ...history] = ai.state.calls[0].messages;
    assert.equal(system.role, 'system');
    assert.equal(history.length, 10);
    assert.deepEqual(history.at(-1), { role: 'user', content: 'latest question' });
    assert.ok(history.every((m) => Object.keys(m).join() === 'role,content'), 'only role/content are sent');
  });

  test('uses conservative generation settings', async () => {
    ai.queue(reply('ok'));
    await messageService.respondToMessage(1, 9, 'Hi');
    const call = ai.state.calls[0];
    assert.equal(call.model, 'gpt-4o-mini');
    assert.equal(call.max_tokens, 400);
    assert.equal(call.temperature, 0.3);
  });

  test('keeps the user message when the model call fails', async () => {
    ai.queue(new Error('model down'));
    await assert.rejects(messageService.respondToMessage(1, 9, 'Hi'), /model down/);
    assert.deepEqual(store.messages.map((m) => m.role), ['user']);
  });
});
