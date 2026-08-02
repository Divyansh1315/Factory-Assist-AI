import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

if (process.argv.includes('--build')) {
  const { build } = await import('vite');
  await build({ root: rootDir });
}

process.env.NODE_ENV = 'production';
process.env.HOST ||= '0.0.0.0';

await import('../server/index.js');
