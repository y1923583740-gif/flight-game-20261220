// main.ts — EMBERWING hand-in program.
// Copies the static game and its screenshots into the output directory
// (MAKEFUN_OUTPUT_DIR when set, otherwise /output), then asks the kit's
// buildDossier to write dossier.json beside them. Nothing else is shipped.
import { cpSync, mkdirSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? "/output");

function shipDirectory(name: string): void {
  const from = join(repoRoot, name);
  const to = join(outputDir, name);
  if (!existsSync(from)) throw new Error(`missing ${name}/ next to main.ts`);
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
  console.log(`shipped ${name}/ -> ${to}`);
}

mkdirSync(outputDir, { recursive: true });
shipDirectory("game");
shipDirectory("screenshots");

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, "dossier.json"), dossier);
console.log(`dossier.json written: ${dossier.byteLength} bytes`);
