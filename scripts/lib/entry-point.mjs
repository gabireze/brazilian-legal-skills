import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

export function isEntryPoint(meta) {
  if (typeof meta.main === "boolean") return meta.main;
  if (!process.argv[1]) return false;
  try {
    return realpathSync.native(process.argv[1]) === realpathSync.native(fileURLToPath(meta.url));
  } catch {
    return false;
  }
}
