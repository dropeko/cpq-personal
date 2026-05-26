import fs from 'fs/promises';
import path from 'path';

const ROOT = process.cwd();
const TARGET_DIRS = ['public', 'src'];
const OUTPUT_DIR = path.join(ROOT, 'public', 'locales');
const REPORT_DIR = path.join(ROOT, 'reports');
const PT_OUTPUT = path.join(OUTPUT_DIR, 'pt-BR.auto.json');
const EN_OUTPUT = path.join(OUTPUT_DIR, 'en-US.auto.json');
const REPORT_OUTPUT = path.join(REPORT_DIR, 'i18n-candidates.json');

const SOURCE_EXTENSIONS = new Set(['.html', '.js', '.mjs', '.cjs', '.ts']);
const EXCLUDED_DIR_SEGMENTS = new Set([
  'node_modules',
  'vendor',
  'assets',
  'css',
  'data',
  '.git',
]);

const PORTUGUESE_HINTS = [
  'nao',
  'não',
  'senha',
  'negocio',
  'negócio',
  'proposta',
  'cotacao',
  'cotação',
  'cronograma',
  'cliente',
  'responsavel',
  'responsável',
  'usuario',
  'usuário',
  'versao',
  'versão',
  'carregando',
  'erro',
  'falha',
  'voltar',
  'cadastro',
  'confirmar',
  'redefinir',
  'salvar',
  'editar',
  'entrar',
];

function normalizeWhitespace(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function normalizeForCheck(value) {
  return normalizeWhitespace(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function looksLikeCodeOrPath(value) {
  if (!value) return true;
  if (/^[./\\]/.test(value)) return true;
  if (/^[\w-]+(\.[\w-]+)+$/.test(value)) return true;
  if (/^https?:\/\//i.test(value)) return true;
  if (/[{}[\]<>;$]/.test(value)) return true;
  return false;
}

function isLikelyPortuguese(value) {
  const text = normalizeWhitespace(value);
  if (!text || text.length < 3) return false;
  if (looksLikeCodeOrPath(text)) return false;
  if (/^[\d\s.,:%$()+\-_/\\]+$/.test(text)) return false;
  if (/[áàâãéêíóôõúçÁÀÂÃÉÊÍÓÔÕÚÇ]/.test(text)) return true;

  const normalized = normalizeForCheck(text);
  return PORTUGUESE_HINTS.some((hint) => normalized.includes(hint));
}

function shouldSkipPath(filePath) {
  const normalized = filePath.split(path.sep).map((part) => part.toLowerCase());
  return normalized.some((part) => EXCLUDED_DIR_SEGMENTS.has(part));
}

async function walkFiles(dir, output = []) {
  let entries = [];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch (_) {
    return output;
  }

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (shouldSkipPath(fullPath)) continue;

    if (entry.isDirectory()) {
      await walkFiles(fullPath, output);
      continue;
    }

    const ext = path.extname(entry.name).toLowerCase();
    if (!SOURCE_EXTENSIONS.has(ext)) continue;
    output.push(fullPath);
  }
  return output;
}

function lineAtIndex(source, index) {
  let line = 1;
  for (let i = 0; i < index && i < source.length; i += 1) {
    if (source.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function* extractFromHtml(source) {
  const textOnly = source.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');

  const textNodeRegex = />([^<]+)</g;
  for (const match of textOnly.matchAll(textNodeRegex)) {
    const value = normalizeWhitespace(match[1]);
    if (!isLikelyPortuguese(value)) continue;
    yield { text: value, index: match.index ?? 0, kind: 'html_text' };
  }

  const attrRegex = /\b(placeholder|title|aria-label|value)\s*=\s*(['"])(.*?)\2/g;
  for (const match of textOnly.matchAll(attrRegex)) {
    const value = normalizeWhitespace(match[3]);
    if (!isLikelyPortuguese(value)) continue;
    yield { text: value, index: match.index ?? 0, kind: `html_attr:${match[1]}` };
  }
}

function* extractFromJs(source) {
  const singleOrDouble = /(['"])((?:\\.|(?!\1)[^\\])*)\1/g;
  for (const match of source.matchAll(singleOrDouble)) {
    const value = normalizeWhitespace(match[2]);
    if (!isLikelyPortuguese(value)) continue;
    yield { text: value, index: match.index ?? 0, kind: 'js_string' };
  }

  const templateLiteral = /`([^`$]{3,})`/g;
  for (const match of source.matchAll(templateLiteral)) {
    const value = normalizeWhitespace(match[1]);
    if (!isLikelyPortuguese(value)) continue;
    yield { text: value, index: match.index ?? 0, kind: 'js_template' };
  }
}

function slugify(value) {
  return normalizeForCheck(value)
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || 'text';
}

function hash6(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const normalized = (hash >>> 0).toString(16);
  return normalized.slice(0, 6).padStart(6, '0');
}

function buildKey(value) {
  return `auto.${slugify(value)}.${hash6(value)}`;
}

async function readJsonIfExists(filePath) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
}

function extractTranslationsMap(raw) {
  if (!raw || typeof raw !== 'object') return {};
  if (raw.translations && typeof raw.translations === 'object') return raw.translations;
  return raw;
}

async function main() {
  const files = [];
  for (const dir of TARGET_DIRS) {
    await walkFiles(path.join(ROOT, dir), files);
  }

  const entriesByKey = new Map();
  const keyBySourceText = new Map();

  for (const filePath of files) {
    const ext = path.extname(filePath).toLowerCase();
    const source = await fs.readFile(filePath, 'utf8');
    const extractor = ext === '.html' ? extractFromHtml : extractFromJs;
    const relativePath = path.relative(ROOT, filePath).replace(/\\/g, '/');

    for (const match of extractor(source)) {
      const text = normalizeWhitespace(match.text);
      if (!text) continue;

      const key = keyBySourceText.get(text) || buildKey(text);
      keyBySourceText.set(text, key);

      if (!entriesByKey.has(key)) {
        entriesByKey.set(key, { key, text, occurrences: [] });
      }
      entriesByKey.get(key).occurrences.push({
        file: relativePath,
        line: lineAtIndex(source, match.index),
        kind: match.kind,
      });
    }
  }

  const orderedEntries = Array.from(entriesByKey.values()).sort((a, b) => a.key.localeCompare(b.key));

  const ptTranslations = {};
  for (const entry of orderedEntries) {
    ptTranslations[entry.key] = entry.text;
  }

  const existingEnRaw = await readJsonIfExists(EN_OUTPUT);
  const existingEnTranslations = extractTranslationsMap(existingEnRaw);
  const enTranslations = {};
  for (const entry of orderedEntries) {
    const existing = existingEnTranslations[entry.key];
    enTranslations[entry.key] = typeof existing === 'string' ? existing : '';
  }

  const meta = {
    generatedAt: new Date().toISOString(),
    sourceRoots: TARGET_DIRS,
    totalKeys: orderedEntries.length,
  };

  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  await fs.mkdir(REPORT_DIR, { recursive: true });

  await fs.writeFile(PT_OUTPUT, JSON.stringify({ _meta: meta, translations: ptTranslations }, null, 2), 'utf8');
  await fs.writeFile(EN_OUTPUT, JSON.stringify({ _meta: meta, translations: enTranslations }, null, 2), 'utf8');
  await fs.writeFile(REPORT_OUTPUT, JSON.stringify({ _meta: meta, entries: orderedEntries }, null, 2), 'utf8');

  console.log(`[i18n-extract] files scanned: ${files.length}`);
  console.log(`[i18n-extract] keys generated: ${orderedEntries.length}`);
  console.log(`[i18n-extract] written: ${path.relative(ROOT, PT_OUTPUT)}`);
  console.log(`[i18n-extract] written: ${path.relative(ROOT, EN_OUTPUT)}`);
  console.log(`[i18n-extract] report: ${path.relative(ROOT, REPORT_OUTPUT)}`);
}

main().catch((error) => {
  console.error('[i18n-extract] failed:', error);
  process.exitCode = 1;
});
