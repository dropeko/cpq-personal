import { state as histogramState } from '../state/histogram/index.js';
import { state as cronogramState } from '../state/cronogram/index.js';
import { state as qqpSimplificadaState } from '../state/qqpsimplificada/index.js';
import { state as cicloFinanceiroState } from '../state/ciclofinanceiro/index.js';

function stripCommentsAndParse(text) {
  const jsonString = text
    .split('\n')
    .filter(line => !line.trim().startsWith('#'))
    .join('\n');
  return JSON.parse(jsonString);
}

function normalizeBusiness(data) {
  const businessFromData = data.business && typeof data.business === 'object' ? data.business : {};
  return {
    _id: businessFromData._id || data.businessId || '',
    client: businessFromData.client || data.client || '',
    title: businessFromData.title || data.businessTitle || '',
  };
}

function normalizeHistogramData(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('Arquivo de histograma invalido ou vazio.');
  }

  const normalized = {
    ...data,
    type: data.type || 'histogram',
    business: normalizeBusiness(data),
  };

  if (!Array.isArray(normalized.versions) || normalized.versions.length === 0) {
    throw new Error('Arquivo de histograma sem versoes validas.');
  }

  return normalized;
}

function normalizeCronogramData(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('Arquivo de cronograma invalido ou vazio.');
  }

  const normalized = {
    ...data,
    type: data.type || 'cronogram',
    business: normalizeBusiness(data),
  };

  if (!Array.isArray(normalized.versions) || normalized.versions.length === 0) {
    throw new Error('Arquivo de cronograma sem versoes validas.');
  }

  return normalized;
}

function normalizeQqpSimplificadaData(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('Arquivo de QQP simplificada invalido ou vazio.');
  }

  const normalized = {
    ...data,
    type: data.type || 'qqpsimplificada',
    business: normalizeBusiness(data),
  };

  if (!Array.isArray(normalized.versions) || normalized.versions.length === 0) {
    throw new Error('Arquivo de QQP simplificada sem versoes validas.');
  }

  return normalized;
}

function normalizeCicloFinanceiroData(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('Arquivo de ciclo financeiro invalido ou vazio.');
  }

  const normalized = {
    ...data,
    type: data.type || 'ciclofinanceiro',
    business: normalizeBusiness(data),
  };

  if (!Array.isArray(normalized.versions) || normalized.versions.length === 0) {
    throw new Error('Arquivo de ciclo financeiro sem versoes validas.');
  }

  return normalized;
}

function importHistogramData(data, appState = histogramState) {
  const normalized = normalizeHistogramData(data);
  appState.loadHistogram(normalized);
}

function importCronogramData(data, appState = cronogramState) {
  const normalized = normalizeCronogramData(data);
  appState.loadCronogram(normalized);
}

function importQqpSimplificadaData(data, appState = qqpSimplificadaState) {
  const normalized = normalizeQqpSimplificadaData(data);
  appState.loadQqpSimplificada(normalized);
}

function importCicloFinanceiroData(data, appState = cicloFinanceiroState) {
  const normalized = normalizeCicloFinanceiroData(data);
  appState.loadCicloFinanceiro(normalized);
}

export async function importJson(file, type, appState = null) {
  const text = await file.text();
  const data = stripCommentsAndParse(text);
  const resolvedType = type || data?.type;

  if (resolvedType === 'histogram') {
    importHistogramData(data, appState || histogramState);
    return;
  }

  if (resolvedType === 'cronogram') {
    importCronogramData(data, appState || cronogramState);
    return;
  }

  if (resolvedType === 'qqpsimplificada') {
    importQqpSimplificadaData(data, appState || qqpSimplificadaState);
    return;
  }

  if (resolvedType === 'ciclofinanceiro') {
    importCicloFinanceiroData(data, appState || cicloFinanceiroState);
    return;
  }

  throw new Error(`Tipo de documento nao suportado: ${resolvedType || 'desconhecido'}.`);
}
