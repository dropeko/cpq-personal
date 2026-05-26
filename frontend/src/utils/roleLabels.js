export function buildRoleCounts(cols = []) {
  const counts = new Map();
  (cols || []).forEach((col) => {
    if (!col || col.kind === 'otherCost') return;
    const role = String(col.role || '').trim();
    if (!role) return;
    counts.set(role, (counts.get(role) || 0) + 1);
  });
  return counts;
}

export function formatRoleLabel(role, index) {
  const base = String(role || '').trim();
  if (!base) return '';
  return index > 1 ? `${base} ${index}` : base;
}

export function buildRoleLabelMap(cols = []) {
  const labelById = new Map();
  const counts = new Map();
  (cols || []).forEach((col) => {
    if (!col || col.kind === 'otherCost') return;
    const role = String(col.role || '').trim();
    if (!role) return;
    const nextIndex = (counts.get(role) || 0) + 1;
    counts.set(role, nextIndex);
    labelById.set(col.id, formatRoleLabel(role, nextIndex));
  });
  return labelById;
}

export function buildRoleCountsFromRows(rows = {}) {
  const counts = new Map();
  Object.entries(rows || {}).forEach(([key, row]) => {
    const role = String(row?.role || key || '').trim();
    if (!role) return;
    counts.set(role, (counts.get(role) || 0) + 1);
  });
  return counts;
}
