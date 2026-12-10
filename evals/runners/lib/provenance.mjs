import { createHash, randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, relative, resolve } from "node:path";
import { sha256Json } from "./budget.mjs";

function hashFileBytes(filePath) {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
}

function collectReadableSkillFiles(skillDir, currentDir = skillDir, prefix = "") {
  const results = [];
  const entries = readdirSync(currentDir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const full = join(currentDir, entry.name);
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (prefix === "" && !["assets", "references"].includes(entry.name)) continue;
      results.push(...collectReadableSkillFiles(skillDir, full, rel));
    } else if (entry.isFile()) {
      if (rel === "SKILL.md" || /^(?:assets|references)\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.(?:json|md)$/.test(rel)) {
        results.push({ rel, full });
      }
    }
  }
  return results;
}

export function buildSkillsManifest(rootPath, skillIds) {
  const skills = {};
  for (const skillId of [...skillIds].sort()) {
    const skillDir = join(rootPath, "skills", skillId);
    const files = {};
    for (const { rel, full } of collectReadableSkillFiles(skillDir)) {
      files[rel] = hashFileBytes(full);
    }
    skills[skillId] = {
      fileCount: Object.keys(files).length,
      sha256: sha256Json(files),
      files,
    };
  }
  return {
    sha256: sha256Json(skills),
    skills,
  };
}

export function buildDatasetHashes(selectedCases) {
  const scenarios = selectedCases.map(({ id, number, skill, difficulty, title, input }) => ({
    id, number, skill, difficulty, title, input,
  }));
  const rubrics = selectedCases.map(({ id, expected, evaluation }) => ({
    id, expected, evaluation,
  }));
  return {
    datasetSha256: sha256Json(scenarios),
    rubricSha256: sha256Json(rubrics),
  };
}

export function buildComponentsManifest(rootPath, adapterPath, judgePath = null) {
  const coreRelativeFiles = [
    "evals/runners/compare.mjs",
    "evals/runners/paired-summary.mjs",
    "evals/runners/lib/retry.mjs",
    "evals/runners/lib/budget.mjs",
    "evals/runners/lib/provenance.mjs",
    "evals/runners/lib/checkpoint.mjs",
    "evals/assertions/data.mjs",
    "evals/assertions/evidence.mjs",
  ];
  const files = {};
  for (const rel of coreRelativeFiles) {
    const full = join(rootPath, rel);
    if (existsSync(full)) files[rel] = hashFileBytes(full);
  }
  const resolvedAdapter = resolve(adapterPath);
  const adapterSha256 = hashFileBytes(resolvedAdapter);
  const adapterRel = relative(rootPath, resolvedAdapter).replaceAll("\\", "/");
  files[adapterRel.startsWith("..") ? `external:adapter` : adapterRel] = adapterSha256;

  let judgeSha256 = null;
  if (judgePath) {
    const resolvedJudge = resolve(judgePath);
    judgeSha256 = hashFileBytes(resolvedJudge);
    const judgeRel = relative(rootPath, resolvedJudge).replaceAll("\\", "/");
    files[judgeRel.startsWith("..") ? `external:judge` : judgeRel] = judgeSha256;
  }
  return {
    runnerSha256: sha256Json(files),
    adapterSha256,
    judgeSha256,
    files,
  };
}

export function readDependencyVersions(rootPath) {
  const pkgPath = join(rootPath, "package.json");
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  const declared = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
  const lockPath = join(rootPath, "package-lock.json");
  let lockPackages = null;
  if (existsSync(lockPath)) {
    try {
      lockPackages = JSON.parse(readFileSync(lockPath, "utf8")).packages ?? null;
    } catch {
      lockPackages = null;
    }
  }
  const resolved = {};
  for (const name of Object.keys(declared).sort()) {
    const locked = lockPackages?.[`node_modules/${name}`]?.version;
    resolved[name] = locked ?? declared[name];
  }
  return {
    packageVersion: pkg.version,
    engines: pkg.engines ?? null,
    dependencies: resolved,
  };
}

export function readGitState(rootPath) {
  const git = (...args) => {
    const run = spawnSync("git", args, { cwd: rootPath, encoding: "utf8", windowsHide: true });
    return run.status === 0 ? run.stdout.trim() : null;
  };
  const commit = git("rev-parse", "HEAD");
  const status = commit ? git("status", "--porcelain") : null;
  return {
    commit,
    dirty: status == null ? null : Boolean(status),
  };
}

export function buildProvenance({
  rootPath,
  skillIds,
  selectedCases,
  adapterPath,
  judgePath = null,
  adapterConfig = null,
  judgeConfig = null,
  requestedModel,
  requestedJudgeModel = null,
  repetitions,
  filters,
  webSearchRequested,
  failOnCritical,
  requireClean = false,
  limits = {},
  pricingPolicy = null,
  runId = randomUUID(),
  startedAt = new Date().toISOString(),
}) {
  const gitState = readGitState(rootPath);
  if (requireClean && gitState.dirty !== false) {
    throw new Error("--require-clean exige uma working tree Git limpa e identificável (sem alterações locais pendentes).");
  }
  const deps = readDependencyVersions(rootPath);
  const { datasetSha256, rubricSha256 } = buildDatasetHashes(selectedCases);
  const skillsManifest = buildSkillsManifest(rootPath, skillIds);
  const components = buildComponentsManifest(rootPath, adapterPath, judgePath);

  const compatibilityScope = {
    caseIds: selectedCases.map((row) => row.id),
    datasetSha256,
    rubricSha256,
    skillsManifestSha256: skillsManifest.sha256,
    adapterSha256: components.adapterSha256,
    judgeSha256: components.judgeSha256,
    requestedModel,
    requestedJudgeModel,
    webSearchRequested: Boolean(webSearchRequested),
    repetitions,
  };
  const compatibilityFingerprint = sha256Json(compatibilityScope);

  return {
    runId,
    skillVersion: deps.packageVersion,
    commit: gitState.commit,
    dirty: gitState.dirty,
    requireClean: Boolean(requireClean),
    startedAt,
    finishedAt: null,
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    runtime: {
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      engines: deps.engines,
      dependencies: deps.dependencies,
    },
    adapter: adapterPath,
    judge: judgePath,
    requestedModel,
    judgeModel: requestedJudgeModel,
    observedModels: {
      execution: [],
      judge: [],
    },
    webSearchRequested: Boolean(webSearchRequested),
    config: {
      repetitions,
      failOnCritical: Boolean(failOnCritical),
      filters,
      adapterConfig: adapterConfig ?? null,
      judgeConfig: judgeConfig ?? null,
      limits: {
        maxApiCalls: limits.maxApiCalls ?? null,
        maxTokens: limits.maxTokens ?? null,
        maxBudgetUsd: limits.maxBudgetUsd ?? null,
        allowEstimatedBudget: Boolean(limits.allowEstimatedBudget),
      },
      pricingPolicy: pricingPolicy
        ? {
          policyId: pricingPolicy.policyId,
          currency: pricingPolicy.currency,
          sha256: pricingPolicy.sha256,
          coveredModels: Object.keys(pricingPolicy.models).sort(),
        }
        : null,
    },
    hashes: {
      datasetSha256,
      rubricSha256,
      skillsManifestSha256: skillsManifest.sha256,
      runnerSha256: components.runnerSha256,
      adapterSha256: components.adapterSha256,
      judgeSha256: components.judgeSha256,
      compatibilityFingerprint,
    },
    skillsManifest: skillsManifest.skills,
    componentHashes: components.files,
    compatibilityScope,
  };
}
