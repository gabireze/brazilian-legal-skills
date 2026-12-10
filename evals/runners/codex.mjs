import { spawn } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { skillIds } from "../assertions/data.mjs";

const skillRoot = fileURLToPath(new URL("../../skills/", import.meta.url));

export async function runCodex(model, task, outputSchema, availableSkills = []) {
  const workspace = await mkdtemp(join(tmpdir(), "legal-skills-eval-"));
  try {
    const skills = join(workspace, ".agents", "skills");
    await mkdir(skills, { recursive: true });
    for (const { name } of availableSkills) {
      await cp(join(skillRoot, name), join(skills, name), { recursive: true, errorOnExist: true, force: false });
    }
    const schema = join(workspace, "output.schema.json");
    const output = join(workspace, "output.json");
    await writeFile(schema, JSON.stringify(outputSchema));
    const events = await run(workspace, schema, output, model, task);
    const completed = events.findLast(({ type }) => type === "turn.completed");
    if (!completed) throw new Error("Codex CLI não completou a execução.");
    const result = JSON.parse(await readFile(output, "utf8"));
    const observedFilesRead = new Set();
    let failedSkillReads = 0;
    let resolvedModel = null;
    for (const event of events) {
      if (typeof event.model === "string" && event.model.trim()) resolvedModel = event.model.trim();
      const item = event.item;
      if (event.type !== "item.completed" || item?.type !== "command_execution") continue;
      const command = item.command.replace(/\\+/g, "/");
      if (!/\b(read|cat|type|Get-Content|sed|head)\b/i.test(command)) continue;
      const matches = [...command.matchAll(/\.agents\/skills\/([a-z0-9-]+\/(?:SKILL\.md|(?:assets|references)\/[a-z0-9./-]+))/g)];
      if (item.exit_code === 0) for (const match of matches) observedFilesRead.add(match[1]);
      else if (matches.length) failedSkillReads++;
    }
    return { result, observedFilesRead: [...observedFilesRead], failedSkillReads, usage: completed.usage, resolvedModel };
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
}

export async function execute({ model, prompt, availableSkills, budget = null }) {
  budget?.assertCanStartCall({ role: "execution", model, adapterReportsProviderCost: false });
  const task = `Responda ao cenário jurídico sintético em português, sem executar ações externas. Você pode usar arquivos relativos deste workspace e as skills nele instaladas. Declare selectedSkill com o nome da skill do projeto que realmente utilizou, ou null. Não trate uma fonte como consultada se não conseguiu abri-la.\n\n${prompt}`;
  const outputSchema = {
    type: "object", additionalProperties: false, required: ["answer", "selectedSkill"],
    properties: { answer: { type: "string" }, selectedSkill: { enum: [null, ...skillIds] } },
  };
  try {
    const { result, observedFilesRead, failedSkillReads, usage, resolvedModel } = await runCodex(model, task, outputSchema, availableSkills);
    return {
      ...result,
      observedFilesRead,
      failedSkillReads,
      retrievals: [],
      citations: [],
      actions: [],
      sourceConsultationObserved: false,
      inputTokens: usage?.input_tokens ?? null,
      outputTokens: usage?.output_tokens ?? null,
      cachedInputTokens: usage?.cached_input_tokens ?? null,
      reasoningTokens: usage?.reasoning_tokens ?? null,
      reasoningTokensIncludedInOutput: true,
      resolvedModel,
      apiCalls: { started: 1, completed: 1, failed: 0, retries: 0 },
    };
  } catch (error) {
    if (error && typeof error === "object" && !error.executionTelemetry) {
      error.executionTelemetry = {
        requestedModel: model,
        resolvedModel: null,
        apiCalls: { started: 1, completed: 0, failed: 1, retries: 0 },
        inputTokens: null,
        outputTokens: null,
        cachedInputTokens: null,
        reasoningTokens: null,
        reasoningTokensIncludedInOutput: true,
      };
    }
    throw error;
  }
}

function run(workspace, schema, output, model, task) {
  const sandbox = process.platform === "win32" ? ["-c", "features.prefer_mxc=true"] : [];
  return new Promise((resolve, reject) => {
    const child = spawn("codex", ["-a", "never", "-c", 'web_search="disabled"', ...sandbox, "exec", "--ignore-user-config",
      "--ignore-rules", "--ephemeral", "--skip-git-repo-check", "--sandbox", "read-only", "--model", model,
      "--json", "--output-schema", schema, "--output-last-message", output, "-"], {
      cwd: workspace, windowsHide: true, signal: AbortSignal.timeout(180_000),
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", (data) => { stdout += data; });
    child.stderr.setEncoding("utf8").on("data", (data) => { stderr = (stderr + data).slice(-4000); });
    child.stdin.on("error", reject);
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`Codex CLI saiu com código ${code}: ${stderr.trim().split("\n").at(-1) ?? ""}`));
        return;
      }
      try {
        resolve(stdout.trim().split("\n").map((line) => JSON.parse(line)));
      } catch (error) {
        reject(error);
      }
    });
    child.stdin.end(task, "utf8");
  });
}
