import { readFileSync } from "node:fs";
import { validateEvidence } from "../evals/assertions/evidence.mjs";

const input = process.argv[2];
if (!input) throw new Error("Informe um JSON com citations, retrievals e reviews.");
const { citations, retrievals, reviews } = JSON.parse(readFileSync(input, "utf8"));
if (![citations, retrievals, reviews].every(Array.isArray)) throw new Error("citations, retrievals e reviews devem ser listas.");
console.log(JSON.stringify(citations.map((citation) => ({
  claim: citation.claim, status: validateEvidence(citation, retrievals, reviews),
})), null, 2));
