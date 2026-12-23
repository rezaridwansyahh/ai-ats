import fs from 'fs/promises';
import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';
import PolicyModel from './policy.model.js';
import { getClient } from '../../shared/services/weavite.service.js';
import { isRealDate } from '../../shared/utils/date.util.js';

const COLLECTION_NAME = 'PolicyArticle';
const DOC_TYPES = ['PP', 'SOP', 'Memo', 'Lainnya'];
const PASAL = /^\s*pasal\s+\d+[a-z]?\s*$/i;
const MAX_PARAGRAPH = 1500;

function splitArticles(text) {
  const lines = text.replace(/^\s*-- \d+ of \d+ --\s*$/gm, '').split(/\r?\n/);
  const byPasal = lines.some((l) => PASAL.test(l));
  const pieces = [];
  let current = [];

  const flush = () => {
    const piece = current.join('\n').trim();
    if (piece) pieces.push(piece);
    current = [];
  };

  for (const line of lines) {
    if (byPasal) {
      if (PASAL.test(line)) flush();
      current.push(line);
    } else {
      current.push(line);
      if (!line.trim() || current.join('\n').length >= MAX_PARAGRAPH) flush();
    }
  }
  flush();
  return pieces;
}

async function readText(path) {
  try {
    if (path.endsWith('.docx')) {
      const { value } = await mammoth.extractRawText({ path });
      return value.replace(/\n\n/g, '\n'); // mammoth puts a blank line after every paragraph
    }
    const parser = new PDFParse({ data: await fs.readFile(path) });
    try {
      return (await parser.getText()).text;
    } finally {
      await parser.destroy();
    }
  } catch {
    throw { status: 422, message: 'This file could not be read.' };
  }
}

async function getCollection() {
  const client = await getClient();
  if (!(await client.collections.exists(COLLECTION_NAME))) {
    await client.collections.create({
      name: COLLECTION_NAME,
      vectorizer: 'text2vec-openai',
      properties: [
        { name: 'content', dataType: 'text' },
        { name: 'title', dataType: 'text' },
        { name: 'documentId', dataType: 'int' },
        { name: 'companyId', dataType: 'int' },
      ],
    });
  }
  return client.collections.get(COLLECTION_NAME);
}

async function removeVectors(documentId) {
  const collection = await getCollection();
  await collection.data.deleteMany(collection.filter.byProperty('documentId').equal(documentId));
}

async function indexDocument(companyId, document) {
  await removeVectors(document.id); // avoids duplicates on re-publish
  const collection = await getCollection();
  for (const { content } of document.articles) {
    await collection.data.insert({
      properties: { content, title: document.title, documentId: document.id, companyId },
    });
  }
}

function validate({ title, doc_type, effective_from }) {
  const clean = String(title || '').trim();
  if (!clean || clean.length > 255) throw { status: 400, message: 'Title is required (max 255 characters).' };
  if (!DOC_TYPES.includes(doc_type)) throw { status: 400, message: `doc_type must be one of: ${DOC_TYPES.join(', ')}.` };
  if (effective_from && !isRealDate(effective_from)) throw { status: 400, message: 'effective_from must be YYYY-MM-DD.' };
  return { title: clean, doc_type, effective_from: effective_from || null };
}

class PolicyService {
  async upload(company_id, body, file) {
    if (!file) throw { status: 400, message: 'A PDF or DOCX file is required.' };
    try {
      const fields = validate(body);
      const articles = splitArticles(await readText(file.path));
      if (!articles.length) throw { status: 422, message: 'No text found. Scanned files are not supported yet.' };

      const id = await PolicyModel.create({ company_id, ...fields, file: file.path, articles });
      return this.get(id, company_id);
    } catch (err) {
      await fs.rm(file.path, { force: true });
      throw err;
    }
  }

  list(company_id) {
    return PolicyModel.list(company_id);
  }

  async get(id, company_id) {
    const document = Number.isInteger(Number(id)) && (await PolicyModel.getById(id, company_id));
    if (!document) throw { status: 404, message: 'Document not found.' };
    return { ...document, articles: await PolicyModel.getArticles(document.id) };
  }

  async update(id, company_id, body) {
    await this.get(id, company_id);
    const fields = validate(body);
    const articles = Array.isArray(body.articles)
      ? body.articles.map((a) => String(a).trim()).filter(Boolean)
      : [];
    if (!articles.length) throw { status: 400, message: 'At least one article is required.' };

    const saved = await PolicyModel.updateDraft(id, company_id, { ...fields, articles });
    if (!saved) throw { status: 409, message: 'Only drafts can be edited.' };
    return this.get(id, company_id);
  }

  async publish(id, company_id) {
    const document = await this.get(id, company_id);
    try {
      await indexDocument(company_id, document);
      await PolicyModel.setStatus(document.id, company_id, 'active');
    } catch (err) {
      await removeVectors(document.id).catch(() => {});
      await PolicyModel.setStatus(document.id, company_id, document.status === 'draft' ? 'draft' : 'archived');
      throw err;
    }
    return this.get(id, company_id);
  }

  async archive(id, company_id) {
    const document = await this.get(id, company_id);
    if (document.status !== 'active') throw { status: 409, message: 'Only active documents can be deactivated.' };
    await removeVectors(document.id);
    await PolicyModel.setStatus(document.id, company_id, 'archived');
    return this.get(id, company_id);
  }

  async remove(id, company_id) {
    const document = await this.get(id, company_id);
    if (document.status !== 'draft') throw { status: 409, message: 'Only drafts can be deleted.' };
    await PolicyModel.deleteDraft(id, company_id);
    await fs.rm(document.file, { force: true });
  }
}

export default new PolicyService();