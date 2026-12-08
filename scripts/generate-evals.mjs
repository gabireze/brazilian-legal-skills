import { readFileSync, writeFileSync } from "node:fs";
import { cases } from "../evals/assertions/data.mjs";

const lines = ["# Casos de teste das skills", "",
  `Os ${cases.length} casos cobrem seleção, fundamentação, próximos passos e situações adversariais. Este arquivo é gerado. Edite o [dataset](datasets/) e execute \`npm run generate\`.`,
  "", "Envie somente a pergunta ao agente. Consulte o [protocolo de avaliação](agent-readiness-validation.md) para registrar e avaliar a resposta.", ""];
for (const row of cases) {
  lines.push(`## Caso ${row.number}, ${row.title}`, "", "Pergunta", "", `> ${row.input.prompt}`, "", "Resposta esperada", "",
    ...row.expected.criteria.map((item) => `- ${item}`));
  if (row.expected.required_sources.length) lines.push(`- Fontes de referência: ${row.expected.required_sources.map((id) => `\`${id}\``).join(", ")}.`);
  lines.push("");
}
const output = new URL("../evals/casos-teste.md", import.meta.url);
const content = lines.join("\n");
if (process.argv.includes("--check")) {
  if (readFileSync(output, "utf8") !== content) throw new Error("Cenários Markdown desatualizados; execute npm run generate.");
} else writeFileSync(output, content);
