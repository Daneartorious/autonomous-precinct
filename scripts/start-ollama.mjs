import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const siblingModelsDir = path.resolve(__dirname, '../../virtual-office/models/ollama');
const localModelsDir = path.resolve(__dirname, '../models/ollama');

const modelsDir =
  process.env.OLLAMA_MODELS ||
  (fs.existsSync(siblingModelsDir) ? siblingModelsDir : localModelsDir);

console.log(`[autonomous-precinct/ollama] Starting Ollama with OLLAMA_MODELS=${modelsDir}`);

const child = spawn('ollama', ['serve'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    OLLAMA_MODELS: modelsDir,
    OLLAMA_ORIGINS: process.env.OLLAMA_ORIGINS || '*',
  },
});

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
