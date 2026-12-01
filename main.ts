import { cpSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve, sep } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));
const output = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
if (output === root || root.startsWith(output.endsWith(sep) ? output : `${output}${sep}`)) throw new Error('MAKEFUN_OUTPUT_DIR cannot contain the source repository.');
mkdirSync(output, { recursive: true });
cpSync(join(root, 'game'), join(output, 'game'), { recursive: true, force: true });
mkdirSync(join(output, 'screenshots'), { recursive: true });

function filesUnder(dir, prefix = '') {
  return readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0).flatMap(entry => {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    return entry.isDirectory() ? filesUnder(join(dir, entry.name), path) : [{ path, bytes: statSync(join(dir, entry.name)).size }];
  });
}

const gameFiles = filesUnder(join(output, 'game'));
const manifest = { game: 'Kindlebog', files: gameFiles, file_count: gameFiles.length, total_bytes: gameFiles.reduce((sum, file) => sum + file.bytes, 0) };
writeFileSync(join(output, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
