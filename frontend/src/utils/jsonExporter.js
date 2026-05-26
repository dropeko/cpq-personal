function sanitizeFilename(value, fallback) {
  return (String(value || fallback || '')
    .replace(/[^\p{L}\p{N}\- _]+/gu, '')
    .trim()) || fallback;
}

function exportGeneric(currentState, metaLines, suffix) {
  const head = [...metaLines, '# Observacao: linhas iniciadas por # sao comentarios.', ''].join('\n');
  const blob = new Blob([head, JSON.stringify(currentState, null, 2)], { type: 'application/json;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const safeTitle = sanitizeFilename(currentState.title || currentState.business?.title, suffix);
  a.download = `${safeTitle}.${suffix}.jsonc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(a.href);
}

function exportHistogram(currentState) {
  const version = currentState.versions[currentState.selectedVersionIndex];
  const shiftMode = version?.grid?.shiftMode;
  const shiftLabel = shiftMode === 'both' ? 'Dia e Noite' : (shiftMode === 'day' ? 'Dia' : 'Noite');

  const head = [
    '# COTACAO smartCPQ v2',
    `# Titulo: ${currentState.title || 'N/A'}`,
    `# Responsavel: ${currentState.owner || 'N/A'}`,
    `# Cliente: ${currentState.client || 'N/A'}`,
    `# Criado em: ${new Date(currentState.date).toLocaleString('pt-BR')}`,
    `# Turnos: ${shiftLabel}`,
  ];

  exportGeneric(currentState, head, 'cotacao');
}

function exportCronogram(currentState) {
  const head = [
    '# CRONOGRAMA smartCPQ',
    `# Titulo: ${currentState.title || 'N/A'}`,
    `# Responsavel: ${currentState.owner || 'N/A'}`,
    `# Cliente: ${currentState.business?.client || currentState.client || 'N/A'}`,
    `# Criado em: ${new Date(currentState.date).toLocaleString('pt-BR')}`,
  ];

  exportGeneric(currentState, head, 'cronograma');
}

function exportTecProposal(currentState) {
  const head = [
    '# PROPOSTA TECNICA smartCPQ',
    `# Titulo: ${currentState.title || 'N/A'}`,
    `# Responsavel: ${currentState.owner || 'N/A'}`,
    `# Cliente: ${currentState.business?.client || currentState.client || 'N/A'}`,
    `# Criado em: ${new Date(currentState.date).toLocaleString('pt-BR')}`,
  ];

  exportGeneric(currentState, head, 'proposta-tecnica');
}

function exportQqpSimplificada(currentState) {
  const head = [
    '# QQP SIMPLIFICADA smartCPQ',
    `# Titulo: ${currentState.title || 'N/A'}`,
    `# Responsavel: ${currentState.owner || 'N/A'}`,
    `# Cliente: ${currentState.business?.client || currentState.client || 'N/A'}`,
    `# Criado em: ${new Date(currentState.date).toLocaleString('pt-BR')}`,
  ];

  exportGeneric(currentState, head, 'qqp-simplificada');
}

function exportCicloFinanceiro(currentState) {
  const head = [
    '# CICLO FINANCEIRO smartCPQ',
    `# Titulo: ${currentState.title || 'N/A'}`,
    `# Responsavel: ${currentState.owner || 'N/A'}`,
    `# Cliente: ${currentState.business?.client || currentState.client || 'N/A'}`,
    `# Criado em: ${new Date(currentState.date).toLocaleString('pt-BR')}`,
  ];

  exportGeneric(currentState, head, 'ciclo-financeiro');
}

export async function exportToJson(file, type) {
  if (type === 'histogram') {
    exportHistogram(file);
  } else if (type === 'tecproposal') {
    exportTecProposal(file);
  } else if (type === 'cronogram') {
    exportCronogram(file);
  } else if (type === 'qqpsimplificada') {
    exportQqpSimplificada(file);
  } else if (type === 'ciclofinanceiro') {
    exportCicloFinanceiro(file);
  }
}
