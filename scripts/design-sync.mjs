#!/usr/bin/env node
// design-sync: sync UI between the UX/UI snapshots repo and this Next.js app.
//
//   node scripts/design-sync.mjs                  status + diff in one go (npm run design)
//   node scripts/design-sync.mjs status           what changed since the last sync
//   node scripts/design-sync.mjs diff             the diff to apply (records the SHA for mark-synced)
//   node scripts/design-sync.mjs guard            fail if a *.container.tsx changed or a data-ui-id went missing
//   node scripts/design-sync.mjs mark-synced [sha|--latest]
//   node scripts/design-sync.mjs back start <ui-id> <slug>
//   node scripts/design-sync.mjs back commit "<summary>" [--push]

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT_DIR = process.cwd();
const CONFIG_PATH = path.join(ROOT_DIR, ".design-sync.json");
const PENDING_PATH = path.join(ROOT_DIR, ".design-sync.pending");
const SKIP_TAG = "[skip-design-sync]";
const CONTRACT_FILE = "ui-contract.json";

// ---------------------------------------------------------------- helpers

function runGit(cwd, args, options = {}) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    ...options,
  }).trimEnd();
}

function tryGit(cwd, args) {
  try {
    return runGit(cwd, args);
  } catch {
    return null;
  }
}

function loadConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    throw new Error(`Missing ${CONFIG_PATH}. Create .design-sync.json first.`);
  }
  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
  // CI can point at a remote clone URL without editing the committed config.
  if (process.env.DESIGN_SYNC_REPO) config.repo = process.env.DESIGN_SYNC_REPO;
  return config;
}

function saveConfig(config) {
  // Never persist a DESIGN_SYNC_REPO override: keep the repo value from disk.
  const onDisk = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
  const out = { ...config, repo: onDisk.repo };
  fs.writeFileSync(CONFIG_PATH, `${JSON.stringify(out, null, 2)}\n`, "utf8");
}

function isRemoteUrl(repo) {
  return /^(https?:\/\/|git@|ssh:\/\/|file:\/\/)/.test(repo);
}

function resolveDesignRepoDir(config) {
  const { repo, branch = "main" } = config;
  if (!repo) throw new Error('".design-sync.json" must specify "repo".');

  if (!isRemoteUrl(repo)) {
    const localPath = path.resolve(ROOT_DIR, repo);
    if (!fs.existsSync(path.join(localPath, ".git"))) {
      throw new Error(`Local UX/UI git repository not found at: ${localPath}`);
    }
    return { repoDir: localPath, targetRef: branch, isLocal: true };
  }

  const cacheDir = path.join(os.tmpdir(), "nextjs-design-sync-cache");
  if (!fs.existsSync(path.join(cacheDir, ".git"))) {
    fs.mkdirSync(cacheDir, { recursive: true });
    runGit(cacheDir, ["clone", "--branch", branch, repo, "."]);
  } else {
    runGit(cacheDir, ["fetch", "origin", branch]);
  }
  return { repoDir: cacheDir, targetRef: `origin/${branch}`, isLocal: false };
}

function getPathspecs(config) {
  const raw = config.snapshotsPath || ".";
  return Array.isArray(raw) ? raw : [raw];
}

// Commits since the last sync, split into designer work and our own backports.
function getRangeCommits(repoDir, from, to, pathspecs) {
  const out = runGit(repoDir, [
    "log",
    "--no-merges",
    "--format=%h%x09%s",
    `${from}..${to}`,
    "--",
    ...pathspecs,
  ]);
  const commits = out
    ? out.split("\n").map((line) => {
        const [sha, ...rest] = line.split("\t");
        const subject = rest.join("\t");
        return { sha, subject, skip: subject.includes(SKIP_TAG) };
      })
    : [];
  return {
    all: commits,
    design: commits.filter((c) => !c.skip),
    backports: commits.filter((c) => c.skip),
  };
}

function readContract(repoDir, ref) {
  const raw = tryGit(repoDir, ["show", `${ref}:${CONTRACT_FILE}`]);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function contractIds(contract) {
  if (!contract) return [];
  return Object.values(contract.files || {}).flat();
}

function readPending() {
  if (!fs.existsSync(PENDING_PATH)) return null;
  return fs.readFileSync(PENDING_PATH, "utf8").trim() || null;
}

// ------------------------------------------------------------ status/diff

function getState(config) {
  const { repoDir, targetRef, isLocal } = resolveDesignRepoDir(config);
  const latestCommit = runGit(repoDir, ["rev-parse", targetRef]);
  const lastSynced = config.lastSyncedCommit;
  const pathspecs = getPathspecs(config);
  const range =
    lastSynced && lastSynced !== latestCommit
      ? getRangeCommits(repoDir, lastSynced, latestCommit, pathspecs)
      : { all: [], design: [], backports: [] };
  return { repoDir, targetRef, isLocal, latestCommit, lastSynced, pathspecs, range };
}

function printCommits(title, commits) {
  if (commits.length === 0) return;
  console.log(title);
  for (const c of commits) console.log(`  ${c.sha} ${c.subject}`);
}

function cmdStatus(config, state = getState(config)) {
  const { latestCommit, lastSynced, range, repoDir, targetRef } = state;

  console.log(`UX/UI Repo        : ${config.repo} (${config.branch || "main"})`);
  console.log(`Last Synced Commit: ${lastSynced || "(none)"}`);
  console.log(`Latest UX/UI HEAD : ${latestCommit}`);

  // Contract ids the UX team declared but nobody mapped to a view yet.
  const unmapped = contractIds(readContract(repoDir, targetRef)).filter(
    (id) => !(config.map || {})[id]
  );
  if (unmapped.length > 0) {
    console.log(
      `Unmapped ui-ids   : ${unmapped.join(", ")}  (add them to "map" in .design-sync.json)`
    );
  }

  if (!lastSynced) {
    console.log('Status            : No baseline. Run "npm run design:mark-synced -- --latest".');
    return "no-baseline";
  }
  if (lastSynced === latestCommit || range.all.length === 0) {
    console.log("Status            : Up to date (no pending design changes)");
    return "up-to-date";
  }
  if (range.design.length === 0) {
    console.log("Status            : Only our own backports are pending (already in Next.js)");
    printCommits("\nBackport commits:", range.backports);
    console.log('\nNothing to apply. Close the loop with: npm run design:mark-synced -- --latest');
    return "backports-only";
  }

  console.log("Status            : Pending design updates");
  printCommits("\nDesign commits to apply:", range.design);
  printCommits("\nBackport commits (already in Next.js, ignore their hunks):", range.backports);
  return "pending";
}

function detectImpactedTargets(repoDir, targetRef, diffText, map = {}) {
  const impacted = new Map();
  const fileLinesCache = new Map();
  let currentFile = null;

  function getFileLines(filePath) {
    if (!fileLinesCache.has(filePath)) {
      const content = tryGit(repoDir, ["show", `${targetRef}:${filePath}`]);
      fileLinesCache.set(filePath, content ? content.split("\n") : []);
    }
    return fileLinesCache.get(filePath);
  }

  function nearestUiId(lines, lineIndex) {
    for (let i = Math.min(lineIndex, lines.length - 1); i >= 0; i--) {
      const m = lines[i].match(/data-ui-id=["']([^"']+)["']/);
      if (m) return m[1];
    }
    return null;
  }

  function mark(uiId) {
    if (uiId && !impacted.has(uiId)) {
      impacted.set(uiId, map[uiId] || "(unmapped: add to .design-sync.json map)");
    }
  }

  let newLine = 0;
  for (const line of diffText.split("\n")) {
    const fileMatch = line.match(/^\+\+\+ b\/(.+)$/);
    if (fileMatch) {
      currentFile = fileMatch[1];
      if (map[currentFile]) impacted.set(currentFile, map[currentFile]);
      continue;
    }
    const hunkMatch = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunkMatch) {
      newLine = Number(hunkMatch[1]);
      continue;
    }
    if (!currentFile || !currentFile.endsWith(".html") || newLine === 0) continue;

    // Attribute each changed line (not the context lines) to its own block,
    // so a hunk spanning several blocks reports all of them.
    if (line.startsWith("+")) {
      mark(nearestUiId(getFileLines(currentFile), newLine - 1));
      newLine++;
    } else if (line.startsWith("-")) {
      mark(nearestUiId(getFileLines(currentFile), newLine - 1));
    } else if (line.startsWith(" ")) {
      newLine++;
    }
  }
  return Array.from(impacted.entries());
}

function cmdDiff(config, state = getState(config)) {
  const { repoDir, targetRef, latestCommit, lastSynced, pathspecs, range } = state;

  if (!lastSynced) {
    throw new Error('No "lastSyncedCommit" yet. Run "npm run design:mark-synced -- --latest" first.');
  }
  if (lastSynced === latestCommit || range.all.length === 0) {
    console.log("No design diff: already synced with latest UX/UI commit.");
    return;
  }
  if (range.design.length === 0) {
    console.log("No design diff: only our own backports are pending.");
    console.log("Close the loop with: npm run design:mark-synced -- --latest");
    return;
  }

  const diff = runGit(repoDir, ["diff", lastSynced, latestCommit, "--", ...pathspecs]);

  console.log(`\n# Design Diff (${lastSynced.slice(0, 7)}..${latestCommit.slice(0, 7)})`);
  const impacted = detectImpactedTargets(repoDir, targetRef, diff, config.map);
  if (impacted.length > 0) {
    console.log("\n## Files to edit");
    for (const [key, target] of impacted) console.log(`- ${key} -> ${target}`);
  }
  if (range.backports.length > 0) {
    console.log(
      `\nNote: ${range.backports.length} backport commit(s) are included in this diff; their changes are already in Next.js.`
    );
  }
  console.log("\n## Diff");
  console.log(diff || "(no file content changes under snapshotsPath)");

  // Remember exactly which commit this diff covers, so mark-synced cannot
  // skip designer commits that land while the sync is in progress.
  fs.writeFileSync(PENDING_PATH, `${latestCommit}\n`, "utf8");
  console.log(
    `\n(Recorded ${latestCommit.slice(0, 7)} in .design-sync.pending: "npm run design:verify" will mark it synced.)`
  );
}

function cmdOverview(config) {
  const state = getState(config);
  const result = cmdStatus(config, state);
  if (result === "pending") cmdDiff(config, state);
}

// ------------------------------------------------------------ mark-synced

function cmdMarkSynced(config, args) {
  const state = getState(config);
  const { repoDir, latestCommit, range } = state;
  const arg = args[0];
  let target;

  if (arg === "--latest") {
    if (range.design.length > 0) {
      printCommits("These design commits have not been applied yet:", range.design);
      throw new Error(
        'Refusing to skip them. Run "npm run design" and sync first (or pass a SHA explicitly).'
      );
    }
    target = latestCommit;
  } else if (arg) {
    target = tryGit(repoDir, ["rev-parse", "--verify", `${arg}^{commit}`]);
    if (!target) throw new Error(`Unknown commit in UX/UI repo: ${arg}`);
  } else {
    target = readPending();
    if (!target) {
      throw new Error(
        'Nothing recorded to mark. Run "npm run design" first, or pass "-- --latest" when only backports are pending.'
      );
    }
  }

  const prev = config.lastSyncedCommit;
  config.lastSyncedCommit = target;
  config.lastSyncedAt = new Date().toISOString();
  saveConfig(config);
  if (fs.existsSync(PENDING_PATH)) fs.rmSync(PENDING_PATH);

  console.log(
    `Updated .design-sync.json: ${prev ? prev.slice(0, 7) : "none"} -> ${target.slice(0, 7)}`
  );
  if (target !== latestCommit) {
    console.log(`(UX/UI HEAD is ${latestCommit.slice(0, 7)}: newer commits remain pending.)`);
  }
}

// ------------------------------------------------------------------ guard

function cmdGuard(config) {
  const changed = [
    ...(tryGit(ROOT_DIR, ["diff", "--name-only", "HEAD"]) || "").split("\n"),
    ...(tryGit(ROOT_DIR, ["ls-files", "--others", "--exclude-standard"]) || "").split("\n"),
  ].filter(Boolean);
  const problems = [];

  for (const file of changed) {
    if (file.endsWith(".container.tsx")) {
      problems.push(`${file} changed: design sync must not touch *.container.tsx`);
    }
  }

  for (const [uiId, target] of Object.entries(config.map || {})) {
    if (!target.endsWith(".tsx")) continue;
    const file = path.join(ROOT_DIR, target);
    if (!fs.existsSync(file)) {
      problems.push(`${target} (mapped from ${uiId}) does not exist`);
      continue;
    }
    const src = fs.readFileSync(file, "utf8");
    if (!new RegExp(`data-ui-id=["']${uiId}["']`).test(src)) {
      problems.push(`${target} lost data-ui-id="${uiId}"`);
    }
  }

  if (problems.length > 0) {
    console.error("design:guard failed:");
    for (const p of problems) console.error(`  - ${p}`);
    console.error(
      "\nIf a container change is intended (not part of a UI sync), commit it separately first."
    );
    process.exit(1);
  }
  console.log(`design:guard OK (${Object.keys(config.map || {}).length} ui-ids checked, no container changes)`);
}

// ------------------------------------------------------------------- back

function requireLocalRepo(config) {
  const { repoDir, isLocal } = resolveDesignRepoDir(config);
  if (!isLocal) {
    throw new Error(
      'Backport needs a local clone of the UX/UI repo. Set "repo" in .design-sync.json to its path (e.g. ../ux-ui-snapshots).'
    );
  }
  return repoDir;
}

function cmdBackStart(config, [uiId, slug]) {
  if (!uiId || !slug) {
    throw new Error("Usage: npm run design:back -- start <ui-id> <short-slug>");
  }
  if (!/^[a-z0-9-]+$/.test(slug)) throw new Error("slug must be kebab-case (a-z, 0-9, -)");
  if (!(config.map || {})[uiId]) {
    throw new Error(`Unknown ui-id "${uiId}". Known: ${Object.keys(config.map || {}).join(", ")}`);
  }

  const repoDir = requireLocalRepo(config);
  const branch = config.branch || "main";
  const dirty = runGit(repoDir, ["status", "--porcelain"]);
  if (dirty) {
    throw new Error(
      `UX/UI repo has uncommitted changes. Ask the UX team to commit or stash them first:\n${dirty}`
    );
  }

  const hasOrigin = Boolean(tryGit(repoDir, ["remote", "get-url", "origin"]));
  if (hasOrigin) runGit(repoDir, ["fetch", "origin", branch]);
  const base = hasOrigin ? `origin/${branch}` : branch;
  const newBranch = `sync/hotfix-${uiId}-${slug}`;
  runGit(repoDir, ["checkout", "-b", newBranch, base]);

  const files = runGit(repoDir, ["grep", "-l", `data-ui-id="${uiId}"`, "--", ...getPathspecs(config)]);
  console.log(`Created ${newBranch} from ${base} in ${repoDir}`);
  console.log(`Edit the data-ui-id="${uiId}" block in: ${files || "(no file contains it?)"}`);
  console.log('Then run: npm run design:back -- commit "<what changed>"');
}

function cmdBackCommit(config, args) {
  const push = args.includes("--push");
  const summary = args.filter((a) => a !== "--push").join(" ").trim();
  if (!summary) throw new Error('Usage: npm run design:back -- commit "<summary>" [--push]');

  const repoDir = requireLocalRepo(config);
  const current = runGit(repoDir, ["branch", "--show-current"]);
  if (!current.startsWith("sync/hotfix-")) {
    throw new Error(`UX/UI repo is on "${current}", not a sync/hotfix-* branch. Run "back start" first.`);
  }
  const uiId = Object.keys(config.map || {})
    .filter((id) => current.startsWith(`sync/hotfix-${id}-`))
    .sort((a, b) => b.length - a.length)[0];
  if (!uiId) throw new Error(`Cannot tell the ui-id from branch "${current}".`);

  if (fs.existsSync(path.join(repoDir, "scripts", "check-contract.mjs"))) {
    execFileSync("node", ["scripts/check-contract.mjs"], { cwd: repoDir, stdio: "inherit" });
  }

  runGit(repoDir, ["add", "--", ...getPathspecs(config)]);
  if (!tryGit(repoDir, ["diff", "--cached", "--name-only"])) {
    throw new Error("No snapshot changes to commit in the UX/UI repo.");
  }
  const nextSha = runGit(ROOT_DIR, ["rev-parse", "--short", "HEAD"]);
  const message = `sync(${uiId}): ${summary} from nextjs@${nextSha} ${SKIP_TAG}`;
  runGit(repoDir, ["commit", "-m", message]);
  const sha = runGit(repoDir, ["rev-parse", "--short", "HEAD"]);
  console.log(`Committed ${sha} on ${current}: ${message}`);

  const hasOrigin = Boolean(tryGit(repoDir, ["remote", "get-url", "origin"]));
  if (push && hasOrigin) {
    runGit(repoDir, ["push", "-u", "origin", current]);
    console.log(`Pushed ${current} to origin. Ask the UX team to review it ("รีวิว hotfix จาก dev").`);
  } else if (hasOrigin) {
    console.log(`Not pushed. To push: git -C ${repoDir} push -u origin ${current}`);
  } else {
    console.log("No origin remote: the branch stays local.");
  }
  console.log(
    'After the UX team merges it, run "npm run design" here: it will show backports-only, then "npm run design:mark-synced -- --latest".'
  );
}

// ------------------------------------------------------------------- main

const [command = "overview", ...args] = process.argv.slice(2);
const USAGE =
  "Usage: node scripts/design-sync.mjs [overview|status|diff|guard|mark-synced [sha|--latest]|back start <ui-id> <slug>|back commit <summary> [--push]]";

try {
  const config = loadConfig();
  switch (command) {
    case "overview":
      cmdOverview(config);
      break;
    case "status":
      cmdStatus(config);
      break;
    case "diff":
      cmdDiff(config);
      break;
    case "guard":
      cmdGuard(config);
      break;
    case "mark-synced":
      cmdMarkSynced(config, args);
      break;
    case "back":
      if (args[0] === "start") cmdBackStart(config, args.slice(1));
      else if (args[0] === "commit") cmdBackCommit(config, args.slice(1));
      else throw new Error(USAGE);
      break;
    default:
      console.error(USAGE);
      process.exit(1);
  }
} catch (error) {
  console.error(`[design-sync] Error: ${error.message}`);
  process.exit(1);
}
