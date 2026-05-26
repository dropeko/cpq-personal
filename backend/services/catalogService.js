import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { SalaryVersion, OtherCostVersion, KitVersion } from '../models/dataModel.js';
import logger from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.join(__dirname, '..', 'data');

const catalogPaths = {
  salaries: path.join(dataDir, 'SALARIOS.json'),
  otherCosts: path.join(dataDir, 'OUTROS_CUSTOS.json'),
  kits: path.join(dataDir, 'KITS_TECNICAS.json'),
};

let cachedCatalogs = null;
let cachedSignature = '';

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function getFileMtimeMs(filePath) {
  try {
    if (!fs.existsSync(filePath)) return 0;
    return fs.statSync(filePath).mtimeMs || 0;
  } catch (error) {
    return 0;
  }
}

function buildCacheSignature() {
  return [
    getFileMtimeMs(catalogPaths.salaries),
    getFileMtimeMs(catalogPaths.otherCosts),
    getFileMtimeMs(catalogPaths.kits),
  ].join('|');
}

function readJsonFile(filePath, label) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Arquivo nao encontrado: ${label}`);
  }
  const raw = fs.readFileSync(filePath, 'utf8');
  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new Error(`JSON invalido em ${label}: ${error.message}`);
  }
}

function normalizeSalaries(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('SALARIOS deve ser um objeto no formato { "FUNCAO": { "month": numero } }.');
  }

  const normalized = {};
  Object.entries(raw).forEach(([roleRaw, payloadRaw]) => {
    const role = String(roleRaw || '').trim();
    if (!role) return;
    const month = Number(payloadRaw?.month);
    if (!Number.isFinite(month) || month < 0) {
      throw new Error(`Salario invalido para a funcao "${role}".`);
    }
    normalized[role] = { month: roundMoney(month) };
  });

  if (Object.keys(normalized).length === 0) {
    throw new Error('SALARIOS nao pode ficar vazio.');
  }

  return normalized;
}

function normalizeOtherCosts(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('OUTROS_CUSTOS deve ser um objeto no formato { "CATEGORIA": [itens] }.');
  }

  const normalized = {};
  Object.entries(raw).forEach(([categoryRaw, listRaw]) => {
    const category = String(categoryRaw || '').trim();
    if (!category) return;
    if (!Array.isArray(listRaw)) {
      throw new Error(`Categoria "${category}" deve conter uma lista de itens.`);
    }

    normalized[category] = listRaw.map((item, index) => {
      if (!item || typeof item !== 'object') {
        throw new Error(`Item invalido em OUTROS_CUSTOS na categoria "${category}" (indice ${index}).`);
      }
      const id = String(item.id || '').trim();
      const name = String(item.name || '').trim();
      const price = Number(item.price);
      if (!id) throw new Error(`Item sem id em OUTROS_CUSTOS na categoria "${category}" (indice ${index}).`);
      if (!name) throw new Error(`Item sem name em OUTROS_CUSTOS na categoria "${category}" (indice ${index}).`);
      if (!Number.isFinite(price) || price < 0) {
        throw new Error(`Preco invalido em OUTROS_CUSTOS para o item "${id}" da categoria "${category}".`);
      }

      const normalizedItem = {
        id,
        name,
        price: roundMoney(price),
      };
      if (item.contaControle !== undefined && item.contaControle !== null) {
        normalizedItem.contaControle = String(item.contaControle);
      }
      return normalizedItem;
    });
  });

  if (Object.keys(normalized).length === 0) {
    throw new Error('OUTROS_CUSTOS nao pode ficar vazio.');
  }

  return normalized;
}

function normalizeKitItems(itemsRaw, kitId) {
  if (!Array.isArray(itemsRaw)) return [];
  return itemsRaw.map((item, index) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`Componente invalido no kit "${kitId}" (indice ${index}).`);
    }
    const id = String(item.id || '').trim();
    if (!id) {
      throw new Error(`Componente sem id no kit "${kitId}" (indice ${index}).`);
    }
    const qty = Number(item.qty);
    if (!Number.isFinite(qty) || qty < 0) {
      throw new Error(`Quantidade invalida no kit "${kitId}" para o item "${id}".`);
    }
    const normalizedItem = {
      id,
      qty: Number(qty),
    };
    if (item.cat !== undefined && item.cat !== null) {
      normalizedItem.cat = String(item.cat);
    }
    return normalizedItem;
  });
}

function normalizeKits(raw) {
  if (!Array.isArray(raw)) {
    throw new Error('KITS_TECNICAS deve ser uma lista de kits.');
  }

  const normalized = raw.map((kit, index) => {
    if (!kit || typeof kit !== 'object') {
      throw new Error(`Kit invalido no indice ${index}.`);
    }
    const id = String(kit.id || '').trim();
    const name = String(kit.name || '').trim();
    if (!id) throw new Error(`Kit sem id no indice ${index}.`);
    if (!name) throw new Error(`Kit sem name no indice ${index}.`);
    const normalizedKit = {
      id,
      name,
      items: normalizeKitItems(kit.items, id),
    };
    if (kit.price !== undefined && kit.price !== null && kit.price !== '') {
      const price = Number(kit.price);
      if (!Number.isFinite(price) || price < 0) {
        throw new Error(`Preco invalido para o kit "${id}".`);
      }
      normalizedKit.price = roundMoney(price);
    }
    return normalizedKit;
  });

  if (normalized.length === 0) {
    throw new Error('KITS_TECNICAS nao pode ficar vazio.');
  }

  return normalized;
}

export function normalizeCatalogPayload(payload = {}) {
  return {
    salaries: normalizeSalaries(payload.salaries),
    otherCosts: normalizeOtherCosts(payload.otherCosts),
    kits: normalizeKits(payload.kits),
  };
}

export function readCatalogFiles() {
  return normalizeCatalogPayload({
    salaries: readJsonFile(catalogPaths.salaries, 'SALARIOS.json'),
    otherCosts: readJsonFile(catalogPaths.otherCosts, 'OUTROS_CUSTOS.json'),
    kits: readJsonFile(catalogPaths.kits, 'KITS_TECNICAS.json'),
  });
}

export function readCatalogFilesCached() {
  const signature = buildCacheSignature();
  if (cachedCatalogs && cachedSignature === signature) {
    return cachedCatalogs;
  }
  cachedCatalogs = readCatalogFiles();
  cachedSignature = signature;
  return cachedCatalogs;
}

export function invalidateCatalogCache() {
  cachedCatalogs = null;
  cachedSignature = '';
}

export function writeCatalogFiles(catalogs) {
  const normalized = normalizeCatalogPayload(catalogs);
  fs.writeFileSync(catalogPaths.salaries, `${JSON.stringify(normalized.salaries, null, 2)}\n`, 'utf8');
  fs.writeFileSync(catalogPaths.otherCosts, `${JSON.stringify(normalized.otherCosts, null, 2)}\n`, 'utf8');
  fs.writeFileSync(catalogPaths.kits, `${JSON.stringify(normalized.kits, null, 2)}\n`, 'utf8');
  invalidateCatalogCache();
  return normalized;
}

export function buildActiveCatalogKeys(catalogs) {
  const salaryRoles = new Set(Object.keys(catalogs?.salaries || {}));
  const otherCostIds = new Set();
  Object.values(catalogs?.otherCosts || {}).forEach((items) => {
    if (!Array.isArray(items)) return;
    items.forEach((item) => {
      const id = String(item?.id || '').trim();
      if (id) otherCostIds.add(id);
    });
  });
  const kitIds = new Set((catalogs?.kits || []).map((kit) => String(kit?.id || '').trim()).filter(Boolean));

  return { salaryRoles, otherCostIds, kitIds };
}

function itemsChanged(aItems, bItems) {
  if (!Array.isArray(aItems) || !Array.isArray(bItems)) return true;
  if (aItems.length !== bItems.length) return true;
  const serialize = (item) => [
    String(item?.cat || ''),
    String(item?.id || ''),
    Number(item?.qty) || 0,
  ].join('|');
  const aSorted = [...aItems].map(serialize).sort();
  const bSorted = [...bItems].map(serialize).sort();
  for (let index = 0; index < aSorted.length; index += 1) {
    if (aSorted[index] !== bSorted[index]) return true;
  }
  return false;
}

async function upsertVersioned(model, logicalKey, data, compareFields, options = {}) {
  const { effectiveDate = new Date(), itemsField = null } = options;
  const latest = await model.findOne({ [logicalKey]: data[logicalKey] }).sort({ effectiveDate: -1 });
  let changed = !latest || compareFields.some((key) => String(data[key]) !== String(latest[key]));
  if (itemsField && !changed) {
    changed = itemsChanged(data[itemsField], latest[itemsField]);
  }
  if (!changed) return false;

  await model.create({
    ...data,
    effectiveDate,
  });
  return true;
}

export async function persistCatalogVersions(catalogs, effectiveDate = new Date()) {
  const normalized = normalizeCatalogPayload(catalogs);
  const inserted = { salaries: 0, otherCosts: 0, kits: 0 };

  for (const [role, salaryData] of Object.entries(normalized.salaries)) {
    const didInsert = await upsertVersioned(
      SalaryVersion,
      'role',
      { role, ...salaryData },
      ['month'],
      { effectiveDate }
    );
    if (didInsert) inserted.salaries += 1;
  }

  const otherCostById = new Map();
  Object.entries(normalized.otherCosts).forEach(([category, items]) => {
    items.forEach((item) => {
      otherCostById.set(item.id, { ...item, category });
    });
  });
  for (const item of otherCostById.values()) {
    const didInsert = await upsertVersioned(
      OtherCostVersion,
      'id',
      item,
      ['name', 'price', 'category', 'contaControle'],
      { effectiveDate }
    );
    if (didInsert) inserted.otherCosts += 1;
  }

  const kitById = new Map();
  normalized.kits.forEach((kit) => {
    kitById.set(kit.id, kit);
  });
  for (const kit of kitById.values()) {
    const didInsert = await upsertVersioned(
      KitVersion,
      'id',
      kit,
      ['name', 'price'],
      { itemsField: 'items', effectiveDate }
    );
    if (didInsert) inserted.kits += 1;
  }

  logger.info('Catalog versions persisted', inserted);
  return inserted;
}
