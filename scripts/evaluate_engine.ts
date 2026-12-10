import fs from 'node:fs';
import path from 'node:path';
import { runEngineEvaluation } from '../server/routes.js';

const result = runEngineEvaluation();
console.log(JSON.stringify(result, null, 2));

const outDir = path.resolve(process.cwd(), 'deliverables');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(
  path.join(outDir, 'evaluation_results.json'),
  JSON.stringify(result, null, 2),
  'utf-8'
);
