import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const instructionsDir = path.join(__dirname, '..', 'assistant-instructions');

const instructionCache = new Map();

function normalizeInstructionName(name = '') {
  return String(name || '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '');
}

export function getAssistantInstructionPath(name = '') {
  const safeName = normalizeInstructionName(name);
  if (!safeName) throw new Error('Nome de instrução de assistente inválido.');
  return path.join(instructionsDir, safeName.endsWith('.md') ? safeName : `${safeName}.md`);
}

export function readAssistantInstruction(name = '') {
  const instructionPath = getAssistantInstructionPath(name);
  const stat = fs.statSync(instructionPath);
  const cached = instructionCache.get(instructionPath);
  if (cached && cached.mtimeMs === stat.mtimeMs) {
    return cached.content;
  }

  const content = fs.readFileSync(instructionPath, 'utf8').replace(/^\uFEFF/, '').trim();
  instructionCache.set(instructionPath, { mtimeMs: stat.mtimeMs, content });
  return content;
}

export const assistantInstructionsDir = instructionsDir;
