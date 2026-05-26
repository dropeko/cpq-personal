export function normalizeStage(value, fallback = 1) {
  const parsed = Math.floor(Number(value));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function parseTaskName(rawName = '') {
  const name = String(rawName || '').trim();
  const match = name.match(/^\s*(\d+)\.(\d+)\s+(.*)$/);
  if (match) {
    return {
      stage: normalizeStage(match[1], null),
      name: String(match[3] || '').trim() || 'Tarefa',
    };
  }
  return { stage: null, name: name || 'Tarefa' };
}

export function buildStageIndex(rows = []) {
  const counters = new Map();
  const result = new Map();
  rows.forEach((row) => {
    const stage = normalizeStage(row?.stage, 1);
    const nextIndex = (counters.get(stage) || 0) + 1;
    counters.set(stage, nextIndex);
    if (row?.id) {
      result.set(row.id, { stage, index: nextIndex });
    }
  });
  return result;
}

export function formatTaskLabel(row, indexMap) {
  const fallbackStage = normalizeStage(row?.stage, 1);
  const entry = indexMap?.get(row?.id);
  const stage = entry?.stage ?? fallbackStage;
  const index = entry?.index ?? 1;
  const name = String(row?.name || 'Tarefa').trim() || 'Tarefa';
  return `${stage}.${index} ${name}`.trim();
}
