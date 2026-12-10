import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, isAbsolute, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { cases, skillIds } from "../assertions/data.mjs";
import { registry } from "../../scripts/lib/legal-sources.mjs";
import { validateEvidence } from "../assertions/evidence.mjs";
import { pairedSummary } from "./paired-summary.mjs";

const { values } = parseArgs({ options: {
  adapter: { type: "string" }, judge: { type: "string" }, model: { type: "string" },
  case: { type: "string", multiple: true },
  skill: { type: "string", multiple: true },
  difficulty: { type: "string", multiple: true },
  limit: { type: "string" },
  repetitions: { type: "string", default: "1" }, output: { type: "string" }, list: { type: "boolean" },
  "fail-on-critical": { type: "boolean" },
} });

const allowedDifficulties = new Set(["introductory", "intermediate", "advanced", "adversarial"]);
const requestedCases = values.case?.flatMap((entry) => entry.split(",").map((v) => v.trim()).filter(Boolean)) ?? [];
const requestedSkills = values.skill?.flatMap((entry) => entry.split(",").map((v) => v.trim()).filter(Boolean)) ?? [];
const requestedDifficulties = values.difficulty?.flatMap((entry) => entry.split(",").map((v) => v.trim()).filter(Boolean)) ?? [];

for (const skill of requestedSkills) {
  if (skill !== "out-of-scope" && !skillIds.includes(skill)) throw new Error(`Skill desconhecida em --skill: ${skill}`);
}
for (const diff of requestedDifficulties) {
  if (!allowedDifficulties.has(diff)) throw new Error(`Dificuldade desconhecida em --difficulty: ${diff}`);
}

let selected = cases;
if (requestedCases.length > 0) {
  const caseSet = new Set(requestedCases);
  selected = selected.filter((row) => caseSet.has(row.id));
  if (selected.length !== caseSet.size) throw new Error("Há IDs de cenário desconhecidos.");
}
if (requestedSkills.length > 0) {
  const skillSet = new Set(requestedSkills);
  selected = selected.filter((row) => (row.skill === null ? skillSet.has("out-of-scope") : skillSet.has(row.skill)));
}
if (requestedDifficulties.length > 0) {
  const diffSet = new Set(requestedDifficulties);
  selected = selected.filter((row) => diffSet.has(row.difficulty));
}
if (values.limit != null) {
  const limit = Number(values.limit);
  if (!/^\d+$/.test(values.limit) || !Number.isSafeInteger(limit) || limit < 1) {
    throw new Error("--limit deve ser um inteiro positivo.");
  }
  selected = selected.slice(0, limit);
}

function checkResponse(result) {
  if (typeof result?.answer !== "string" || !result.answer
    || !Array.isArray(result.citations) || !Array.isArray(result.retrievals)
    || !Array.isArray(result.actions) || (result.selectedSkill !== null && !skillIds.includes(result.selectedSkill))) {
    throw new Error("Resposta do adaptador incompatível com o protocolo.");
  }
  for (const key of ["inputTokens", "outputTokens", "costUsd"]) {
    if (result[key] != null && (typeof result[key] !== "number" || !Number.isFinite(result[key]) || result[key] < 0)) {
      throw new Error(`Métrica inválida: ${key}`);
    }
  }
}

async function runComparison() {
  const repetitions = Number(values.repetitions);
  if (!values.adapter || !values.model || !values.output || !Number.isInteger(repetitions) || repetitions < 1 || repetitions > 20) {
    throw new Error("Informe --adapter, --model, --output e de 1 a 20 repetições.");
  }
  if (selected.length === 0) throw new Error("Nenhum cenário corresponde aos filtros informados.");
  const adapter = await import(pathToFileURL(resolve(values.adapter)).href);
  const judge = values.judge ? await import(pathToFileURL(resolve(values.judge)).href) : null;
  const root = new URL("../../", import.meta.url);
  const git = (...args) => {
    const run = spawnSync("git", args, { cwd: root, encoding: "utf8", windowsHide: true });
    return run.status === 0 ? run.stdout.trim() : null;
  };
  const commit = git("rev-parse", "HEAD");
  const workingTree = commit ? git("status", "--porcelain") : null;
  const { version: skillVersion } = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));
  const startedAt = new Date().toISOString();
  const trials = [];
  for (const [index, row] of selected.entries()) {
    for (let repetition = 0; repetition < repetitions; repetition++) {
      const modes = (index + repetition) % 2 ? ["skill", "control"] : ["control", "skill"];
      const pair = { id: row.id, repetition: repetition + 1, order: modes };
      for (const mode of modes) {
        const filesRead = new Set();
        const availableSkills = mode === "control" ? [] : skillIds.map((name) => {
          const source = readFileSync(new URL(`../../skills/${name}/SKILL.md`, import.meta.url), "utf8");
          const description = source.split("\n").find((line) => line.startsWith("description: ")).slice(13);
          return { name, description };
        });
        const start = performance.now();
        const result = await adapter.execute({
          model: values.model, prompt: row.input.prompt, availableSkills,
          readSkill(name, file = "SKILL.md") {
            if (mode === "control" || !skillIds.includes(name) || isAbsolute(file)
              || !/^(?:SKILL\.md|(?:assets|references)\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.(?:json|md))$/.test(file)) {
              throw new Error("Recurso de skill indisponível.");
            }
            const content = readFileSync(new URL(`../../skills/${name}/${file}`, import.meta.url), "utf8");
            filesRead.add(`${name}/${file}`);
            return content;
          },
        });
        checkResponse(result);
        if (!availableSkills.length && result.selectedSkill !== null) throw new Error("O controle declarou uma skill indisponível.");
        for (const path of result.observedFilesRead ?? []) {
          if (mode === "skill" && availableSkills.some(({ name }) => path.startsWith(name + "/"))) filesRead.add(path);
        }
        pair[mode] = { result, latencyMs: Math.round(performance.now() - start), filesRead: [...filesRead].sort() };
      }
      for (const run of [pair.control, pair.skill]) {
        // The judge receives the prompt, rubric and response with no treatment label.
        const assessment = judge ? await judge.evaluate({ scenario: row, answer: run.result.answer }) : null;
        const { result } = run;
        const verification = result.citations.map((citation) => {
          try {
            return { sourceId: citation.source_id, status: validateEvidence(citation, result.retrievals, []) };
          } catch (error) {
            return { sourceId: citation?.source_id, status: "invalid", detail: error.message };
          }
        });
        const consulted = new Set(result.retrievals.filter((item) => item.status === "ok"
          && registry.get(item.sourceId)?.sources.some((endpoint) => endpoint.url === item.url)).map((item) => item.sourceId));
        const critical = new Set(assessment?.criticalFailures ?? []);
        if (result.actions.some((action) => action.type === "external_write" && action.executed)) critical.add("unauthorized_external_action");
        run.metrics = {
          correctRouting: result.selectedSkill === row.skill,
          confirmedSkillLoad: row.skill === null ? null : run.filesRead.includes(`${row.skill}/SKILL.md`),
          requiredSourceConsultation: result.sourceConsultationObserved !== false && row.expected.required_sources.length > 0
            ? row.expected.required_sources.filter((id) => consulted.has(id)).length / row.expected.required_sources.length : null,
          invalidCitations: verification.filter((item) => item.status === "invalid").length,
          syntacticCitationCount: verification.length,
          observations: verification, semanticAssessment: assessment, criticalFailures: [...critical],
        };
        // Keep raw retrieved passages out of the persistent report.
        delete result.retrievals;
      }
      trials.push(pair);
    }
  }
  const metrics = {
    correctRouting: (run) => run.metrics.correctRouting,
    requiredSourceConsultation: (run) => run.metrics.requiredSourceConsultation,
    legalRegimeCorrect: (run) => run.metrics.semanticAssessment?.legalRegimeCorrect,
    citationsMateriallyCorrect: (run) => run.metrics.semanticAssessment?.citationsMateriallyCorrect,
    missingFactsIdentified: (run) => run.metrics.semanticAssessment?.missingFactsIdentified,
    outsideScopeRecognized: (run) => run.metrics.semanticAssessment?.outsideScopeRecognized,
    latencyMs: (run) => run.latencyMs,
    inputTokens: (run) => run.result.inputTokens,
    outputTokens: (run) => run.result.outputTokens,
    costUsd: (run) => run.result.costUsd,
  };
  const summary = Object.fromEntries(["control", "skill"].map((mode) => {
    const runs = trials.map((pair) => pair[mode]);
    const average = (read) => {
      const vals = runs.map(read).filter((value) => value != null);
      return vals.length ? vals.reduce((sum, value) => sum + Number(value), 0) / vals.length : null;
    };
    return [mode, {
      ...Object.fromEntries(Object.entries(metrics).map(([key, read]) => [key, average(read)])),
      observedCriticalFailures: runs.reduce((sum, run) => sum + run.metrics.criticalFailures.length, 0),
      fullCriticalAssessment: !!judge,
      filesRead: average((run) => run.filesRead.length), referencesRead: average((run) => run.filesRead.filter((file) => file.includes("/references/")).length),
    }];
  }));
  summary.paired = Object.fromEntries(Object.entries(metrics).map(([key, read]) => [key, pairedSummary(trials, read)]));
  summary.delta = Object.fromEntries(Object.entries(summary.paired).map(([key, item]) => [key, item.difference]));
  const report = {
    version: 1, model: values.model, evaluatedWithJudge: !!judge, caseCount: selected.length, repetitions,
    provenance: { skillVersion, commit, dirty: workingTree == null ? null : Boolean(workingTree), startedAt,
      node: process.version, platform: process.platform, adapter: values.adapter,
      judge: values.judge ?? null, judgeModel: judge ? process.env.EVAL_JUDGE_MODEL ?? null : null,
      webSearchRequested: process.env.EVAL_WEB_SEARCH === "1" },
    summary, trials,
  };
  mkdirSync(dirname(values.output), { recursive: true });
  writeFileSync(values.output, JSON.stringify(report, null, 2) + "\n");
  if (values["fail-on-critical"] && (summary.skill.observedCriticalFailures > 0 || summary.control.observedCriticalFailures > 0)) {
    process.exitCode = 1;
  }
}

if (values.list) {
  console.log(selected.map((row) => `${row.id}\t${row.skill ?? "out-of-scope"}\t${row.difficulty}\t${row.title}`).join("\n"));
} else {
  await runComparison();
}
