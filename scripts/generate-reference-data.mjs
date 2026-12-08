import { readFileSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readJson } from "./lib/schemas.mjs";
import { registry } from "./lib/legal-sources.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const mappings = readJson(join(root, "knowledge/mappings.json"));
function sync(path, content) {
  if (!process.argv.includes("--check")) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  } else if (readFileSync(path, "utf8") !== content) {
    throw new Error(`Arquivo distribuído desatualizado: ${path}. Execute npm run generate.`);
  }
}

const skills = readdirSync(join(root, "skills"), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
if (skills.length !== Object.keys(mappings).length || skills.some((skill) => !Array.isArray(mappings[skill]) || !mappings[skill].length)) {
  throw new Error("Cada skill deve ter um mapeamento de fontes válido.");
}
for (const [skill, ids] of Object.entries(mappings)) {
  const directory = join(root, "skills", skill, "references");
  for (const filename of ["seguranca.md", "evidencias.md"]) {
    sync(join(directory, filename), readFileSync(join(root, "shared", filename), "utf8"));
  }
  const lines = ["# Registro de fontes oficiais", "", "Gerado pelo registro do projeto. A confirmação de dispositivo e vigência é feita por caso.", ""];
  if (new Set(ids).size !== ids.length) throw new Error(`Mapeamento duplicado: ${skill}`);
  for (const id of ids) {
    const source = registry.get(id);
    if (!source) throw new Error(`Fonte desconhecida: ${id}`);
    const urls = source.sources.map(({ url, role }) => `[${role}](${url})`).join(" · ");
    lines.push(`- \`${id}\` — ${source.title} (${source.authority}). ${urls}`);
  }
  sync(join(directory, "registro-de-fontes.md"), lines.join("\n") + "\n");
}
