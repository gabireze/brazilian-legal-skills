import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { extractLinks, headings, localTarget } from "./lib/markdown.mjs";
import { parseDocument } from "yaml";

const root = fileURLToPath(new URL("../", import.meta.url));
const skillsRoot = join(root, "skills");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const { values } = parseArgs({ options: { json: { type: "boolean" }, package: { type: "string" } } });
const context = {};
const failures = [];
let localLinks = 0;
let checkedAnchors = 0;

const portableDescriptionLimit = 200; // Limite documentado para upload no Claude web.
const allowedFields = new Set([
  "name", "description", "license", "compatibility", "metadata", "allowed-tools",
]);
const headingCache = new Map();

function fail(file, message) {
  failures.push(`${relative(root, file)}: ${message}`);
}

function readYaml(source, file) {
  const document = parseDocument(source);
  if (document.errors.length > 0) {
    for (const error of document.errors) fail(file, error.message);
    return {};
  }
  const value = document.toJSON();
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail(file, "era esperado um objeto YAML");
    return {};
  }
  return value;
}

function walk(directory, predicate = (p) => p.endsWith(".md")) {
  const entries = readdirSync(directory, { withFileTypes: true });
  return entries.flatMap((entry) => {
    if (entry.name.startsWith(".") || entry.name === "node_modules" || entry.name === "dist") return [];
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return walk(path, predicate);
    return entry.isFile() && predicate(path) ? [path] : [];
  });
}

function containedIn(directory, path) {
  const remainder = relative(directory, path);
  return remainder !== ".." && !remainder.startsWith(`..${sep}`) && !isAbsolute(remainder);
}

function getHeadingSlugs(file) {
  if (!headingCache.has(file)) headingCache.set(file, headings(readFileSync(file, "utf8")));
  return headingCache.get(file);
}

function checkLinks(file, text, scope) {
  for (const target of extractLinks(text)) {
    try {
      const link = localTarget(target);
      if (!link) continue;
      const path = link.path ? resolve(dirname(file), link.path) : file;
      if (link.path) localLinks++;
      if (!containedIn(scope, path)) throw new Error("link sai da pasta distribuída");
      if (!existsSync(path)) throw new Error("destino inexistente");
      if (!containedIn(realpathSync(scope), realpathSync(path))) throw new Error("destino real fora da pasta distribuída");
      if (link.anchor && path.endsWith(".md") && statSync(path).isFile()) {
        checkedAnchors++;
        if (!getHeadingSlugs(path).has(link.anchor)) throw new Error("âncora inexistente");
      }
    } catch (error) {
      fail(file, `${error.message}: ${target}`);
    }
  }
}

function checkReachability(directory) {
  const allMarkdown = walk(directory);
  const visited = new Set();
  const queue = [join(directory, "SKILL.md")];

  while (queue.length > 0) {
    const current = queue.shift();
    if (visited.has(current) || !existsSync(current)) continue;
    visited.add(current);

    for (const target of extractLinks(readFileSync(current, "utf8"))) {
      try {
        const link = localTarget(target);
        if (!link?.path) continue;
        const resolved = resolve(dirname(current), link.path);
        if (containedIn(directory, resolved) && resolved.endsWith(".md") && existsSync(resolved)
          && containedIn(realpathSync(directory), realpathSync(resolved)) && statSync(resolved).isFile()
          && !visited.has(resolved)) queue.push(resolved);
      } catch {
        // checkLinks reports malformed destinations with the source path.
      }
    }
  }

  for (const file of allMarkdown) {
    if (!visited.has(file)) {
      fail(file, "arquivo Markdown órfão (não referenciado a partir de SKILL.md)");
    }
  }
}

function validateSkill(directory) {
  const name = basename(directory);
  const path = join(directory, "SKILL.md");
  if (!existsSync(path)) {
    fail(path, "arquivo de entrada ausente");
    return;
  }

  const source = readFileSync(path, "utf8");
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source);
  if (frontmatter === null) {
    fail(path, "frontmatter YAML ausente ou inválido");
    return;
  }

  const fields = readYaml(frontmatter[1], path);
  for (const key of Object.keys(fields)) {
    if (!allowedFields.has(key)) fail(path, `campo não reconhecido: ${key}`);
  }

  if (fields.name !== name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) || name.length > 64) {
    fail(path, "name deve coincidir com a pasta e usar de 1 a 64 letras minúsculas, dígitos ou hífens válidos");
  }
  if (typeof fields.description !== "string" || !fields.description.trim() || [...fields.description].length > portableDescriptionLimit) {
    fail(path, `description precisa ter conteúdo e até ${portableDescriptionLimit} caracteres para upload no Claude web`);
  }
  for (const field of ["license", "compatibility", "allowed-tools"]) {
    if (Object.hasOwn(fields, field) && (typeof fields[field] !== "string" || !fields[field].trim())) {
      fail(path, `${field} deve ser texto não vazio`);
    }
  }
  if (fields.compatibility?.length > 500) fail(path, "compatibility excede 500 caracteres");
  if (Object.hasOwn(fields, "metadata") && (!fields.metadata || typeof fields.metadata !== "object" ||
    Array.isArray(fields.metadata) || Object.values(fields.metadata).some((value) => typeof value !== "string"))) {
    fail(path, "metadata deve ser um mapa de valores de texto");
  }
  if (fields.metadata?.version !== pkg.version) {
    fail(path, `metadata.version (${fields.metadata?.version ?? "ausente"}) diverge de package.json (${pkg.version})`);
  }
  if (source.trimEnd().split(/\r?\n/).length > 500) fail(path, "SKILL.md excede 500 linhas");

  const uiPath = join(directory, "agents", "openai.yaml");
  if (!existsSync(uiPath)) {
    fail(uiPath, "metadados de interface ausentes");
    return;
  }
  const ui = readYaml(readFileSync(uiPath, "utf8"), uiPath);
  const { display_name, short_description, default_prompt } = ui.interface ?? {};
  const shortLen = typeof short_description === "string" ? [...short_description].length : 0;
  if (typeof display_name !== "string" || !display_name.trim()) fail(uiPath, "display_name ausente");
  if (typeof short_description !== "string" || shortLen < 25 || shortLen > 64) {
    fail(uiPath, "short_description deve ter entre 25 e 64 caracteres");
  }
  if (typeof default_prompt !== "string" || !default_prompt.split(/\s+/).includes(`$${name}`)) {
    fail(uiPath, `default_prompt deve invocar $${name}`);
  }
  if (typeof ui.policy?.allow_implicit_invocation !== "boolean") {
    fail(uiPath, "policy.allow_implicit_invocation deve ser booleano");
  }

  checkReachability(directory);
}

function checkTree(directory, top = true) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isSymbolicLink()) {
      fail(path, "symlink não permitido");
    } else if (entry.isDirectory() && (!top || ["references", "assets", "agents"].includes(entry.name))) {
      checkTree(path, false);
    } else if (!(entry.isFile() && (top ? entry.name === "SKILL.md" : /\.(md|json|ya?ml|txt)$/.test(entry.name)))) {
      fail(path, "entrada inesperada na skill");
    }
  }
}

const directories = readdirSync(skillsRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => join(skillsRoot, entry.name));
if (directories.length === 0) fail(skillsRoot, "nenhuma skill encontrada");
if (values.package) {
  const scope = resolve(values.package);
  for (const file of walk(scope)) checkLinks(file, readFileSync(file, "utf8"), scope);
  checkReachability(scope);
} else {
  for (const entry of readdirSync(skillsRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) fail(join(skillsRoot, entry.name), "pasta regular de skill esperada");
  }
  for (const directory of directories) {
    checkTree(directory);
    if (failures.length === 0) validateSkill(directory);
  }

for (const file of walk(root)) {
  const text = readFileSync(file, "utf8");
  if (text.includes("\r\n")) fail(file, "quebra de linha CRLF encontrada; use LF");
  const skill = directories.find((directory) => containedIn(directory, file));
  checkLinks(file, text, skill ?? root);
  if (skill) context[relative(root, file).replaceAll("\\", "/")] = {
    bytes: Buffer.byteLength(text), estimatedTokens: Math.ceil(Buffer.byteLength(text) / 4),
  };
}

for (const codeFile of walk(root, (p) => /\.(mjs|py|ya?ml|json)$/.test(p))) {
  if (readFileSync(codeFile, "utf8").includes("\r\n")) {
    fail(codeFile, "quebra de linha CRLF encontrada; use LF");
  }
}

}

if (values.json) console.log(JSON.stringify({ skills: directories.length, localLinks, checkedAnchors, context, failures }, null, 2));
if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else if (!values.json && !values.package) {
  console.log(`${directories.length} skills, ${localLinks} referências locais e ${checkedAnchors} âncoras verificadas.`);
}
