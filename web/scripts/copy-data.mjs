// Copies ../data/*.json into public/ so the site serves them from the same origin.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const dataDir = join(here, "..", "..", "data");
const publicDir = join(here, "..", "public");
mkdirSync(publicDir, { recursive: true });

for (const name of ["events.json", "meta.json"]) {
  const src = join(dataDir, name);
  if (!existsSync(src)) {
    console.error(`copy-data: missing ${src}. Run the ingester first (python -m ingest).`);
    process.exit(1);
  }
  copyFileSync(src, join(publicDir, name));
  console.log(`copy-data: ${name}`);
}
