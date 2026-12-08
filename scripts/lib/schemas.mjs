import { readFileSync } from "node:fs";
import Ajv from "ajv";
import addFormats from "ajv-formats";

const ajv = new Ajv({ allErrors: true, strict: true });
addFormats(ajv);

export function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

export function schema(name) {
  const validate = ajv.compile(readJson(new URL(`../../knowledge/schemas/${name}.schema.json`, import.meta.url)));
  return (value, label = name) => {
    if (!validate(value)) throw new Error(`${label}: ${ajv.errorsText(validate.errors)}`);
    return value;
  };
}
