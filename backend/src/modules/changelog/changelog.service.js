import fs from 'fs/promises';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';

const execFileAsync = promisify(execFile);

// The backend runs from a checkout of the repo, so the release notes and the
// git history of the deployed code sit right above it.
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const CHANGELOG_PATH = path.join(REPO_ROOT, 'CHANGELOG.md');
const ROOT_PACKAGE_PATH = path.join(REPO_ROOT, 'package.json');

export const COMMIT_TYPES = ['feat', 'fix', 'perf', 'refactor', 'revert', 'test', 'docs', 'style', 'chore', 'ci', 'build'];
const MAX_PAGE_SIZE = 100;

const FIELD = '\x1f';
const RECORD = '\x1e';

// ── Pure parsers (exported for tests) ─────────────────────────────────────────

// "feat(people-hub)!: add import" → { type, scope, breaking, description }.
// Non-conventional subjects (older history) come back with type null.
export function parseCommitSubject(subject = '') {
  const match = /^([a-z]+)(?:\(([^)]+)\))?(!)?:\s*(.+)$/.exec(subject.trim());
  if (!match) return { type: null, scope: null, breaking: false, description: subject.trim() };
  return {
    type: match[1],
    scope: match[2] || null,
    breaking: !!match[3],
    description: match[4].trim(),
  };
}

// Output of `git log --format=%H<US>%h<US>%an<US>%aI<US>%s<US>%D<RS>`.
export function parseLogOutput(output = '') {
  return output
    .split(RECORD)
    .map((record) => record.replace(/^\n+/, ''))
    .filter((record) => record.trim())
    .map((record) => {
      const [hash, shortHash, author, date, subject = '', refs = ''] = record.split(FIELD);
      const tags = refs
        .split(',')
        .map((ref) => ref.trim())
        .filter((ref) => ref.startsWith('tag: '))
        .map((ref) => ref.slice(5));
      return { hash, short_hash: shortHash, author, date, subject, tags, ...parseCommitSubject(subject) };
    });
}

// git remote URL → browsable https URL (GitHub/GitLab style), or null.
export function toRepoWebUrl(remote = '') {
  const url = remote.trim();
  const ssh = /^git@([^:]+):(.+?)(?:\.git)?$/.exec(url);
  if (ssh) return `https://${ssh[1]}/${ssh[2]}`;
  const https = /^https?:\/\/(?:[^@/]+@)?([^/]+)\/(.+?)(?:\.git)?\/?$/.exec(url);
  if (https) return `https://${https[1]}/${https[2]}`;
  return null;
}

const stripLinks = (text) => text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');

// One bullet of a semantic-release changelog:
//   * **scope:** description ([abc1234](https://.../commit/abc1234...)), closes #12
function parseChangelogItem(line) {
  let text = line.replace(/^\*\s+/, '');
  let scope = null;
  const scopeMatch = /^\*\*([^*]+?):\*\*\s*/.exec(text);
  if (scopeMatch) {
    scope = scopeMatch[1];
    text = text.slice(scopeMatch[0].length);
  }
  let commit = null;
  let commitUrl = null;
  const commitMatch = /\s*\(\[([0-9a-f]{7,40})\]\(([^)]+)\)\)/.exec(text);
  if (commitMatch) {
    commit = commitMatch[1];
    commitUrl = commitMatch[2];
    text = text.slice(0, commitMatch.index);
  }
  return { scope, text: stripLinks(text).trim(), commit, commit_url: commitUrl };
}

// CHANGELOG.md (conventionalcommits preset) → newest-first list of releases.
export function parseChangelog(markdown = '') {
  const releases = [];
  let release = null;
  let section = null;

  for (const raw of markdown.split('\n')) {
    const line = raw.trimEnd();
    // "## [1.1.0](compare-url) (2026-11-29)" or "## 1.0.0 (2026-11-29)"
    const version = /^#{2,3}\s+\[?(\d+\.\d+\.\d+[^\]\s)]*)\]?(?:\(([^)]+)\))?\s*\((\d{4}-\d{2}-\d{2})\)/.exec(line);
    if (version) {
      release = { version: version[1], date: version[3], compare_url: version[2] || null, sections: [] };
      releases.push(release);
      section = null;
      continue;
    }
    if (!release) continue;

    const heading = /^###\s+(.+)$/.exec(line);
    if (heading) {
      section = { title: heading[1].trim(), items: [] };
      release.sections.push(section);
      continue;
    }
    if (/^\*\s+/.test(line)) {
      if (!section) {
        section = { title: 'Changes', items: [] };
        release.sections.push(section);
      }
      section.items.push(parseChangelogItem(line));
    }
  }
  return releases;
}

// ── Service ───────────────────────────────────────────────────────────────────

async function git(args) {
  try {
    const { stdout } = await execFileAsync('git', args, { cwd: REPO_ROOT, timeout: 10_000, maxBuffer: 10 * 1024 * 1024 });
    return stdout;
  } catch {
    throw { status: 503, message: 'Git history is not available on this server' };
  }
}

let releaseCache = { mtimeMs: null, releases: [] };
let repoUrlCache;

class ChangelogService {
  async getRepoUrl() {
    if (repoUrlCache === undefined) {
      try {
        repoUrlCache = toRepoWebUrl(await git(['config', '--get', 'remote.origin.url']));
      } catch {
        repoUrlCache = null;
      }
    }
    return repoUrlCache;
  }

  async getVersion() {
    const pkg = JSON.parse(await fs.readFile(ROOT_PACKAGE_PATH, 'utf8'));
    let commit = null;
    try {
      commit = (await git(['rev-parse', '--short', 'HEAD'])).trim();
    } catch {
      // Version alone is still useful when git isn't available.
    }
    return { version: pkg.version, commit, repo_url: await this.getRepoUrl() };
  }

  async getReleases() {
    let stat;
    try {
      stat = await fs.stat(CHANGELOG_PATH);
    } catch {
      return []; // No release has been cut yet.
    }
    if (releaseCache.mtimeMs !== stat.mtimeMs) {
      releaseCache = { mtimeMs: stat.mtimeMs, releases: parseChangelog(await fs.readFile(CHANGELOG_PATH, 'utf8')) };
    }
    return releaseCache.releases;
  }

  async getCommits({ page = 1, limit = 30, type } = {}) {
    const size = Math.min(MAX_PAGE_SIZE, Math.max(1, Number.parseInt(limit, 10) || 30));
    const current = Math.max(1, Number.parseInt(page, 10) || 1);

    // Only whitelisted types reach git, and execFile never involves a shell.
    if (type && !COMMIT_TYPES.includes(type)) throw { status: 400, message: `Unknown commit type "${type}"` };
    const filter = type ? ['--extended-regexp', `--grep=^${type}(\\([^)]*\\))?!?:`] : [];

    const [log, count] = await Promise.all([
      git([
        'log', 'HEAD', ...filter,
        `--skip=${(current - 1) * size}`, `--max-count=${size}`,
        `--format=%H${FIELD}%h${FIELD}%an${FIELD}%aI${FIELD}%s${FIELD}%D${RECORD}`,
      ]),
      git(['rev-list', '--count', 'HEAD', ...filter]),
    ]);

    const total = Number.parseInt(count.trim(), 10) || 0;
    return {
      commits: parseLogOutput(log),
      page: current,
      limit: size,
      total,
      has_more: current * size < total,
    };
  }
}

export default new ChangelogService();
