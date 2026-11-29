#!/usr/bin/env node
// Writes the product version into every app package that ships with it, so
// backend, frontend and the repo root never disagree. Run by semantic-release
// (prepare step) with the computed version; safe to run by hand.
//
//   node scripts/release/sync-version.mjs 1.4.0

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PACKAGES = ['.', 'backend', 'frontend'];
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

const version = process.argv[2];
if (!SEMVER.test(version || '')) {
  console.error(`sync-version: expected a semver version, got "${version ?? ''}"`);
  process.exit(1);
}

function rewriteJson(file, mutate) {
  if (!fs.existsSync(file)) return false;
  const raw = fs.readFileSync(file, 'utf8');
  const data = JSON.parse(raw);
  mutate(data);
  // Keep the file's existing trailing newline convention.
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + (raw.endsWith('\n') ? '\n' : ''));
  return true;
}

for (const dir of PACKAGES) {
  const pkgFile = path.join(ROOT, dir, 'package.json');
  if (!rewriteJson(pkgFile, (pkg) => { pkg.version = version; })) {
    console.error(`sync-version: missing ${pkgFile}`);
    process.exit(1);
  }

  // npm stores the version twice in lockfile v2/v3.
  rewriteJson(path.join(ROOT, dir, 'package-lock.json'), (lock) => {
    lock.version = version;
    if (lock.packages?.['']) lock.packages[''].version = version;
  });

  console.log(`sync-version: ${path.join(dir, 'package.json')} → ${version}`);
}
