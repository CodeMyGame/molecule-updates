#!/usr/bin/env node
/**
 * Ensures a GitHub draft release exists for the current package.json version
 * before running electron-builder --publish always, avoiding electron-builder's
 * unretried createRelease() call and opaque JSON.parse error on transient HTTP failures.
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const version = String(pkg.version || '').trim();
const tag = `v${version}`;
const repo = process.env.GITHUB_REPOSITORY || 'CodeMyGame/molecule-updates';
const token = (process.env.GH_TOKEN || process.env.GITHUB_TOKEN || '').trim();

if (!version) {
  console.error('Missing version in package.json');
  process.exit(1);
}
if (!token) {
  console.error('Missing GH_TOKEN / GITHUB_TOKEN environment variable');
  process.exit(1);
}

let targetCommitish = process.env.GITHUB_SHA || '';
try {
  targetCommitish = execSync('git rev-parse HEAD', { cwd: rootDir, encoding: 'utf8' }).trim();
} catch {
  // Fallback to GITHUB_SHA
}

const headers = {
  Authorization: `Bearer ${token}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'molecule-release-workflow',
  'Content-Type': 'application/json',
};

async function githubFetch(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  });
  const text = await res.text();
  let json = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }
  return { status: res.status, ok: res.ok, text, json };
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const maxAttempts = 4;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const listRes = await githubFetch(`https://api.github.com/repos/${repo}/releases?per_page=30`);
      if (!listRes.ok) {
        console.error(
          `[ensure-github-release] Attempt ${attempt}: GET releases returned ${listRes.status}: ${listRes.text || '<empty>'}`
        );
        if (attempt < maxAttempts) {
          await sleep(3000 * attempt);
          continue;
        }
        process.exit(1);
      }

      const releases = Array.isArray(listRes.json) ? listRes.json : [];
      const existing = releases.find((r) => r.tag_name === tag || r.tag_name === version);
      if (existing) {
        console.log(
          `[ensure-github-release] Release ${tag} already exists (id=${existing.id}, draft=${existing.draft}).`
        );
        return;
      }

      const payload = {
        tag_name: tag,
        name: version,
        draft: true,
        prerelease: false,
      };
      if (targetCommitish) {
        payload.target_commitish = targetCommitish;
      }

      const createRes = await githubFetch(`https://api.github.com/repos/${repo}/releases`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (createRes.ok) {
        console.log(
          `[ensure-github-release] Created draft release ${tag} (id=${createRes.json && createRes.json.id}).`
        );
        return;
      }

      // If another runner or retry already created it (422 already_exists), re-check on next pass
      console.error(
        `[ensure-github-release] Attempt ${attempt}: POST release returned ${createRes.status}: ${createRes.text || '<empty>'}`
      );
    } catch (err) {
      console.error(`[ensure-github-release] Attempt ${attempt} threw:`, err);
    }

    if (attempt < maxAttempts) {
      await sleep(3000 * attempt);
    }
  }

  console.error(`[ensure-github-release] Failed to ensure GitHub release for ${tag} after ${maxAttempts} attempts.`);
  process.exit(1);
}

main();
