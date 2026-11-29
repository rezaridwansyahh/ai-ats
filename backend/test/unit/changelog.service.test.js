import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseChangelog,
  parseCommitSubject,
  parseLogOutput,
  toRepoWebUrl,
  COMMIT_TYPES,
} from '../../src/modules/changelog/changelog.service.js';

const REPO = 'https://github.com/acme/ats';

describe('parseCommitSubject', () => {
  test('splits a conventional subject', () => {
    assert.deepEqual(parseCommitSubject('feat(people-hub): tambah import karyawan'), {
      type: 'feat', scope: 'people-hub', breaking: false, description: 'tambah import karyawan',
    });
  });

  test('detects breaking changes', () => {
    assert.equal(parseCommitSubject('fix!: drop legacy endpoint').breaking, true);
  });

  test('keeps non-conventional history readable', () => {
    assert.deepEqual(parseCommitSubject('bug fix: comma in form'), {
      type: null, scope: null, breaking: false, description: 'bug fix: comma in form',
    });
  });
});

describe('parseLogOutput', () => {
  const US = '\x1f';
  const RS = '\x1e';
  const record = (fields) => fields.join(US) + RS;

  test('parses records, tags and conventional fields', () => {
    const output = [
      record(['a'.repeat(40), 'aaaaaaa', 'Reza', '2026-11-29T10:00:00+07:00', 'chore(release): v1.1.1 [skip ci]', 'HEAD -> master, tag: v1.1.1, origin/master']),
      '\n' + record(['b'.repeat(40), 'bbbbbbb', 'Reza', '2026-11-29T09:00:00+07:00', 'fix(ci): read migration DB URL', '']),
    ].join('');
    const [release, fix] = parseLogOutput(output);

    assert.equal(release.short_hash, 'aaaaaaa');
    assert.deepEqual(release.tags, ['v1.1.1']);
    assert.equal(release.type, 'chore');
    assert.equal(release.scope, 'release');
    assert.equal(fix.type, 'fix');
    assert.deepEqual(fix.tags, []);
    assert.equal(fix.date, '2026-11-29T09:00:00+07:00');
  });

  test('returns nothing for empty output', () => {
    assert.deepEqual(parseLogOutput(''), []);
  });
});

describe('toRepoWebUrl', () => {
  test('normalizes https and ssh remotes', () => {
    assert.equal(toRepoWebUrl('https://github.com/acme/ats.git\n'), REPO);
    assert.equal(toRepoWebUrl('git@github.com:acme/ats.git'), REPO);
    assert.equal(toRepoWebUrl('https://token@github.com/acme/ats'), REPO, 'credentials are dropped');
  });

  test('returns null for unknown formats', () => {
    assert.equal(toRepoWebUrl('/srv/git/ats.git'), null);
  });
});

describe('parseChangelog', () => {
  const md = `# Changelog

## [1.1.1](${REPO}/compare/v1.1.0...v1.1.1) (2026-11-29)

### Bug Fixes

* **ci:** read migration DB URL from the env file the backend loads ([8193ec5](${REPO}/commit/8193ec5abc))

## [1.1.0](${REPO}/compare/v1.0.0...v1.1.0) (2026-11-28)

### Features

* add multi-app platform with per-company app grants ([2407f35](${REPO}/commit/2407f35abc))
* **design:** warm cream tokens ([8f31e9d](${REPO}/commit/8f31e9dabc)), closes [#12](${REPO}/issues/12)

### Bug Fixes

* plain entry without a commit link

## 1.0.0 (2026-11-01)

* first release
`;

  test('returns releases newest first with compare links', () => {
    const releases = parseChangelog(md);
    assert.deepEqual(releases.map((r) => r.version), ['1.1.1', '1.1.0', '1.0.0']);
    assert.equal(releases[0].date, '2026-11-29');
    assert.equal(releases[0].compare_url, `${REPO}/compare/v1.1.0...v1.1.1`);
    assert.equal(releases[2].compare_url, null);
  });

  test('groups items by section with scope and commit', () => {
    const [, minor] = parseChangelog(md);
    assert.deepEqual(minor.sections.map((s) => s.title), ['Features', 'Bug Fixes']);
    assert.deepEqual(minor.sections[0].items[0], {
      scope: null,
      text: 'add multi-app platform with per-company app grants',
      commit: '2407f35',
      commit_url: `${REPO}/commit/2407f35abc`,
    });
    assert.equal(minor.sections[0].items[1].scope, 'design');
    assert.equal(minor.sections[0].items[1].text, 'warm cream tokens', 'trailing "closes" links are dropped');
    assert.deepEqual(minor.sections[1].items[0], { scope: null, text: 'plain entry without a commit link', commit: null, commit_url: null });
  });

  test('puts bullets without a heading under "Changes"', () => {
    const first = parseChangelog(md).at(-1);
    assert.equal(first.sections[0].title, 'Changes');
    assert.equal(first.sections[0].items[0].text, 'first release');
  });

  test('handles an empty changelog', () => {
    assert.deepEqual(parseChangelog('# Changelog\n'), []);
  });
});

test('commit type filter whitelist matches the commitlint types', () => {
  assert.deepEqual(
    [...COMMIT_TYPES].sort(),
    ['build', 'chore', 'ci', 'docs', 'feat', 'fix', 'perf', 'refactor', 'revert', 'style', 'test'],
  );
});
