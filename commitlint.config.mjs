// Commit messages drive the version number (see .releaserc.json), so they
// follow Conventional Commits: `type(optional-scope): description`.
//
//   feat     → new feature            → MINOR bump (1.2.0 → 1.3.0)
//   fix      → bug fix                → PATCH bump (1.2.0 → 1.2.1)
//   perf     → performance            → PATCH bump
//   feat!/fix! or "BREAKING CHANGE:" footer → MAJOR bump (1.2.0 → 2.0.0)
//   refactor, test, docs, style, chore, ci, build, revert → no release
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // Descriptions are often in Bahasa Indonesia or start with a proper
    // noun (e.g. "fix: Seek RPA ..."), so don't police their casing.
    'subject-case': [0],
    'body-max-line-length': [0],
    'footer-max-line-length': [0],
    'header-max-length': [2, 'always', 100],
  },
};
