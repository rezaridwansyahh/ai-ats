import OpenAI from 'openai';
import PolicyChatModel from './policy-chat.model.js';
import companyUsageService from '../company-usage/company-usage.service.js';
import { getClient } from '../../shared/services/weavite.service.js';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const MODEL = 'gpt-4o-mini';
const MAX_LENGTH = 500;
const DAILY_LIMIT = 15;
const HISTORY_LIMIT = 6;
const CONTEXT_LIMIT = 4;
const MAX_DISTANCE = Number(process.env.ASK_HR_MAX_DISTANCE) || 0.65; // lower = stricter

const SENSITIVE = /pelecehan|dilecehkan|harass|diskriminasi|discriminat|perundungan|bully|kekerasan|diancam|korupsi|penyuapan|fraud|sengketa|dipecat|gaji.{0,30}(dipotong|belum dibayar|tidak dibayar)|salary dispute/i;

const SENSITIVE_REPLY = 'Pertanyaan ini perlu ditangani langsung oleh HR. Silakan hubungi HR.';
const NO_ANSWER_REPLY = 'Saya tidak menemukan jawabannya di dokumen perusahaan. Silakan hubungi HR.';

async function search(question, documentIds) {
  const client = await getClient();
  const collection = client.collections.get('PolicyArticle');
  const { objects } = await collection.query.nearText(question, {
    limit: CONTEXT_LIMIT,
    filters: collection.filter.byProperty('documentId').containsAny(documentIds),
    returnMetadata: ['distance'],
  });
  console.log('Ask HR distances:', objects.map((o) => o.metadata?.distance));
  return objects.filter((o) => o.metadata?.distance <= MAX_DISTANCE).map((o) => o.properties);
}

async function answer(question, { company_id, user_id }) {
  const none = { answer: NO_ANSWER_REPLY, sources: [] };

  const documents = await PolicyChatModel.getActiveDocuments(company_id);
  if (!documents.length) return none;

  await companyUsageService.checkBudgetOrThrow(company_id);
  const articles = await search(question, documents.map((d) => d.id));
  if (!articles.length) return none;

  const history = (await PolicyChatModel.list(user_id, company_id))
    .filter((m) => !SENSITIVE.test(m.content))
    .slice(-HISTORY_LIMIT)
    .map(({ role, content }) => ({ role, content }));

  const context = articles.map((a) => `Document: ${a.title}\n${a.content}`).join('\n---\n');

  const completion = await openai.chat.completions.create({
    model: MODEL,
    messages: [
      {
        role: 'system',
        content: `You answer employee questions about company policy using ONLY the excerpts below. Mention the document title and Pasal when the excerpt has one. Reply in the language of the question, briefly. If the excerpts do not answer it, reply with exactly NO_ANSWER.\n\n${context}`,
      },
      ...history,
      { role: 'user', content: question },
    ],
    max_tokens: 500,
    temperature: 0.2,
  });

  await companyUsageService.log({
    context: { company_id, user_id },
    model: MODEL,
    operation: 'ask_hr_chat',
    usage: completion.usage,
    request_id: completion.id,
    metadata: null,
  });

  const reply = completion.choices[0]?.message?.content?.trim();
  if (!reply || reply.includes('NO_ANSWER')) return none;

  const used = new Set(articles.map((a) => a.documentId));
  return {
    answer: reply,
    sources: documents.filter((d) => used.has(d.id)).map(({ id, title }) => ({ id, title })),
  };
}

class PolicyChatService {
  list(user_id, company_id) {
    return PolicyChatModel.list(user_id, company_id);
  }

  async ask(user_id, company_id, content) {
    const question = String(content || '').trim();
    if (!question) throw { status: 400, message: 'Message cannot be empty.' };
    if (question.length > MAX_LENGTH) throw { status: 400, message: `Message must be under ${MAX_LENGTH} characters.` };
    if ((await PolicyChatModel.countToday(user_id)) >= DAILY_LIMIT) {
      throw { status: 429, message: 'Daily question limit reached. Please try again tomorrow.' };
    }

    const result = SENSITIVE.test(question)
      ? { answer: SENSITIVE_REPLY, sources: [] }
      : await answer(question, { company_id, user_id });

    return PolicyChatModel.saveExchange({ company_id, user_id, question, ...result });
  }
}

export default new PolicyChatService();