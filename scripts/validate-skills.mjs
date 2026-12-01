import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import MarkdownIt from "markdown-it";
import { parseDocument } from "yaml";

const root = fileURLToPath(new URL("../", import.meta.url));
const skillsRoot = join(root, "skills");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const markdown = new MarkdownIt();
markdown.validateLink = () => true;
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

function slugifyHeading(text) {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s+/g, "-");
}

function getHeadingSlugs(file) {
  if (headingCache.has(file)) return headingCache.get(file);
  const text = readFileSync(file, "utf8").replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, "");
  const tokens = markdown.parse(text, {});
  const counts = new Map();
  const slugs = new Set();

  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].type === "heading_open" && tokens[i + 1]?.type === "inline") {
      const base = slugifyHeading(tokens[i + 1].content);
      const count = counts.get(base) ?? 0;
      counts.set(base, count + 1);
      slugs.add(count === 0 ? base : `${base}-${count}`);
    }
  }
  headingCache.set(file, slugs);
  return slugs;
}

function extractRelativeLinks(text) {
  const targets = [];
  for (const token of markdown.parse(text, {})) {
    for (const child of token.children ?? []) {
      const attribute = child.type === "image" ? "src" : child.type === "link_open" ? "href" : null;
      if (attribute === null) continue;
      const target = child.attrGet(attribute);
      if (target) targets.push(target);
    }
  }
  return targets;
}

function checkLinks(file, text, scope) {
  for (const target of extractRelativeLinks(text)) {
    if (/^(https?:|mailto:)/i.test(target)) continue;

    if (target.startsWith("#")) {
      const anchor = decodeURIComponent(target.slice(1)).toLowerCase();
      checkedAnchors++;
      if (!getHeadingSlugs(file).has(anchor)) {
        fail(file, `âncora interna inexistente: ${target}`);
      }
      continue;
    }

    if (/^(\w+:|[/\\])/.test(target)) {
      fail(file, `destino precisa ser relativo ou web: ${target}`);
      continue;
    }

    const [rawPath, rawFragment] = target.split("#", 2);
    const cleanPath = decodeURIComponent(rawPath.split("?", 1)[0]);
    const path = resolve(dirname(file), cleanPath);
    localLinks++;

    if (!containedIn(scope, path)) {
      fail(file, `link sai da pasta distribuída: ${target}`);
    } else if (!existsSync(path)) {
      fail(file, `destino inexistente: ${target}`);
    } else if (rawFragment && path.endsWith(".md")) {
      const anchor = decodeURIComponent(rawFragment).toLowerCase();
      checkedAnchors++;
      if (!getHeadingSlugs(path).has(anchor)) {
        fail(file, `âncora inexistente em destino relativo: ${target}`);
      }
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

    for (const target of extractRelativeLinks(readFileSync(current, "utf8"))) {
      if (!target || target.startsWith("#") || /^(https?:|mailto:|\w+:|[/\\])/i.test(target)) continue;
      const resolved = resolve(dirname(current), decodeURIComponent(target.split(/[?#]/, 1)[0]));
      if (containedIn(directory, resolved) && resolved.endsWith(".md") && !visited.has(resolved)) {
        queue.push(resolved);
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

const directories = readdirSync(skillsRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => join(skillsRoot, entry.name));
if (directories.length === 0) fail(skillsRoot, "nenhuma skill encontrada");
for (const directory of directories) validateSkill(directory);

for (const file of walk(root)) {
  const text = readFileSync(file, "utf8");
  if (text.includes("\r\n")) fail(file, "quebra de linha CRLF encontrada; use LF");
  const skill = directories.find((directory) => containedIn(directory, file));
  checkLinks(file, text, skill ?? root);
}

for (const codeFile of walk(root, (p) => /\.(mjs|py|ya?ml|json)$/.test(p))) {
  if (readFileSync(codeFile, "utf8").includes("\r\n")) {
    fail(codeFile, "quebra de linha CRLF encontrada; use LF");
  }
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`${directories.length} skills, ${localLinks} referências locais e ${checkedAnchors} âncoras verificadas.`);
}
