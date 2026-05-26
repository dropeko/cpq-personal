import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { SalaryVersion, OtherCostVersion, KitVersion } from '../models/dataModel.js';
import logger from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = __dirname;

// Helper to compare kit items arrays (by id and qty, order-insensitive)
function itemsChanged(aItems, bItems) {
  if (!Array.isArray(aItems) || !Array.isArray(bItems)) return true;
  if (aItems.length !== bItems.length) return true;
  // Sort by id for order-insensitive comparison
  const sortById = arr => [...arr].sort((x, y) => x.id.localeCompare(y.id));
  const aSorted = sortById(aItems);
  const bSorted = sortById(bItems);
  for (let i = 0; i < aSorted.length; i++) {
    if (
      aSorted[i].id !== bSorted[i].id ||
      Number(aSorted[i].qty) !== Number(bSorted[i].qty)
    ) {
      return true;
    }
  }
  return false;
}

// Generic versioned upsert helper
async function upsertVersioned(model, logicalKey, data, compareFields, itemsField = null) {
  const effectiveDate = data.effectiveDate ? new Date(data.effectiveDate) : new Date();
  const query = { [logicalKey]: data[logicalKey] };
  const latest = await model.findOne(query).sort({ effectiveDate: -1 });

  let changed =
    !latest ||
    compareFields.some(key => String(data[key]) !== String(latest[key]));

  // For kits, compare items deeply (by id and qty)
  if (itemsField && !changed) {
    changed = itemsChanged(data[itemsField], latest[itemsField]);
  }

  if (changed) {
    await model.create({
      ...data,
      effectiveDate
    });
    logger.info(`Inserted new version for ${model.modelName} - ${data[logicalKey]}`);
  }
}

// Usage in importSalaries
async function importSalaries() {
  const file = path.join(dataDir, 'SALARIOS.json');
  if (!fs.existsSync(file)) {
    logger.warn(`File not found: ${file}`);
    return;
  };
  const jsonData = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const [role, data] of Object.entries(jsonData)) {
    await upsertVersioned(SalaryVersion, 'role', { ...data, role }, ['month']);
  }
  logger.info('SALARIOS imported (versioned)');
}

// Usage in importOtherCosts
async function importOtherCosts() {
  const file = path.join(dataDir, 'OUTROS_CUSTOS.json');
  if (!fs.existsSync(file)) {
    logger.warn(`File not found: ${file}`);
    return;
  };
  const jsonData = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const [category, arr] of Object.entries(jsonData)) {
    if (Array.isArray(arr)) {
      for (const item of arr) {
        await upsertVersioned(OtherCostVersion, 'id', { ...item, category }, ['name', 'price', 'category', 'contaControle']);
      }
    }
  }
  logger.info('OUTROS_CUSTOS imported (versioned)');
}

// Usage in importKits
async function importKits() {
  const file = path.join(dataDir, 'KITS_TECNICAS.json');
  if (!fs.existsSync(file)) {
    logger.warn(`File not found: ${file}`);
    return;
  };
  const jsonData = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const kit of jsonData) {
    await upsertVersioned(KitVersion, 'id', kit, ['name', 'price'], 'items');
  }
  logger.info('KITS_TECNICAS imported (versioned)');
}

async function upsertData() {
  try {
    await importSalaries();
    await importOtherCosts();
    await importKits();
  } catch (err) {
    logger.error('Error importing data:', err);
  }
}

export default upsertData;
