import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import MarkdownIt from "markdown-it";
import { parseDocument } from "yaml";

const root = fileURLToPath(new URL("../", import.meta.url));
const skillsRoot = join(root, "skills");
const markdown = new MarkdownIt();
markdown.validateLink = () => true;
const failures = [];
let localLinks = 0;

const portableDescriptionLimit = 200; // Limite documentado para upload no Claude web.
const allowedFields = new Set([
  "name", "description", "license", "compatibility", "metadata", "allowed-tools",
]);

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

function walk(directory) {
  const entries = readdirSync(directory, { withFileTypes: true });
  return entries.flatMap((entry) => {
    if (entry.name.startsWith(".") || entry.name === "node_modules") return [];
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return walk(path);
    return entry.isFile() && path.endsWith(".md") ? [path] : [];
  });
}

function containedIn(directory, path) {
  const remainder = relative(directory, path);
  return remainder !== ".." && !remainder.startsWith(`..${sep}`) && !isAbsolute(remainder);
}

function checkLinks(file, text, scope) {
  for (const token of markdown.parse(text, {})) {
    for (const child of token.children ?? []) {
      const attribute = child.type === "image" ? "src" : child.type === "link_open" ? "href" : null;
      if (attribute === null) continue;
      const target = child.attrGet(attribute);
      if (!target || target.startsWith("#")) continue;

      if (/^(https?:|mailto:)/i.test(target)) continue;
      if (/^(\w+:|[/\\])/.test(target)) {
        fail(file, `destino precisa ser relativo ou web: ${target}`);
        continue;
      }

      const path = resolve(dirname(file), decodeURIComponent(target.split(/[?#]/, 1)[0]));
      localLinks++;
      if (!containedIn(scope, path)) {
        fail(file, `link sai da pasta distribuída: ${target}`);
      } else if (!existsSync(path)) {
        fail(file, `destino inexistente: ${target}`);
      }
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
  if (source.trimEnd().split(/\r?\n/).length > 500) fail(path, "SKILL.md excede 500 linhas");

  const uiPath = join(directory, "agents", "openai.yaml");
  if (!existsSync(uiPath)) {
    fail(uiPath, "metadados de interface ausentes");
    return;
  }
  const ui = readYaml(readFileSync(uiPath, "utf8"), uiPath);
  const { display_name, short_description, default_prompt } = ui.interface ?? {};
  if (typeof display_name !== "string" || !display_name.trim()) fail(uiPath, "display_name ausente");
  if (typeof short_description !== "string" || short_description.length < 25 || short_description.length > 64) {
    fail(uiPath, "short_description deve ter entre 25 e 64 caracteres");
  }
  if (typeof default_prompt !== "string" || !default_prompt.split(/\s+/).includes(`$${name}`)) {
    fail(uiPath, `default_prompt deve invocar $${name}`);
  }
}

const directories = readdirSync(skillsRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => join(skillsRoot, entry.name));
if (directories.length === 0) fail(skillsRoot, "nenhuma skill encontrada");
for (const directory of directories) validateSkill(directory);

for (const file of walk(root)) {
  const skill = directories.find((directory) => containedIn(directory, file));
  checkLinks(file, readFileSync(file, "utf8"), skill ?? root);
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`${directories.length} skills e ${localLinks} referências locais verificadas.`);
}
