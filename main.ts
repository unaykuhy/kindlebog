import { cpSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

// Package the local static game; the vendor supplies the canonical judge dossier.
const root = dirname(fileURLToPath(import.meta.url));
const output = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
const prefix = output.endsWith(sep) ? output : `${output}${sep}`;
if (output === root || root.startsWith(prefix)) {
  throw new Error('MAKEFUN_OUTPUT_DIR cannot contain the source repository.');
}
if (output === join(root, 'game') || output === join(root, 'screenshots')) {
  throw new Error('MAKEFUN_OUTPUT_DIR cannot replace source files.');
}

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyPayload(name) {
  const source = join(root, name);
  const entries = readdirSync(source, { withFileTypes: true });
  if (entries.some(entry => entry.isSymbolicLink())) {
    throw new Error(`${name}/ must contain regular game files, not symbolic links.`);
  }
  cpSync(source, join(output, name), { recursive: true, force: true });
}

mkdirSync(output, { recursive: true });
copyPayload('game');
copyPayload('screenshots');
try {
  const dossier = buildDossier(output, caps);
  writeFileSync(join(output, 'dossier.json'), dossier);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  process.stderr.write(`Kindlebog packaging failed: ${error.message}\n`);
  process.exitCode = 1;
}
