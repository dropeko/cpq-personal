function sanitizeFilename(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9-_ ]+/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 80);
}

function getExtra(row, key) {
  const extras = row?.extras || {};
  const direct = extras[key];
  if (direct !== undefined && direct !== null) return Number(direct) || 0;
  const altKey = key.charAt(0).toUpperCase() + key.slice(1);
  return Number(extras[altKey]) || 0;
}

function computeLogisticsSubtotal(logData, workers, days) {
  if (!logData) return 0;
  const workerCount = Number(workers) || 0;
  const dayCount = Number(days) || 0;

  const vehRent = (logData.veh?.days || 0) * (logData.veh?.daily || 0);
  const vehFuel = (() => {
    const km = (logData.veh?.kmPerDay || 0) * (logData.veh?.days || 0);
    const cons = logData.veh?.consumption || 0;
    const fp = logData.veh?.fuelPrice || 0;
    return km > 0 && cons > 0 && fp > 0 ? (km / cons) * fp : 0;
  })();
  const vSub = vehRent + vehFuel;

  const tPlane = logData.trans?.plane?.enabled ? (logData.trans.plane.go || 0) + (logData.trans.plane.back || 0) : 0;
  const tBus = logData.trans?.bus?.enabled ? (logData.trans.bus.go || 0) + (logData.trans.bus.back || 0) : 0;
  const tUber = logData.trans?.uber?.enabled ? (logData.trans.uber.go || 0) + (logData.trans.uber.back || 0) : 0;
  const tCar = logData.trans?.car?.enabled ? (() => {
    const dist = (logData.trans.car.kmGo || 0) + (logData.trans.car.kmBack || 0);
    const rent = (logData.trans.car.days || 0) * (logData.trans.car.daily || 0);
    const cons = logData.trans.car.consumption || 0;
    const fp = logData.trans.car.fuelPrice || 0;
    const fuel = dist > 0 && cons > 0 && fp > 0 ? (dist / cons) * fp : 0;
    return rent + fuel;
  })() : 0;
  const transSub = (tPlane + tBus + tCar + tUber) * workerCount;

  const lSub = ((logData.lod?.days || 0) * (logData.lod?.daily || 0)) * workerCount;
  const fSub = ((logData.food?.days || 0) * (logData.food?.daily || 0)) * workerCount;
  const indivBase =
    (logData.indiv?.epiValue || 0) +
    (logData.indiv?.life || 0) +
    (logData.indiv?.health || 0) +
    (logData.indiv?.laundry || 0);
  const indivSub = indivBase * workerCount * dayCount;

  return vSub + transSub + lSub + fSub + indivSub;
}

function fitText(context, text, maxWidth) {
  const safe = String(text ?? '').trim();
  if (!safe) return '';
  if (context.measureText(safe).width <= maxWidth) return safe;
  const ellipsis = '...';
  let value = safe;
  while (value.length > 0 && context.measureText(`${value}${ellipsis}`).width > maxWidth) {
    value = value.slice(0, -1);
  }
  return value ? `${value}${ellipsis}` : '';
}

function drawCellText(context, text, x, y, width, align = 'left') {
  const innerPadding = 6;
  const available = Math.max(0, width - (innerPadding * 2));
  const clipped = fitText(context, text, available);
  context.textAlign = align;
  if (align === 'right') {
    context.fillText(clipped, x + width - innerPadding, y);
  } else if (align === 'center') {
    context.fillText(clipped, x + (width / 2), y);
  } else {
    context.fillText(clipped, x + innerPadding, y);
  }
}

export async function exportHistogramPng(currentState, type) {
  if (type && type !== 'histogram') {
    throw new Error('Exportacao PNG disponivel apenas para histograma.');
  }

  const version = currentState.versions?.[currentState.selectedVersionIndex] || {};
  const grid = version.grid || {};
  const costs = version.costs || {};
  const columns = Array.isArray(grid.columns) ? grid.columns : [];
  const rows = grid.rows || {};
  const shiftMode = grid.shiftMode || 'both';
  const extrasVisibility = grid.extrasVisibility || {};
  const showDay = shiftMode === 'day' || shiftMode === 'both';
  const showNight = shiftMode === 'night' || shiftMode === 'both';

  const headerSpecs = [
    { key: 'func', title: 'FUNCAO', width: 240, align: 'left' },
    { key: 'regime', title: 'REGIME', width: 96, align: 'center' },
  ];
  if (extrasVisibility.integracao !== false) {
    headerSpecs.push({ key: 'integracao', title: 'INTEGRACAO', width: 108, align: 'right' });
  }
  if (extrasVisibility.mobilizacao !== false) {
    headerSpecs.push({ key: 'mobilizacao', title: 'MOBILIZACAO', width: 112, align: 'right' });
  }

  columns.forEach((col, idx) => {
    const colBaseLabel = `${col.typeHours || 'DU9'} ${col.date || ''}`.trim();
    if (showDay) {
      headerSpecs.push({ key: `${col.id}_D`, title: `${idx + 1}D ${colBaseLabel}`, width: 92, align: 'right' });
    }
    if (showNight) {
      headerSpecs.push({ key: `${col.id}_N`, title: `${idx + 1}N ${colBaseLabel}`, width: 92, align: 'right' });
    }
  });

  headerSpecs.push({ key: 'logistica', title: 'LOGISTICA (R$)', width: 126, align: 'right' });
  if (extrasVisibility.desmobilizacao !== false) {
    headerSpecs.push({ key: 'desmobilizacao', title: 'DESMOBILIZACAO', width: 122, align: 'right' });
  }

  const functionNames = Object.keys(rows);
  const tableRows = functionNames.map((funcName) => {
    const row = rows[funcName] || {};
    const workers = Number(row.workers) || 0;
    const logisticsValue = computeLogisticsSubtotal(costs.rowLog?.[funcName], workers, row.days);
    const values = {
      func: row.label || funcName,
      regime: row.regime || 'CLT',
      integracao: getExtra(row, 'integracao'),
      mobilizacao: getExtra(row, 'mobilizacao'),
      logistica: logisticsValue,
      desmobilizacao: getExtra(row, 'desmobilizacao'),
    };
    columns.forEach((col) => {
      if (showDay) values[`${col.id}_D`] = Number(row.data?.[`${col.id}_D`]) || 0;
      if (showNight) values[`${col.id}_N`] = Number(row.data?.[`${col.id}_N`]) || 0;
    });
    return values;
  });

  const margin = 20;
  const titleHeight = 30;
  const headerHeight = 30;
  const rowHeight = 28;
  const totalWidth = headerSpecs.reduce((sum, spec) => sum + spec.width, 0);
  const totalHeight = headerHeight + (Math.max(1, tableRows.length) * rowHeight);
  const width = totalWidth + (margin * 2);
  const height = titleHeight + totalHeight + (margin * 2);

  const maxCanvasSize = 15000;
  const fitScale = Math.min(1, maxCanvasSize / Math.max(width, height));
  const pixelRatio = 2;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * pixelRatio * fitScale));
  canvas.height = Math.max(1, Math.round(height * pixelRatio * fitScale));

  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Falha ao inicializar canvas.');
  }

  context.scale(pixelRatio * fitScale, pixelRatio * fitScale);
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);

  const title = String(currentState.business?.title || currentState.title || 'Histograma').trim() || 'Histograma';
  context.fillStyle = '#0f172a';
  context.font = '700 16px "Segoe UI", Arial, sans-serif';
  context.textBaseline = 'middle';
  context.textAlign = 'left';
  context.fillText(`${title} - V${(Number(currentState.selectedVersionIndex) || 0) + 1}`, margin, margin + (titleHeight / 2));

  const gridTop = margin + titleHeight;
  const gridLeft = margin;

  context.strokeStyle = '#cbd5e1';
  context.lineWidth = 1;

  let cursorX = gridLeft;
  context.fillStyle = '#f8fafc';
  context.fillRect(gridLeft, gridTop, totalWidth, headerHeight);
  headerSpecs.forEach((spec) => {
    context.strokeRect(cursorX, gridTop, spec.width, headerHeight);
    context.fillStyle = '#334155';
    context.font = '700 11px "Segoe UI", Arial, sans-serif';
    drawCellText(context, spec.title, cursorX, gridTop + (headerHeight / 2), spec.width, 'center');
    cursorX += spec.width;
  });

  if (!tableRows.length) {
    context.strokeRect(gridLeft, gridTop + headerHeight, totalWidth, rowHeight);
    context.fillStyle = '#64748b';
    context.font = '600 12px "Segoe UI", Arial, sans-serif';
    drawCellText(context, 'Sem linhas no histograma', gridLeft, gridTop + headerHeight + (rowHeight / 2), totalWidth, 'center');
  } else {
    tableRows.forEach((row, rowIndex) => {
      const rowY = gridTop + headerHeight + (rowIndex * rowHeight);
      context.fillStyle = rowIndex % 2 === 0 ? '#ffffff' : '#f8fafc';
      context.fillRect(gridLeft, rowY, totalWidth, rowHeight);

      let x = gridLeft;
      headerSpecs.forEach((spec) => {
        context.strokeRect(x, rowY, spec.width, rowHeight);
        context.fillStyle = '#0f172a';
        context.font = '500 11px "Segoe UI", Arial, sans-serif';
        const rawValue = row[spec.key];
        const text = typeof rawValue === 'number'
          ? rawValue.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
          : String(rawValue ?? '');
        drawCellText(context, text, x, rowY + (rowHeight / 2), spec.width, spec.align);
        x += spec.width;
      });
    });
  }

  const baseName = sanitizeFilename(currentState.business?.title || currentState.title || 'histograma') || 'histograma';
  const fileName = `${baseName}_histograma.png`;
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png', 1));
  if (!blob) {
    throw new Error('Falha ao gerar imagem PNG.');
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
