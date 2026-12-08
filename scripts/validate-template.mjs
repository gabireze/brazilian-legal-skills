import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import Ajv from "ajv";
import addFormats from "ajv-formats";

const ajv = new Ajv({ allErrors: true, strict: true });
addFormats(ajv);
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const templates = new URL("../skills/", import.meta.url);
const validators = new Map();
for (const skill of readdirSync(templates, { withFileTypes: true })) {
  if (!skill.isDirectory()) continue;
  const root = new URL(`${skill.name}/`, templates);
  if (!readdirSync(root).includes("assets")) continue;
  for (const filename of readdirSync(new URL("assets/", root)).filter((name) => name.endsWith(".schema.json"))) {
    const template = filename.replace(/\.schema\.json$/, "");
    // Ensure every structured model ships with its human-editable counterpart.
    readFileSync(new URL(`assets/${template}.md`, root), "utf8");
    if (validators.has(template)) throw new Error(`ID duplicado de modelo: ${template}`);
    validators.set(template, ajv.compile(read(new URL(`assets/${filename}`, root))));
  }
}
const [id, input] = process.argv.slice(2);
if (id === "--list") {
  console.log([...validators.keys()].sort().join("\n"));
} else if (id !== "--check") {
  if (!validators.has(id) || !input) throw new Error("Informe o ID de modelo e o caminho do JSON ou use --list.");
  const validate = validators.get(id);
  if (!validate(read(pathToFileURL(resolve(input))))) {
    console.error(ajv.errorsText(validate.errors));
    process.exitCode = 1;
  } else console.log("Campos válidos para a minuta.");
}
