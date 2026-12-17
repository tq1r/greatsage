import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'node_modules', 'stockfish', 'bin');
const target = join(root, 'public', 'stockfish');

mkdirSync(target, { recursive: true });
for (const file of [
  'stockfish-19-lite-single.js',
  'stockfish-19-lite-single.wasm',
]) {
  copyFileSync(join(source, file), join(target, file));
}
copyFileSync(join(root, 'node_modules', 'stockfish', 'Copying.txt'), join(target, 'LICENSE.txt'));
console.log('Stockfish lite-single engine copied to public/stockfish');
