import { businessService } from '../../services/businessService.js';
import { documentService } from '../../services/documentService.js';
import { runCalculations as runHistogramCalculations } from '../../state/histogram/calculator.js';

const STAGES = [
  {
    id: 'md',
    label: 'Análise preliminar do MD',
    title: 'Análise preliminar do MD',
    placeholder: '',
  },
  {
    id: 'md_segmented',
    label: 'Análise do serviço',
    title: 'Análise do serviço',
    placeholder: 'Aqui entra a leitura operacional para mão de obra, logística e outros custos.',
  },
  {
    id: 'pricing',
    label: 'Formação de preço',
    title: 'Formação de preço',
    placeholder: 'Aqui ficará a consolidação de custos, premissas e memória de formação de preço.',
  },
  {
    id: 'proposal',
    label: 'Proposta',
    title: 'Proposta Tecnica/comercial',
    placeholder: 'Aqui entrara a amarracao entre escopo, narrativa comercial e pontos de negociacao.',
  },
  {
    id: 'contract',
    label: 'Contrato',
    title: 'Contrato',
    placeholder: 'Aqui será organizada a validação contratual e a transferência para execução.',
  },
];

const elements = {
  openBtn: null,
  incompleteBadge: null,
  modal: null,
  closeBtn: null,
  closeFooterBtn: null,
  subtitle: null,
  content: null,
  saveStatus: null,
};

const state = {
  businessId: '',
  business: null,
  documents: [],
  data: {},
  activeStage: 'md',
  selectedMdFile: null,
  extractedTextModalOpen: false,
  mdOptionsModalOpen: false,
  laborTeamExpanded: false,
  uploadInFlight: null,
  pricingHistogram: {
    loaded: false,
    loading: false,
    error: '',
    summaries: [],
    documents: [],
    failedCount: 0,
  },
  onBusinessUpdated: null,
  bound: false,
};

function clonePlainData(value) {
  if (!value || typeof value !== 'object') return value;
  try {
    return JSON.parse(JSON.stringify(value));
  } catch (_) {
    return value;
  }
}

function cacheElements() {
  elements.openBtn = document.getElementById('openCrosscheckingBtn');
  elements.incompleteBadge = document.getElementById('crosscheckingIncompleteBadge');
  elements.modal = document.getElementById('crosscheckingModal');
  elements.closeBtn = document.getElementById('crosscheckingCloseBtn');
  elements.closeFooterBtn = document.getElementById('crosscheckingCloseFooterBtn');
  elements.subtitle = document.getElementById('crosscheckingSubtitle');
  elements.content = document.getElementById('crosscheckingForm');
  elements.saveStatus = document.getElementById('crosscheckingSaveStatus');
}

function normalizeCrosscheckingData(payload) {
  const source = payload && typeof payload === 'object' && !Array.isArray(payload)
    ? { ...payload }
    : {};
  const pipelineSource = source.pipeline && typeof source.pipeline === 'object' && !Array.isArray(source.pipeline)
    ? source.pipeline
    : {};
  const mdSource = pipelineSource.md && typeof pipelineSource.md === 'object' && !Array.isArray(pipelineSource.md)
    ? pipelineSource.md
    : {};

  return {
    ...source,
    pipeline: {
      ...pipelineSource,
      md: {
        ...mdSource,
        file: mdSource.file && typeof mdSource.file === 'object' ? { ...mdSource.file } : null,
        assistant: mdSource.assistant && typeof mdSource.assistant === 'object' ? { ...mdSource.assistant } : null,
        segmentedAnalysis: mdSource.segmentedAnalysis && typeof mdSource.segmentedAnalysis === 'object'
          ? {
            ...mdSource.segmentedAnalysis,
            parsedResponse: mdSource.segmentedAnalysis.parsedResponse && typeof mdSource.segmentedAnalysis.parsedResponse === 'object'
              ? clonePlainData(mdSource.segmentedAnalysis.parsedResponse)
              : null,
          }
          : null,
      },
    },
  };
}

function setSaveStatus(message, isError = false) {
  if (!elements.saveStatus) return;
  elements.saveStatus.textContent = message;
  elements.saveStatus.classList.toggle('is-error', Boolean(isError));
}

function getStageStatus(payload) {
  const data = normalizeCrosscheckingData(payload);
  const mdCompleted = Boolean(data?.pipeline?.md?.completed || data?.pipeline?.md?.file?.storedName);
  const segmentedAnalysis = data?.pipeline?.md?.segmentedAnalysis;
  const segmentedCompleted = Boolean(
    segmentedAnalysis
    && typeof segmentedAnalysis === 'object'
    && String(segmentedAnalysis.status || '').trim().toLowerCase() === 'completed'
    && (
      (segmentedAnalysis.parsedResponse && typeof segmentedAnalysis.parsedResponse === 'object')
      || String(segmentedAnalysis.rawResponse || segmentedAnalysis.response || '').trim()
    )
  );
  const pricingCompleted = Boolean(data?.pipeline?.pricing?.completed);
  const proposalCompleted = Boolean(data?.pipeline?.proposal?.completed);
  const contractCompleted = Boolean(data?.pipeline?.contract?.completed);

  return [
    { id: 'md', complete: mdCompleted },
    { id: 'md_segmented', complete: segmentedCompleted },
    { id: 'pricing', complete: pricingCompleted },
    { id: 'proposal', complete: proposalCompleted },
    { id: 'contract', complete: contractCompleted },
  ];
}

function getCompletionStatus(payload = state.data) {
  const statuses = getStageStatus(payload);
  const missingStages = statuses
    .filter((stage) => !stage.complete)
    .map((stage) => STAGES.find((item) => item.id === stage.id)?.label || stage.id);

  return {
    complete: missingStages.length === 0,
    missingCount: missingStages.length,
    missingFields: missingStages.map((label) => ({
      key: label,
      label,
      section: 'Pipeline de crosschecking',
    })),
    missingStages,
    stages: statuses,
  };
}

function updateTriggerBadge() {
  const completion = getCompletionStatus(state.data);
  if (elements.openBtn) {
    elements.openBtn.classList.toggle('is-complete', completion.complete);
  }
  if (elements.incompleteBadge) {
    elements.incompleteBadge.hidden = completion.complete;
  }
  return completion;
}

function getStageById(stageId = state.activeStage) {
  return STAGES.find((item) => item.id === stageId) || STAGES[0];
}

function setActiveStage(stageId) {
  if (!STAGES.some((item) => item.id === stageId)) return;
  state.activeStage = stageId;
  renderBody();
  if (stageId === 'pricing') {
    void ensurePricingHistogramDocuments();
  }
}

async function runPricingComparisonAnalysis() {
  if (state.pricingHistogram.loading) return;
  setSaveStatus('Rodando comparação com os histogramas...');
  await ensurePricingHistogramDocuments(true);
  setSaveStatus('Comparação com os histogramas atualizada.');
}

function renderStageTabs() {
  const completionById = new Map(getCompletionStatus(state.data).stages.map((item) => [item.id, item.complete]));
  return STAGES.map((stage) => {
    const complete = Boolean(completionById.get(stage.id));
    const active = state.activeStage === stage.id;
    const classes = ['crosschecking-stage-tab'];
    if (complete) classes.push('is-complete');
    if (!complete) classes.push('is-pending');
    if (active) classes.push('is-active');
    const statusLabel = complete ? 'Concluida' : 'Pendente';
    return `
      <button
        type="button"
        class="${classes.join(' ')}"
        id="crosschecking-tab-${stage.id}"
        data-cross-stage="${stage.id}"
        role="tab"
        aria-selected="${active ? 'true' : 'false'}"
        aria-controls="crosscheckingStagePanel"
        tabindex="${active ? '0' : '-1'}"
      >
        <span class="crosschecking-stage-tab-label">${escapeHtml(stage.label)}</span>
        <span class="crosschecking-stage-tab-meta">
          <span class="crosschecking-stage-tab-dot" aria-hidden="true"></span>
          ${statusLabel}
        </span>
      </button>
    `;
  }).join('');
}

function formatFileSize(value) {
  const bytes = Number(value || 0);
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  const digits = unit === 0 ? 0 : 1;
  return `${size.toFixed(digits)} ${units[unit]}`;
}

function formatCurrency(value = 0) {
  const number = Number(value || 0);
  if (!Number.isFinite(number) || number <= 0) return 'R$ 0,00';
  return number.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatCompactNumber(value = 0) {
  const number = Number(value || 0);
  if (!Number.isFinite(number) || number <= 0) return '0';
  return Number.isInteger(number)
    ? String(number)
    : number.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
}

function parsePositiveNumber(value = 0) {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : 0;
  const match = String(value || '').replace(',', '.').match(/\d+(?:\.\d+)?/);
  const number = match ? Number(match[0]) : 0;
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function parseBooleanLike(value) {
  if (typeof value === 'boolean') return value;
  const normalized = normalizeForCompare(value);
  return ['true', 'sim', 'yes', '1', 'fora de bh', 'fora bh'].includes(normalized);
}

function formatBooleanStatus(value, fallback = 'Não identificado') {
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  const normalized = normalizeForCompare(value);
  if (!normalized) return fallback;
  if (['true', 'sim', 'yes', '1', 'aplicavel', 'aplica'].includes(normalized)) return 'Sim';
  if (['false', 'nao', 'no', '0', 'nao aplicavel', 'nao aplica'].includes(normalized)) return 'Não';
  return String(value || fallback).trim() || fallback;
}

function formatDaysText(value = 0, fallback = 'Não informado') {
  const days = parsePositiveNumber(value);
  if (!Number.isFinite(days) || days <= 0) return fallback;
  return `${formatCompactNumber(days)} dia${days === 1 ? '' : 's'}`;
}

function formatServiceDuration({ serviceDays = 0, additionalDays = 0, totalDays = 0 } = {}) {
  const service = parsePositiveNumber(serviceDays);
  const additional = parsePositiveNumber(additionalDays);
  const total = parsePositiveNumber(totalDays) || (service > 0 ? service + additional : 0);
  if (total <= 0) return 'Não informado';
  if (service > 0 && additional > 0) {
    return `${formatDaysText(total)} (${formatDaysText(service)} de atendimento + ${formatDaysText(additional)} de mobilização/desmobilização)`;
  }
  return formatDaysText(total);
}

function normalizeForCompare(value = '') {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function findLineByPrefix(items = [], prefix = '') {
  const normalizedPrefix = normalizeForCompare(prefix);
  return (Array.isArray(items) ? items : []).find((item) => normalizeForCompare(item).startsWith(normalizedPrefix)) || '';
}

function extractFirstNumberAfterColon(line = '') {
  const [, value = line] = String(line || '').split(/:(.+)/);
  return parsePositiveNumber(value);
}

function extractExpectedFunctionNames(line = '') {
  const [, value = ''] = String(line || '').split(/:(.+)/);
  return value
    .split(';')
    .map((item) => String(item || '').split(':')[0].trim())
    .filter((item) => item && !normalizeForCompare(item).includes('nao informado'));
}

function calculatePricingMismatchPenalty(expectedItems = [], registeredItems = [], category = '') {
  const expectedDuration = extractFirstNumberAfterColon(findLineByPrefix(expectedItems, 'Duração total considerada'));
  const registeredDuration = extractFirstNumberAfterColon(findLineByPrefix(registeredItems, 'Duração total considerada'));
  const expectedWorkers = extractFirstNumberAfterColon(findLineByPrefix(expectedItems, 'Equipe'));
  const registeredWorkers = extractFirstNumberAfterColon(findLineByPrefix(registeredItems, 'Equipe'));
  const expectedFunctions = extractExpectedFunctionNames(findLineByPrefix(expectedItems, 'Funções'));
  const registeredFunctions = normalizeForCompare(findLineByPrefix(registeredItems, 'Funções'));
  const isLogistics = normalizeForCompare(category).includes('logistica');
  const issues = [];
  let penalty = 0;

  if (expectedDuration > 0 && registeredDuration > 0 && expectedDuration !== registeredDuration) {
    penalty += 40;
    issues.push(`dias divergentes (${formatCompactNumber(expectedDuration)} esperado vs. ${formatCompactNumber(registeredDuration)} registrado)`);
  }

  if (expectedWorkers > 0 && registeredWorkers > 0 && expectedWorkers !== registeredWorkers) {
    penalty += 22;
    issues.push(`quantidade de colaboradores divergente (${formatCompactNumber(expectedWorkers)} esperado vs. ${formatCompactNumber(registeredWorkers)} registrado)`);
  }

  const missingFunctions = expectedFunctions.filter((role) => {
    const normalizedRole = normalizeForCompare(role);
    return normalizedRole && !registeredFunctions.includes(normalizedRole);
  });

  if (missingFunctions.length) {
    penalty += 28;
    issues.push(`função esperada não registrada: ${missingFunctions.slice(0, 2).join(', ')}`);
  }

  if (isLogistics) {
    const expectedDisplacement = normalizeForCompare(findLineByPrefix(expectedItems, 'Deslocamentos esperados'));
    const registeredDisplacement = normalizeForCompare(findLineByPrefix(registeredItems, 'Deslocamentos registrados'));

    if (expectedDisplacement.includes('fora de bh') && (
      !registeredDisplacement
      || registeredDisplacement.includes('nenhum deslocamento')
      || registeredDisplacement.includes('sem deslocamento')
    )) {
      penalty += 28;
      issues.push('deslocamento fora de BH esperado, mas não registrado');
    }
  }

  return { penalty, issues };
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getHistogramDocumentCandidates() {
  const docs = Array.isArray(state.documents) ? state.documents : [];
  return docs
    .filter((doc) => doc?.type === 'histogram')
    .sort((left, right) => {
      const leftIncluded = left?.includeInTotal !== false ? 1 : 0;
      const rightIncluded = right?.includeInTotal !== false ? 1 : 0;
      if (leftIncluded !== rightIncluded) return rightIncluded - leftIncluded;

      const leftUpdated = new Date(left?.updatedAt || left?.createdAt || left?.date || 0).getTime();
      const rightUpdated = new Date(right?.updatedAt || right?.createdAt || right?.date || 0).getTime();
      return rightUpdated - leftUpdated;
    });
}

function getPricingHistogramSummaries() {
  return getHistogramDocumentCandidates();
}

async function ensurePricingHistogramDocuments(forceReload = false) {
  if (state.pricingHistogram.loading) return null;
  if (state.pricingHistogram.loaded && !forceReload) {
    return state.pricingHistogram.documents;
  }

  const summaries = getPricingHistogramSummaries();
  if (!summaries.length) {
    state.pricingHistogram = {
      loaded: true,
      loading: false,
      error: 'Nenhum histograma salvo foi encontrado para este negócio.',
      summaries: [],
      documents: [],
      failedCount: 0,
    };
    if (state.activeStage === 'pricing') renderBody();
    return [];
  }

  state.pricingHistogram = {
    ...state.pricingHistogram,
    loaded: false,
    loading: true,
    error: '',
    summaries,
    documents: [],
    failedCount: 0,
  };
  if (state.activeStage === 'pricing') renderBody();

  try {
    const loadedDocuments = await Promise.all(
      summaries.map((summary) => documentService.getById(summary._id))
    );
    const documents = loadedDocuments.filter(Boolean);
    const failedCount = summaries.length - documents.length;

    state.pricingHistogram = {
      loaded: true,
      loading: false,
      error: documents.length
        ? (failedCount ? `${failedCount} histograma${failedCount > 1 ? 's' : ''} não ${failedCount > 1 ? 'puderam' : 'pode'} ser carregado${failedCount > 1 ? 's' : ''}.` : '')
        : 'Não foi possível carregar os histogramas salvos.',
      summaries,
      documents,
      failedCount,
    };
    return documents;
  } catch (error) {
    state.pricingHistogram = {
      loaded: true,
      loading: false,
      error: error?.message || 'Falha ao carregar os histogramas salvos.',
      summaries,
      documents: [],
      failedCount: 0,
    };
    return [];
  } finally {
    if (state.activeStage === 'pricing') renderBody();
  }
}

function pickLatestHistogramVersion(versions = []) {
  const items = Array.isArray(versions) ? versions.filter(Boolean) : [];
  if (!items.length) return null;
  return [...items].sort((left, right) => {
    const leftTime = new Date(left?.updatedAt || left?.createdAt || 0).getTime();
    const rightTime = new Date(right?.updatedAt || right?.createdAt || 0).getTime();
    return rightTime - leftTime;
  })[0] || null;
}

function getVersionRows(version = {}) {
  const rows = version?.grid?.rows;
  if (!rows || typeof rows !== 'object' || Array.isArray(rows)) return [];
  return Object.values(rows).filter((row) => row && typeof row === 'object');
}

function getVersionCalculation(version = {}) {
  try {
    return runHistogramCalculations({ versions: [version], selectedVersionIndex: 0 }) || {};
  } catch (_) {
    return {};
  }
}

function getLogisticsMetaDays(logData = {}) {
  const candidates = [
    logData?.veh?.days,
    logData?.trans?.car?.days,
    logData?.lod?.days,
    logData?.food?.days,
  ];
  return candidates.reduce((max, value) => Math.max(max, parsePositiveNumber(value)), 0);
}

function getActiveLogisticsTypes(logData = {}) {
  const types = [];
  const vehicleHasCost = (
    parsePositiveNumber(logData?.veh?.days) > 0
    || parsePositiveNumber(logData?.veh?.daily) > 0
    || parsePositiveNumber(logData?.veh?.kmPerDay) > 0
  );
  if (vehicleHasCost) types.push('veículo');

  const trans = logData?.trans || {};
  if (trans?.plane?.enabled || parsePositiveNumber(trans?.plane?.go) > 0 || parsePositiveNumber(trans?.plane?.back) > 0) types.push('aéreo');
  if (trans?.bus?.enabled || parsePositiveNumber(trans?.bus?.go) > 0 || parsePositiveNumber(trans?.bus?.back) > 0) types.push('ônibus');
  if (trans?.car?.enabled || parsePositiveNumber(trans?.car?.kmGo) > 0 || parsePositiveNumber(trans?.car?.kmBack) > 0) types.push('carro');
  if (trans?.uber?.enabled || parsePositiveNumber(trans?.uber?.go) > 0 || parsePositiveNumber(trans?.uber?.back) > 0) types.push('uber');
  if (parsePositiveNumber(logData?.lod?.days) > 0 || parsePositiveNumber(logData?.lod?.daily) > 0) types.push('hospedagem');
  if (parsePositiveNumber(logData?.food?.days) > 0 || parsePositiveNumber(logData?.food?.daily) > 0) types.push('alimentação');

  const indiv = logData?.indiv || {};
  if (['epiValue', 'life', 'health', 'laundry'].some((key) => parsePositiveNumber(indiv?.[key]) > 0)) {
    types.push('itens individuais');
  }

  return types;
}

function describeGeneralLogisticsType(item = {}) {
  const type = String(item?.type || '').trim();
  const labels = {
    vehicle: 'veículo',
    plane: 'aéreo',
    bus: 'ônibus',
    uber: 'uber',
    lodging: 'hospedagem',
    other: 'outros',
  };
  return labels[type] || type || 'geral';
}

function formatLogisticsMoney(value = 0) {
  const amount = parsePositiveNumber(value);
  if (amount <= 0) return '';
  return formatCurrency(amount);
}

function describeIndividualLogisticsEntry(entry = {}) {
  const parts = [];
  const logData = entry.logData || {};
  const workers = parsePositiveNumber(entry.workers);

  if (parsePositiveNumber(logData?.veh?.days) > 0 || parsePositiveNumber(logData?.veh?.daily) > 0 || parsePositiveNumber(logData?.veh?.kmPerDay) > 0) {
    parts.push(`veículo (${formatDaysText(logData?.veh?.days, 'dias n/i')}${formatLogisticsMoney(logData?.veh?.daily) ? `, diária ${formatLogisticsMoney(logData.veh.daily)}` : ''})`);
  }

  const trans = logData?.trans || {};
  if (trans?.plane?.enabled || parsePositiveNumber(trans?.plane?.go) > 0 || parsePositiveNumber(trans?.plane?.back) > 0) {
    parts.push(`aéreo (ida ${formatCurrency(trans?.plane?.go)}, volta ${formatCurrency(trans?.plane?.back)})`);
  }
  if (trans?.bus?.enabled || parsePositiveNumber(trans?.bus?.go) > 0 || parsePositiveNumber(trans?.bus?.back) > 0) {
    parts.push(`ônibus (ida ${formatCurrency(trans?.bus?.go)}, volta ${formatCurrency(trans?.bus?.back)})`);
  }
  if (trans?.car?.enabled || parsePositiveNumber(trans?.car?.kmGo) > 0 || parsePositiveNumber(trans?.car?.kmBack) > 0) {
    parts.push(`carro (${formatCompactNumber(trans?.car?.kmGo)} km ida, ${formatCompactNumber(trans?.car?.kmBack)} km volta, ${formatDaysText(trans?.car?.days, 'dias n/i')})`);
  }
  if (trans?.uber?.enabled || parsePositiveNumber(trans?.uber?.go) > 0 || parsePositiveNumber(trans?.uber?.back) > 0) {
    parts.push(`uber (ida ${formatCurrency(trans?.uber?.go)}, volta ${formatCurrency(trans?.uber?.back)})`);
  }
  if (parsePositiveNumber(logData?.lod?.days) > 0 || parsePositiveNumber(logData?.lod?.daily) > 0) {
    parts.push(`hospedagem (${formatDaysText(logData?.lod?.days, 'dias n/i')}${formatLogisticsMoney(logData?.lod?.daily) ? `, diária ${formatLogisticsMoney(logData.lod.daily)}` : ''})`);
  }
  if (parsePositiveNumber(logData?.food?.days) > 0 || parsePositiveNumber(logData?.food?.daily) > 0) {
    parts.push(`alimentação (${formatDaysText(logData?.food?.days, 'dias n/i')}${formatLogisticsMoney(logData?.food?.daily) ? `, diária ${formatLogisticsMoney(logData.food.daily)}` : ''})`);
  }

  const indiv = logData?.indiv || {};
  const individualItems = ['epiValue', 'life', 'health', 'laundry']
    .filter((key) => parsePositiveNumber(indiv?.[key]) > 0);
  if (individualItems.length) parts.push('itens individuais');

  return `${entry.label || 'Função'}${workers > 0 ? ` (${formatCompactNumber(workers)} prof.)` : ''}: ${parts.length ? parts.join(', ') : 'sem itens detalhados'}; subtotal ${formatCurrency(entry.subtotal)}`;
}

function summarizeHistogramDocumentsForComparison(histogramDocuments = []) {
  const includedDocuments = histogramDocuments.filter((document) => document?.includeInTotal !== false);
  const sourceDocuments = includedDocuments.length ? includedDocuments : histogramDocuments;
  const summaries = sourceDocuments
    .map((document) => {
      const version = pickLatestHistogramVersion(document?.versions);
      if (!version) return null;
      return { document, version, derived: getVersionCalculation(version) };
    })
    .filter(Boolean);

  const allRows = summaries.flatMap(({ version }) => getVersionRows(version));
  const activeRows = allRows.filter((row) => Number(row?.workers || 0) > 0 || Number(row?.days || 0) > 0);
  const roleLabels = activeRows
    .map((row) => String(row?.label || row?.role || '').trim())
    .filter(Boolean);
  const totalWorkers = activeRows.reduce((sum, row) => sum + (Number(row?.workers || 0) || 0), 0);
  const maxDays = activeRows.reduce((max, row) => Math.max(max, Number(row?.days || 0) || 0), 0);

  const laborSubtotal = summaries.reduce((sum, item) => sum + (Number(item.derived?.laborTotal || 0) || 0), 0);
  const logisticsSubtotal = summaries.reduce((sum, item) => (
    sum
    + (Number(item.derived?.logisticsTotal || 0) || 0)
    + (Number(item.derived?.generalLogisticsTotal || 0) || 0)
  ), 0);
  const otherCostsSubtotal = summaries.reduce((sum, item) => sum + (Number(item.derived?.otherCostsTotal || 0) || 0), 0);

  const logisticsIndividualCount = summaries.reduce((sum, item) => (
    sum + (Array.isArray(item.derived?.logisticsBreakdown) ? item.derived.logisticsBreakdown.filter((entry) => Number(entry?.sub || 0) > 0).length : 0)
  ), 0);
  const rowLogEntries = summaries.flatMap(({ version, derived }) => {
    const breakdownByFunc = new Map(
      (Array.isArray(derived?.logisticsBreakdown) ? derived.logisticsBreakdown : [])
        .map((entry) => [String(entry?.func || '').trim(), Number(entry?.sub || 0) || 0])
    );
    return Object.entries(version?.costs?.rowLog || {})
      .map(([funcName, logData]) => {
        const row = version?.grid?.rows?.[funcName] || {};
        const label = String(row?.label || row?.role || funcName || '').trim();
        const subtotal = breakdownByFunc.get(label) || 0;
        const types = getActiveLogisticsTypes(logData);
        const rowDays = parsePositiveNumber(row?.days);
        const logisticsDays = Math.max(rowDays, getLogisticsMetaDays(logData));
        return {
          funcName,
          label,
          logData,
          subtotal,
          types,
          days: logisticsDays,
          workers: parsePositiveNumber(row?.workers),
        };
      })
      .filter((entry) => entry.subtotal > 0 || entry.types.length || entry.days > 0);
  });
  const generalLogisticsItems = summaries.flatMap(({ version }) => (
    Array.isArray(version?.costs?.generalLog?.items) ? version.costs.generalLog.items : []
  )).filter((item) => Number(item?.subtotal || 0) > 0);

  const otherCostItems = summaries.flatMap(({ version }) => (
    Array.isArray(version?.costs?.otherCosts) ? version.costs.otherCosts : []
  )).filter((item) => (Number(item?.qty || 0) || 0) * (Number(item?.unitPrice || 0) || 0) > 0);
  const rateioItems = summaries.flatMap(({ version }) => (
    Array.isArray(version?.costs?.rateio) ? version.costs.rateio : []
  )).filter((item) => Number(item?.value || 0) > 0);

  const topRoleLabels = [...new Set(roleLabels)].slice(0, 3);
  const otherCostNames = otherCostItems
    .map((item) => String(item?.itemName || item?.id || '').trim())
    .filter(Boolean);
  const generalLogisticsLabels = generalLogisticsItems
    .map((item) => String(item?.label || item?.type || '').trim())
    .filter(Boolean);
  const logisticsTypes = [...new Set([
    ...rowLogEntries.flatMap((entry) => entry.types),
    ...generalLogisticsItems.map(describeGeneralLogisticsType),
  ].map((item) => String(item || '').trim()).filter(Boolean))];
  const logisticsRoleLabels = [...new Set(rowLogEntries.map((entry) => entry.label).filter(Boolean))];
  const logisticsMaxDays = rowLogEntries.reduce((max, entry) => Math.max(max, Number(entry.days || 0) || 0), 0);
  const individualLogisticsDetails = rowLogEntries
    .slice(0, 4)
    .map(describeIndividualLogisticsEntry);
  const roleSummary = topRoleLabels.length
    ? `${topRoleLabels.join(', ')}${roleLabels.length > topRoleLabels.length ? '...' : ''}`
    : 'Não informado';
  const logisticsSummary = [
    `${logisticsIndividualCount} individual${logisticsIndividualCount === 1 ? '' : 'is'}`,
    `${generalLogisticsItems.length} gera${generalLogisticsItems.length === 1 ? 'l' : 'is'}`,
  ].join(' + ');
  const directCostSummary = [
    `${otherCostItems.length} direto${otherCostItems.length === 1 ? '' : 's'}`,
    `${rateioItems.length} rateio${rateioItems.length === 1 ? '' : 's'}`,
  ].join(' + ');

  return {
    sourceCount: sourceDocuments.length,
    ignoredCount: histogramDocuments.length - sourceDocuments.length,
    labor: {
      lines: [
        `Equipe: ${formatCompactNumber(totalWorkers)} ${totalWorkers === 1 ? 'profissional' : 'profissionais'} em ${roleLabels.length} linha${roleLabels.length === 1 ? '' : 's'}`,
        `Duração total considerada: ${formatDaysText(maxDays, 'Diárias não informadas')}`,
        `Funções: ${roleSummary}`,
      ],
      subtotal: laborSubtotal,
    },
    logistics: {
      lines: [
        `Duração total considerada: ${formatDaysText(logisticsMaxDays || maxDays, 'Diárias não informadas')}`,
        `Mobilização/Desmobilização: ${logisticsSummary}`,
        `Deslocamentos registrados: ${logisticsTypes.length ? `${logisticsTypes.slice(0, 6).join(', ')}${logisticsTypes.length > 6 ? '...' : ''}` : 'Nenhum deslocamento detalhado'}`,
        `Funções com logística: ${logisticsRoleLabels.length ? `${logisticsRoleLabels.slice(0, 4).join(', ')}${logisticsRoleLabels.length > 4 ? '...' : ''}` : 'Não informado'}`,
        `Logística individual inserida: ${individualLogisticsDetails.length ? `${individualLogisticsDetails.join(' | ')}${rowLogEntries.length > individualLogisticsDetails.length ? '...' : ''}` : 'Sem logística individual detalhada'}`,
        `Itens gerais: ${generalLogisticsLabels.length ? `${generalLogisticsLabels.slice(0, 3).join(', ')}${generalLogisticsLabels.length > 3 ? '...' : ''}` : 'Sem logística geral detalhada'}`,
      ],
      subtotal: logisticsSubtotal,
    },
    otherCosts: {
      lines: [
        `Técnicas/itens: ${otherCostNames.length ? `${otherCostNames.slice(0, 3).join(', ')}${otherCostNames.length > 3 ? '...' : ''}` : 'Itens não detalhados'}`,
        `Insumos/equipamentos: ${directCostSummary}`,
        `Rateios: ${rateioItems.length} registrado${rateioItems.length === 1 ? '' : 's'}`,
      ],
      subtotal: otherCostsSubtotal,
    },
  };
}

function hasMissingPricingSignal(text = '') {
  const normalized = normalizeForCompare(text);
  return !normalized
    || normalized.startsWith('0 profissional')
    || normalized.startsWith('0 logistica')
    || normalized.startsWith('0 item')
    || normalized.startsWith('0 rateio')
    || normalized.includes(': 0 profissional')
    || normalized.includes(': 0 item')
    || normalized.includes(': 0 rateio')
    || normalized.includes('nao encontrado')
    || normalized.includes('nao informado')
    || normalized.includes('nao registrado')
    || normalized.includes('indisponivel')
    || normalized.includes('sem logistica')
    || normalized.includes('nenhum deslocamento')
    || normalized.includes('sem custo')
    || normalized.includes('itens nao detalhados')
    || normalized.includes('funcoes nao informadas')
    || normalized.includes('cargos nao informados')
    || normalized.includes('diarias nao informadas');
}

function buildPricingComparisonResult({ title = '', expected = [], registered = [], subtotal = 0 } = {}) {
  const expectedItems = Array.isArray(expected) ? expected : [];
  const registeredItems = Array.isArray(registered) ? registered : [];
  const mismatch = calculatePricingMismatchPenalty(expectedItems, registeredItems, title);
  const expectedMissingCount = expectedItems.filter(hasMissingPricingSignal).length;
  const registeredMissingCount = registeredItems.filter(hasMissingPricingSignal).length;
  const hasSubtotal = Number(subtotal || 0) > 0;
  const hasRegisteredDetail = registeredItems.some((item) => !hasMissingPricingSignal(item));
  const expectedPenalty = expectedMissingCount * 8;
  const registeredPenalty = registeredMissingCount * 14;
  const subtotalPenalty = hasSubtotal ? 0 : 22;
  const detailPenalty = hasRegisteredDetail ? 0 : 16;
  const score = Math.max(0, Math.min(100, Math.round(100 - expectedPenalty - registeredPenalty - subtotalPenalty - detailPenalty - mismatch.penalty)));
  let summary = 'Preenchimento aderente ao esperado para esta frente.';

  if (mismatch.issues.length) {
    summary = `Divergência: ${mismatch.issues.join('; ')}.`;
  } else if (score < 45) {
    summary = 'Preenchimento insuficiente; faltam sinais registrados para validar o esperado.';
  } else if (score < 70) {
    summary = 'Preenchimento parcial; revise lacunas entre premissas esperadas e registros.';
  } else if (score < 90) {
    summary = 'Boa aderência, com pequenos pontos pendentes para conferir.';
  }

  return { summary, score };
}

function isPdfFile(file) {
  if (!file) return false;
  return file.type === 'application/pdf' || String(file.name || '').toLowerCase().endsWith('.pdf');
}

function parseAssistantResponseJson(rawValue) {
  const raw = String(rawValue || '').trim();
  if (!raw) return null;

  const candidates = [];
  candidates.push(raw);
  if (raw.startsWith('```')) {
    candidates.push(
      raw
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/, '')
        .trim()
    );
  }
  const firstBrace = raw.indexOf('{');
  const lastBrace = raw.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    candidates.push(raw.slice(firstBrace, lastBrace + 1).trim());
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
    } catch (_) {
      // Ignore and try next candidate.
    }
  }

  return null;
}

function normalizeAssistantItem(rawItem, responseField = 'resposta', statusField = 'status') {
  const item = rawItem && typeof rawItem === 'object' && !Array.isArray(rawItem) ? rawItem : {};
  const rawStatus = String(item[statusField] || '').trim().toLowerCase();
  const status = rawStatus === 'ok' ? 'ok' : 'x';
  const resposta = String(item[responseField] || '').trim() || 'Não encontrado';
  return { resposta, status };
}

function humanizeKey(value) {
  return String(value || '')
    .replace(/[_.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function resolveValueByPath(source, path) {
  const steps = String(path || '').split('.').filter(Boolean);
  let cursor = source;
  for (const step of steps) {
    if (!cursor || typeof cursor !== 'object' || Array.isArray(cursor)) return undefined;
    cursor = cursor[step];
  }
  return cursor;
}

function collectAssistantRowsFromParsed(parsed, configuredItems = [], responseField = 'resposta', statusField = 'status') {
  const seen = new Set();
  const rows = [];

  const appendRow = (keyPath, label, rawItem) => {
    const mapKey = String(keyPath || '').trim();
    if (!mapKey || seen.has(mapKey)) return;
    seen.add(mapKey);
    const normalized = normalizeAssistantItem(rawItem, responseField, statusField);
    rows.push({
      key: mapKey,
      label: String(label || mapKey).trim() || mapKey,
      resposta: normalized.resposta,
      status: normalized.status,
    });
  };

  if (Array.isArray(configuredItems) && configuredItems.length) {
    configuredItems.forEach((item) => {
      const key = String(item?.key || '').trim();
      if (!key) return;
      const group = String(item?.group || '').trim();
      const path = group ? `${group}.${key}` : key;
      appendRow(path, item?.label || key, resolveValueByPath(parsed, path));
    });
    return rows;
  }

  const visit = (obj, prefix = '') => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
    Object.entries(obj).forEach(([key, value]) => {
      const currentPath = prefix ? `${prefix}.${key}` : key;
      if (key === 'briefing') return;
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        const hasLeaf = Object.prototype.hasOwnProperty.call(value, responseField)
          || Object.prototype.hasOwnProperty.call(value, statusField);
        if (hasLeaf) {
          appendRow(currentPath, humanizeKey(currentPath), value);
          return;
        }
        visit(value, currentPath);
      }
    });
  };

  visit(parsed);
  return rows;
}

function renderAssistantResponse(assistantResponse = '', configuredItems = [], options = {}) {
  const briefingKey = String(options?.briefingKey || 'briefing').trim() || 'briefing';
  const responseField = String(options?.responseField || 'resposta').trim() || 'resposta';
  const statusField = String(options?.statusField || 'status').trim() || 'status';
  const parsed = parseAssistantResponseJson(assistantResponse);
  if (!parsed) {
    return `<pre class="crosschecking-md-response">${escapeHtml(assistantResponse)}</pre>`;
  }

  const briefing = String(parsed[briefingKey] || parsed.briefing || '').trim() || 'Não encontrado';
  const rows = collectAssistantRowsFromParsed(parsed, configuredItems, responseField, statusField);
  const okRows = rows.filter((row) => row.status === 'ok');
  const pendingRows = rows.filter((row) => row.status !== 'ok');
  const sortedRows = [...okRows, ...pendingRows];
  const completionRatio = rows.length ? Math.round((okRows.length / rows.length) * 100) : 0;
  const hasPendencies = pendingRows.length > 0;
  const overviewTitle = hasPendencies
    ? 'Pendências para validar'
    : 'Sem pendências na leitura do MD';
  const okRatio = rows.length ? Math.max(0, Math.min(100, (okRows.length / rows.length) * 100)) : 0;
  const pendingBadgesHtml = pendingRows
    .map((row) => `
      <span class="crosschecking-ai-pendency-badge" title="${escapeHtml(row.resposta)}">${escapeHtml(row.label)}</span>
    `)
    .join('');
  const rowsHtml = sortedRows.length
    ? sortedRows
      .map((row) => `
        <tr>
          <td class="crosschecking-ai-col-item">${escapeHtml(row.label)}</td>
          <td>${escapeHtml(row.resposta)}</td>
          <td class="crosschecking-ai-col-status">
            <span class="crosschecking-ai-status ${row.status === 'ok' ? 'is-ok' : 'is-x'}">${row.status}</span>
          </td>
        </tr>
      `)
      .join('')
    : `
      <tr>
        <td colspan="3" class="muted">Nenhum item estruturado foi retornado pelo assistente.</td>
      </tr>
    `;

  return `
    <section class="crosschecking-ai-summary">
      <section class="crosschecking-ai-overview ${hasPendencies ? 'is-pending' : 'is-ready'}">
        <div class="crosschecking-ai-overview-copy">
          <p class="crosschecking-ai-overview-kicker">Leitura do memorial</p>
          <h4 class="crosschecking-ai-overview-title">${escapeHtml(overviewTitle)}</h4>
          <div class="crosschecking-ai-briefing">
            <p class="crosschecking-ai-briefing-label">Resumo do MD</p>
            <p class="crosschecking-ai-briefing-text">${escapeHtml(briefing)}</p>
          </div>
          <div class="crosschecking-ai-pendency-badges ${hasPendencies ? '' : 'is-clear'}" aria-label="Pendências do MD">
            ${hasPendencies ? pendingBadgesHtml : '<span class="crosschecking-ai-clear-badge">Sem pendências abertas</span>'}
          </div>
        </div>
        <div class="crosschecking-ai-donut-panel">
          <div
            class="crosschecking-ai-donut"
            style="--ok-ratio: ${okRatio}%;"
            role="img"
            aria-label="Cobertura ${completionRatio}%, ${okRows.length} itens ok e ${pendingRows.length} pendências"
          >
            <span class="crosschecking-ai-donut-value">${completionRatio}%</span>
            <span class="crosschecking-ai-donut-label">Cobertura</span>
          </div>
          <div class="crosschecking-ai-donut-legend">
            <span><i class="is-pending" aria-hidden="true"></i>Pendências: ${pendingRows.length}</span>
            <span><i class="is-ok" aria-hidden="true"></i>Itens ok: ${okRows.length}</span>
          </div>
        </div>
      </section>
      <div class="crosschecking-ai-table-wrap">
        <div class="crosschecking-ai-section-head">
          <div>
            <p class="crosschecking-ai-section-kicker">Leitura completa</p>
            <h5>Itens avaliados</h5>
          </div>
          <p>Tabela consolidada com todos os itens analisados pelo assistente.</p>
        </div>
        <table class="crosschecking-ai-table" aria-label="Análise do memorial descritivo">
          <thead>
            <tr>
              <th>Item analisado</th>
              <th>Resposta</th>
              <th class="crosschecking-ai-col-status">Status</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function renderSegmentedMdAnalysis(segmentedAnalysis = null) {
  const analysis = segmentedAnalysis && typeof segmentedAnalysis === 'object' ? segmentedAnalysis : null;
  if (!analysis) {
    return `
      <section class="crosschecking-ai-empty">
        <p class="crosschecking-ai-empty-kicker">Leitura segmentada</p>
        <h5>Aguardando consolidacao da analise</h5>
        <p>Envie e analise o MD na etapa anterior para gerar a divisão operacional de mão de obra, logística e outros custos.</p>
      </section>
    `;
  }

  const parsed = analysis.parsedResponse && typeof analysis.parsedResponse === 'object'
    ? analysis.parsedResponse
    : parseAssistantResponseJson(analysis.rawResponse || analysis.response || '');
  const status = String(analysis.status || '').trim().toLowerCase();
  const isReady = status === 'completed' && parsed;
  const toneClass = isReady ? 'is-ready' : 'is-pending';
  const description = isReady
    ? 'Leitura adicional focada em mão de obra, logística e outros custos para apoiar a formação de preço.'
    : String(analysis.reason || 'A leitura segmentada não retornou um JSON válido para exibição estruturada.');
  const techniques = Array.isArray(parsed?.tecnicas_citadas_md)
    ? (parsed.tecnicas_citadas_md.filter(Boolean).join(', ') || 'Não encontrado')
    : (parsed?.tecnicas_citadas_md || 'Não encontrado');
  const operationalSummary = String(parsed?.resumo || description).trim();
  const structuredLabor = parsed?.mao_de_obra && typeof parsed.mao_de_obra === 'object' ? parsed.mao_de_obra : {};
  const structuredWorkConditions = structuredLabor.condicoes_trabalho && typeof structuredLabor.condicoes_trabalho === 'object'
    ? structuredLabor.condicoes_trabalho
    : {};
  const structuredSchedule = parsed?.prazo_execucao && typeof parsed.prazo_execucao === 'object' ? parsed.prazo_execucao : {};
  const structuredLogistics = parsed?.logistica && typeof parsed.logistica === 'object' ? parsed.logistica : {};
  const structuredQuoteModel = parsed?.modelo_cotacao && typeof parsed.modelo_cotacao === 'object' ? parsed.modelo_cotacao : {};
  const laborFunctionItems = Array.isArray(structuredLabor.funcoes)
    ? structuredLabor.funcoes
      .map((item) => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
        const role = String(item.funcao || item.role || item.cargo || 'Função').trim() || 'Função';
        const workers = Number(item.quantidade_colaboradores ?? item.workers ?? item.quantidade ?? 0) || 0;
        const days = Number(item.dias ?? item.days ?? item.dias_servico ?? 0) || 0;
        const workerLabel = workers > 0
          ? `${formatCompactNumber(workers)} colaborador${workers === 1 ? '' : 'es'}`
          : 'Qtd. não informada';
        const dayLabel = days > 0 ? ` por ${formatCompactNumber(days)} dia${days === 1 ? '' : 's'}` : '';
        return {
          role,
          workers,
          label: `${role}: ${workerLabel}${dayLabel}`,
        };
      })
      .filter(Boolean)
    : [];
  const explicitLaborWorkersTotal = Number(structuredLabor.total_colaboradores ?? structuredLabor.quantidade_colaboradores ?? 0) || 0;
  const laborWorkersTotal = laborFunctionItems.reduce((sum, item) => sum + (Number(item.workers || 0) || 0), 0) || explicitLaborWorkersTotal;
  const laborWorkersLabel = laborWorkersTotal > 0
    ? `${formatCompactNumber(laborWorkersTotal)} colaborador${laborWorkersTotal === 1 ? '' : 'es'}`
    : 'Não encontrado';
  const laborSummary = String(structuredLabor.resumo || parsed?.colaboradores || '').trim() || 'Não encontrado';
  const scheduleDays = structuredSchedule.dias_totais || structuredSchedule.dias || structuredLabor.prazo_execucao_dias || parsed?.diarias || 'Não encontrado';
  const quoteModelType = String(structuredQuoteModel.tipo || parsed?.modelo_cotacao || '').trim() || 'Não encontrado';
  const workHours = parsePositiveNumber(structuredWorkConditions.carga_horaria_trabalho_horas) || 8;

  const laborItems = [
    { label: 'Tipo de serviço', value: parsed?.tipo_servico || 'Não encontrado', icon: 'tag.svg' },
    { label: 'Fornecimento', value: quoteModelType, icon: 'tag.svg' },
    { label: 'Equipe prevista', value: laborWorkersLabel, list: laborFunctionItems.map((item) => item.label), icon: 'people.svg', expandable: true },
    { label: 'Diárias estimadas', value: scheduleDays, icon: 'calendar.svg' },
  ];
  const laborConditionItems = [
    { label: 'Carga horária de trabalho', value: `${formatCompactNumber(workHours)} horas` },
    { label: 'Periculosidade', value: formatBooleanStatus(structuredWorkConditions.periculosidade) },
    { label: 'Insalubridade', value: formatBooleanStatus(structuredWorkConditions.insalubridade) },
    { label: 'Adicional de embarque', value: formatBooleanStatus(structuredWorkConditions.adicional_embarque) },
    { label: 'Trabalho embarcado', value: formatBooleanStatus(structuredWorkConditions.trabalho_embarcado) },
  ];
  const logisticsItems = [
    { label: 'Cidade de origem', value: parsed?.cidade_origem || 'Belo Horizonte', icon: 'van.svg' },
    { label: 'Cidade de destino', value: parsed?.cidade_destino || 'Não encontrado', icon: 'tag.svg' },
    { label: 'Mobilização', value: structuredLogistics.diaria_mobilizacao ? '+1 diária' : 'Não aplicável', icon: 'calendar.svg' },
  ];
  const logisticsDetailItems = [
    { label: 'Responsável pela alimentação', value: structuredLogistics.responsavel_alimentacao || 'Não identificado' },
  ];
  const otherCostItems = [
    { label: 'Técnicas citadas no MD', value: techniques },
    { label: 'Premissa para custos', value: isReady ? 'Use a leitura acima como base para validar mão de obra, deslocamento, diárias e formação de preço.' : description },
  ];

  const renderLaborCards = (items = []) => items
    .map((item, index) => {
      const listItems = Array.isArray(item.list) ? item.list.filter(Boolean) : [];
      const isTeamCard = Boolean(item.expandable);
      const isExpanded = isTeamCard && state.laborTeamExpanded;
      const detailButtonHtml = isTeamCard
        ? `<button type="button" class="crosschecking-segment-labor__details-btn" data-labor-team-toggle aria-expanded="${isExpanded ? 'true' : 'false'}" aria-label="${isExpanded ? 'Ocultar equipe prevista' : 'Detalhar equipe prevista'}" title="${isExpanded ? 'Ocultar equipe' : 'Detalhar equipe'}">
            <img src="assets/icons/assignment.svg" alt="">
          </button>`
        : '';
      const detailsHtml = isTeamCard && isExpanded
        ? `<ul class="crosschecking-segment-labor__list">${(listItems.length ? listItems : [laborSummary]).map((role) => `<li>${escapeHtml(role)}</li>`).join('')}</ul>`
        : '';
      const valueHtml = `
        <span class="crosschecking-segment-labor__value-row">
          <strong class="crosschecking-segment-labor__value">${escapeHtml(item.value)}</strong>
          ${detailButtonHtml}
        </span>
        ${detailsHtml}
      `;
      return `
        <div class="crosschecking-segment-labor__item ${index === 0 ? 'is-primary' : ''} ${isTeamCard ? 'has-team-toggle' : ''} ${isExpanded ? 'is-expanded' : ''}">
        <span class="crosschecking-segment-labor__icon" aria-hidden="true">
          <img src="assets/icons/${escapeHtml(item.icon || 'people.svg')}" alt="">
        </span>
        <span class="crosschecking-segment-labor__copy">
          <span class="crosschecking-segment-labor__label">${escapeHtml(item.label)}</span>
          ${valueHtml}
        </span>
      </div>
    `;
    })
    .join('');
  const renderLogisticsFlow = (items = []) => items
    .map((item) => `
      <div class="crosschecking-logistics-step">
        <span class="crosschecking-logistics-step__marker" aria-hidden="true">
          <img src="assets/icons/${escapeHtml(item.icon || 'tag.svg')}" alt="">
        </span>
        <span class="crosschecking-logistics-step__copy">
          <span class="crosschecking-logistics-step__label">${escapeHtml(item.label)}</span>
          <strong class="crosschecking-logistics-step__value">${escapeHtml(item.value)}</strong>
        </span>
      </div>
    `)
    .join('');
  const renderCondensedList = (items = []) => `
    <ul class="crosschecking-condensed-list">
      ${items.map((item) => `
        <li>
          <span>${escapeHtml(item.label)}</span>
          <strong>${escapeHtml(item.value)}</strong>
        </li>
      `).join('')}
    </ul>
  `;
  const rawJson = parsed && typeof parsed === 'object'
    ? JSON.stringify(parsed, null, 2)
    : String(analysis.rawResponse || analysis.response || 'Nenhum JSON estruturado retornado.').trim() || 'Nenhum JSON estruturado retornado.';

  return `
    <section class="crosschecking-service-analysis ${toneClass}">
      <section class="crosschecking-service-summary">
        <p class="crosschecking-ai-overview-kicker">Resumo operacional</p>
        <p>${escapeHtml(operationalSummary)}</p>
      </section>

      <section class="crosschecking-service-section">
        <h3>Mão de Obra</h3>
        <div class="crosschecking-segment-labor">
          <div class="crosschecking-segment-labor__rail" aria-hidden="true"></div>
          <div class="crosschecking-segment-labor__grid">
            ${renderLaborCards(laborItems)}
          </div>
        </div>
        ${renderCondensedList(laborConditionItems)}
      </section>

      <section class="crosschecking-service-section">
        <h3>Logística</h3>
        <div class="crosschecking-logistics-flow">
          ${renderLogisticsFlow(logisticsItems)}
        </div>
        ${renderCondensedList(logisticsDetailItems)}
      </section>

      <section class="crosschecking-service-section">
        <h3>Outros custos</h3>
        <div class="crosschecking-other-costs">
          <div class="crosschecking-other-costs__technique">
            <span class="crosschecking-other-costs__icon" aria-hidden="true">
              <img src="assets/icons/sparkle.svg" alt="">
            </span>
            <span>
              <span class="crosschecking-other-costs__label">${escapeHtml(otherCostItems[0].label)}</span>
              <strong class="crosschecking-other-costs__value">${escapeHtml(otherCostItems[0].value)}</strong>
            </span>
          </div>
          <div class="crosschecking-other-costs__note">
            <span class="crosschecking-other-costs__label">${escapeHtml(otherCostItems[1].label)}</span>
            <p>${escapeHtml(otherCostItems[1].value)}</p>
          </div>
        </div>
        <details class="crosschecking-segment-raw">
          <summary>Ver JSON completo</summary>
          <pre>${escapeHtml(rawJson)}</pre>
        </details>
      </section>
    </section>
  `;
}

function renderMdStage() {
  const md = normalizeCrosscheckingData(state.data)?.pipeline?.md || {};
  const assistant = md.assistant || null;
  const historyItems = Array.isArray(md.history) ? md.history : [];
  const latestHistoryItem = historyItems.length ? historyItems[historyItems.length - 1] : null;
  const isReadingMd = Boolean(state.uploadInFlight);
  const extractedText = String(md.extractedText || latestHistoryItem?.extractedText || '').trim();
  const assistantResponse = String(assistant?.response || '').trim();
  const assistantResponseHtml = renderAssistantResponse(assistantResponse, assistant?.analysisItems, assistant);
  const hasMdAnalysis = Boolean(assistantResponse || extractedText || md?.file?.storedName);
  const uploadCardClass = hasMdAnalysis
    ? 'crosschecking-md-card is-compact'
    : 'crosschecking-md-card';
  const uploadedFileName = String(md?.file?.originalName || latestHistoryItem?.fileName || '').trim();

  return `
    <div class="crosschecking-stage-shell">
      <section class="crosschecking-stage-panel" id="crosscheckingStagePanel" role="tabpanel" aria-labelledby="crosschecking-tab-md">
        <div class="${uploadCardClass}">
          <div class="crosschecking-md-card-head">
            <div>
              <h4>Análise do Memorial Descritivo</h4>
              <p class="muted">${hasMdAnalysis ? 'MD importado. Use as opcoes se precisar substituir o arquivo, reanalisar ou revisar o texto extraido.' : 'Solte o PDF do MD e abra as opcoes para rodar a leitura automatica.'}</p>
            </div>
            <div class="crosschecking-md-card-actions">
              ${hasMdAnalysis ? `<span class="crosschecking-md-file-pill">${escapeHtml(uploadedFileName || 'MD analisado')}</span>` : ''}
              <button type="button" class="crosschecking-md-options-btn" id="crosscheckingMdOptionsBtn" aria-label="Opcoes do MD" title="Opcoes do MD">
                <span aria-hidden="true">&#9881;</span>
              </button>
            </div>
          </div>
          <input type="file" id="crosscheckingMdFileInput" accept="application/pdf,.pdf" hidden>
          ${hasMdAnalysis ? '' : `
            <div class="crosschecking-md-dropzone" id="crosscheckingMdDropzone" role="button" tabindex="0" aria-label="Area para arrastar e soltar PDF do memorial descritivo">
              <p class="crosschecking-md-dropzone-title">Arraste e solte o PDF aqui</p>
              <p class="crosschecking-md-dropzone-subtitle">ou abra as opcoes pela engrenagem para selecionar do computador</p>
              <p class="crosschecking-md-dropzone-file" id="crosscheckingMdDropzoneSelectedFile">
                ${state.selectedMdFile ? `${escapeHtml(state.selectedMdFile.name)} (${escapeHtml(formatFileSize(state.selectedMdFile.size))})` : 'Nenhum arquivo selecionado'}
              </p>
            </div>
          `}
          <div class="crosschecking-md-processing ${isReadingMd ? '' : 'is-hidden'}" aria-live="polite">
            <span class="crosschecking-md-processing-icon" aria-hidden="true"></span>
            <div class="crosschecking-md-processing-copy">
              <p class="crosschecking-md-processing-title">Análise do MD em execução</p>
              <p class="crosschecking-md-processing-text">Enviando o arquivo, extraindo o texto e preparando a avaliação automática...</p>
            </div>
          </div>
        </div>
        ${assistantResponse ? assistantResponseHtml : `
          <section class="crosschecking-ai-empty">
            <p class="crosschecking-ai-empty-kicker">Aguardando analise</p>
            <h5>Sem leitura consolidada do MD</h5>
            <p>Depois de soltar ou selecionar o arquivo, use as opções do MD para gerar a leitura das pendências e dos itens avaliados.</p>
          </section>
        `}
      </section>
    </div>
    <div class="crosschecking-options-modal ${state.mdOptionsModalOpen ? '' : 'is-hidden'}" id="crosscheckingMdOptionsModal" role="dialog" aria-modal="true" aria-labelledby="crosscheckingMdOptionsTitle">
      <div class="crosschecking-options-modal-panel">
        <header>
          <div>
            <p class="crosschecking-ai-section-kicker">Opcoes do MD</p>
            <h5 id="crosscheckingMdOptionsTitle">Arquivo e analise</h5>
          </div>
          <button type="button" class="btn sm" id="crosscheckingCloseMdOptionsBtn">Fechar</button>
        </header>
        <div class="crosschecking-options-modal-content">
          <p class="muted">${uploadedFileName ? `Arquivo atual: ${escapeHtml(uploadedFileName)}` : 'Nenhum MD persistido para este negócio.'}</p>
          <p class="crosschecking-md-selected-inline" id="crosscheckingMdSelectedFile">${state.selectedMdFile ? `${escapeHtml(state.selectedMdFile.name)} (${escapeHtml(formatFileSize(state.selectedMdFile.size))})` : 'Nenhum novo arquivo selecionado'}</p>
          <div class="crosschecking-md-upload-row">
            <button type="button" class="btn" id="crosscheckingMdChooseBtn">${hasMdAnalysis ? 'Substituir PDF' : 'Escolher PDF'}</button>
            <button type="button" class="btn primary" id="crosscheckingMdUploadBtn">${hasMdAnalysis ? 'Reanalisar' : 'Analisar'}</button>
            <button type="button" class="btn" id="crosscheckingMdViewExtractedBtn" ${extractedText ? '' : 'disabled'}>Exibir texto extraido</button>
          </div>
        </div>
      </div>
    </div>
    <div class="crosschecking-extracted-modal ${state.extractedTextModalOpen ? '' : 'is-hidden'}" id="crosscheckingExtractedTextModal" role="dialog" aria-modal="true" aria-labelledby="crosscheckingExtractedTextTitle">
      <div class="crosschecking-extracted-modal-panel">
        <header>
          <h5 id="crosscheckingExtractedTextTitle">Texto extraido do MD</h5>
          <button type="button" class="btn sm" id="crosscheckingCloseExtractedTextBtn">Fechar</button>
        </header>
        <div class="crosschecking-extracted-modal-content">
          ${extractedText
      ? `<pre class="crosschecking-extracted-text">${escapeHtml(extractedText)}</pre>`
      : '<p class="muted">Nenhum texto extraido persistido para este MD.</p>'}
        </div>
      </div>
    </div>
  `;
}

function renderSegmentedStage() {
  const md = normalizeCrosscheckingData(state.data)?.pipeline?.md || {};
  const segmentedAnalysis = md.segmentedAnalysis || null;

  return `
    <section class="crosschecking-stage-panel" id="crosscheckingStagePanel" role="tabpanel" aria-labelledby="crosschecking-tab-md_segmented">
      ${renderSegmentedMdAnalysis(segmentedAnalysis)}
    </section>
  `;
}

function renderPricingStage() {
  const pricingState = state.pricingHistogram || {};
  const histogramDocuments = Array.isArray(pricingState.documents) ? pricingState.documents : [];

  if (pricingState.loading || (!pricingState.loaded && !pricingState.error)) {
    return `
      <section class="crosschecking-stage-panel" id="crosscheckingStagePanel" role="tabpanel" aria-labelledby="crosschecking-tab-pricing">
        <section class="crosschecking-ai-empty">
          <p class="crosschecking-ai-empty-kicker">Formação de preço</p>
          <h5>Carregando histogramas salvos</h5>
          <p>Buscando todos os documentos de histograma deste negócio para exibir o JSON consolidado.</p>
        </section>
      </section>
    `;
  }

  if (!histogramDocuments.length) {
    return `
      <section class="crosschecking-stage-panel" id="crosscheckingStagePanel" role="tabpanel" aria-labelledby="crosschecking-tab-pricing">
        <section class="crosschecking-ai-empty">
          <p class="crosschecking-ai-empty-kicker">Formação de preço</p>
          <h5>JSON do histograma indisponível</h5>
          <p>${escapeHtml(pricingState.error || 'Nenhum histograma foi carregado para este negócio.')}</p>
        </section>
      </section>
    `;
  }

  const totalVersions = histogramDocuments.reduce((sum, document) => {
    const versions = Array.isArray(document?.versions) ? document.versions.length : 0;
    return sum + versions;
  }, 0);
  const md = normalizeCrosscheckingData(state.data)?.pipeline?.md || {};
  const expectedFromMd = normalizeCrosscheckingData(state.data)?.pipeline?.pricing?.expectedFromMd || null;
  const segmentedAnalysis = md.segmentedAnalysis || null;
  const segmentedParsed = segmentedAnalysis?.parsedResponse && typeof segmentedAnalysis.parsedResponse === 'object'
    ? segmentedAnalysis.parsedResponse
    : parseAssistantResponseJson(segmentedAnalysis?.rawResponse || segmentedAnalysis?.response || '');
  const expectedLabor = expectedFromMd?.labor && typeof expectedFromMd.labor === 'object' ? expectedFromMd.labor : null;
  const expectedSchedule = expectedFromMd?.schedule && typeof expectedFromMd.schedule === 'object' ? expectedFromMd.schedule : null;
  const expectedLogistics = expectedFromMd?.logistics && typeof expectedFromMd.logistics === 'object' ? expectedFromMd.logistics : null;
  const expectedQuoteModel = expectedFromMd?.quoteModel && typeof expectedFromMd.quoteModel === 'object' ? expectedFromMd.quoteModel : null;
  const segmentedSchedule = segmentedParsed?.prazo_execucao && typeof segmentedParsed.prazo_execucao === 'object' ? segmentedParsed.prazo_execucao : {};
  const segmentedLabor = segmentedParsed?.mao_de_obra && typeof segmentedParsed.mao_de_obra === 'object' ? segmentedParsed.mao_de_obra : {};
  const expectedServiceDays = parsePositiveNumber(expectedSchedule?.serviceDays || segmentedSchedule.dias_servico || segmentedLabor.prazo_execucao_dias);
  const expectedAdditionalDays = parsePositiveNumber(
    expectedSchedule?.additionalDays
    ?? expectedLogistics?.additionalDays
    ?? segmentedParsed?.logistica?.dias_adicionais
  );
  const expectedTotalDays = parsePositiveNumber(expectedSchedule?.totalDays || expectedSchedule?.days || segmentedSchedule.dias_totais || segmentedSchedule.dias || segmentedParsed?.diarias);
  const expectedDurationLabel = formatServiceDuration({
    serviceDays: expectedServiceDays,
    additionalDays: expectedAdditionalDays,
    totalDays: expectedTotalDays,
  });
  const expectedMobilizationDays = parsePositiveNumber(expectedLogistics?.mobilizationDays || segmentedParsed?.logistica?.dias_mobilizacao);
  const expectedDemobilizationDays = parsePositiveNumber(expectedLogistics?.demobilizationDays || segmentedParsed?.logistica?.dias_desmobilizacao);
  const expectedOutsideBh = parseBooleanLike(expectedLogistics?.outsideBh) || parseBooleanLike(segmentedParsed?.logistica?.fora_bh);
  const expectedLogisticsDisplacements = [
    expectedOutsideBh ? 'fora de BH' : 'local/BH',
    expectedLogistics?.mobilizationDaily || expectedMobilizationDays > 0 ? `${formatCompactNumber(expectedMobilizationDays || 1)} diária mobilização` : '',
    expectedLogistics?.demobilizationDaily || expectedDemobilizationDays > 0 ? `${formatCompactNumber(expectedDemobilizationDays || 1)} diária desmobilização` : '',
    expectedOutsideBh ? 'avaliar veículo/aéreo/ônibus/uber e hospedagem conforme distância' : '',
  ].filter(Boolean);
  const expectedTechniques = Array.isArray(expectedFromMd?.techniques)
    ? expectedFromMd.techniques
      .map((item) => String(item?.name || item || '').trim())
      .filter(Boolean)
      .join(', ')
    : '';
  const expectedLaborFunctions = Array.isArray(expectedLabor?.functions)
    ? expectedLabor.functions
      .map((item) => {
        const days = parsePositiveNumber(item.days);
        const additionalDays = parsePositiveNumber(item.additionalDays);
        const suffix = additionalDays > 0 ? ` (inclui ${formatCompactNumber(additionalDays)} de mob./desmob.)` : '';
        return `${item.role || 'Função'}: ${formatCompactNumber(item.workers || 0)} ${Number(item.workers || 0) === 1 ? 'profissional' : 'profissionais'} por ${formatCompactNumber(days)} dia${days === 1 ? '' : 's'}${suffix}`;
      })
      .slice(0, 3)
    : [];
  const expectedFunctionsLabel = expectedLaborFunctions.length
    ? `${expectedLaborFunctions.join('; ')}${Array.isArray(expectedLabor?.functions) && expectedLabor.functions.length > expectedLaborFunctions.length ? '...' : ''}`
    : 'Funções não informadas';
  const expectedPricing = {
    labor: [
      `Equipe: ${expectedLabor?.summary || segmentedParsed?.mao_de_obra?.resumo || segmentedParsed?.colaboradores || 'Não encontrado'}`,
      `Duração total considerada: ${expectedDurationLabel}`,
      `Funções: ${expectedFunctionsLabel}`,
      `Tipo/fornecimento: ${expectedFromMd?.serviceType || segmentedParsed?.tipo_servico || 'Não encontrado'} / ${expectedQuoteModel?.type || segmentedParsed?.modelo_cotacao?.tipo || segmentedParsed?.modelo_cotacao || 'Não encontrado'}`,
    ],
    logistics: [
      `Origem/Destino: ${expectedLogistics?.originCity || segmentedParsed?.cidade_origem || 'Belo Horizonte'} -> ${expectedLogistics?.destinationCity || segmentedParsed?.cidade_destino || segmentedParsed?.local_execucao || 'Não encontrado'}`,
      `Mobilização/Desmobilização: ${expectedLogistics?.mobilizationDaily || expectedMobilizationDays > 0 ? `+${formatCompactNumber(expectedMobilizationDays || 1)} diária mobilização` : 'mobilização não aplicável'} / ${expectedLogistics?.demobilizationDaily || expectedDemobilizationDays > 0 ? `+${formatCompactNumber(expectedDemobilizationDays || 1)} diária desmobilização` : 'desmobilização não aplicável'}`,
      `Duração total considerada: ${expectedDurationLabel}`,
      `Deslocamentos esperados: ${expectedLogisticsDisplacements.length ? expectedLogisticsDisplacements.join(', ') : 'Não encontrado'}`,
      `Execução: ${expectedSchedule?.executionDate || segmentedParsed?.data_execucao || 'Não encontrado'}`,
    ],
    otherCosts: [
      `Técnicas/itens: ${expectedTechniques || (Array.isArray(segmentedParsed?.tecnicas_citadas_md) ? (segmentedParsed.tecnicas_citadas_md.filter(Boolean).join(', ') || 'Não encontrado') : (segmentedParsed?.tecnicas_citadas_md || 'Não encontrado'))}`,
      'Insumos/equipamentos: validar insumos, ensaios, equipamentos e itens associados à técnica.',
      'Rateios: validar apenas se aplicável ao atendimento.',
    ],
  };
  const registeredPricing = summarizeHistogramDocumentsForComparison(histogramDocuments);
  const comparisonRows = [
    {
      title: 'Mão de obra',
      icon: 'people.svg',
      expected: expectedPricing.labor,
      registered: registeredPricing.labor.lines,
      subtotal: registeredPricing.labor.subtotal,
    },
    {
      title: 'Logística',
      icon: 'van.svg',
      expected: expectedPricing.logistics,
      registered: registeredPricing.logistics.lines,
      subtotal: registeredPricing.logistics.subtotal,
    },
    {
      title: 'Outros custos',
      icon: 'coins.svg',
      expected: expectedPricing.otherCosts,
      registered: registeredPricing.otherCosts.lines,
      subtotal: registeredPricing.otherCosts.subtotal,
    },
  ].map((row) => ({
    ...row,
    comparison: buildPricingComparisonResult(row),
  }));
  const averageScore = comparisonRows.length
    ? Math.round(comparisonRows.reduce((sum, row) => sum + Number(row.comparison?.score || 0), 0) / comparisonRows.length)
    : 0;
  const renderComparisonList = (items = []) => `
    <ul>
      ${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
    </ul>
  `;
  const comparisonHtml = comparisonRows.map((row) => `
    <article class="crosschecking-pricing-compare-row">
      <div class="crosschecking-pricing-compare-title">
        <span class="crosschecking-pricing-compare-icon" aria-hidden="true">
          <img src="assets/icons/${escapeHtml(row.icon)}" alt="">
        </span>
        <strong>${escapeHtml(row.title)}</strong>
      </div>
      <div class="crosschecking-pricing-compare-side">
        <span class="crosschecking-pricing-compare-kicker">Esperado para a formação</span>
        ${renderComparisonList(row.expected)}
      </div>
      <div class="crosschecking-pricing-compare-side is-registered">
        <span class="crosschecking-pricing-compare-kicker">Registrado pelos usuários</span>
        ${renderComparisonList(row.registered)}
        <span class="crosschecking-pricing-subtotal">${escapeHtml(formatCurrency(row.subtotal))}</span>
      </div>
      <div class="crosschecking-pricing-compare-side is-result">
        <span class="crosschecking-pricing-compare-kicker">Comparação</span>
        <p>${escapeHtml(row.comparison.summary)}</p>
        <span class="crosschecking-pricing-score" aria-label="Nota ${Number(row.comparison.score || 0)} de 100">${Number(row.comparison.score || 0)}</span>
      </div>
    </article>
  `).join('');
  const businessTitle = String(state.business?.title || '').trim();
  const combinedPayload = {
    businessId: String(state.businessId || state.business?._id || '').trim(),
    businessTitle,
    histogramCount: histogramDocuments.length,
    histograms: histogramDocuments,
  };
  const rawJson = JSON.stringify(combinedPayload, null, 2);
  const histogramTitleChips = histogramDocuments
    .map((document, index) => {
      const title = String(document?.title || `Histograma ${index + 1}`).trim() || `Histograma ${index + 1}`;
      return `<span class="crosschecking-json-chip">${escapeHtml(title)}</span>`;
    })
    .join('');

  return `
    <section class="crosschecking-stage-panel" id="crosscheckingStagePanel" role="tabpanel" aria-labelledby="crosschecking-tab-pricing">
      <section class="crosschecking-json-card">
        <div class="crosschecking-json-head">
          <div>
            <p class="crosschecking-ai-section-kicker">Formação de preço</p>
            <h5>Comparação com os histogramas</h5>
          </div>
          <div class="crosschecking-pricing-head-actions">
            <button type="button" class="btn sm crosschecking-pricing-run-btn" id="crosscheckingRunPricingComparisonBtn" ${pricingState.loading ? 'disabled' : ''}>
              <img src="assets/icons/bolt.svg" alt="" aria-hidden="true">
              <span>Rodar comparação</span>
            </button>
            <div class="crosschecking-pricing-average" aria-label="Nota média do crosschecking ${averageScore} de 100">
              <span>Nota média</span>
              <strong>${averageScore}</strong>
            </div>
          </div>
        </div>
        <p class="crosschecking-pricing-description">Resumo lado a lado entre o esperado a partir do MD, o que foi registrado nas formações de preço e a avaliação de preenchimento.</p>
        <div class="crosschecking-json-meta">
          <span class="crosschecking-json-chip">${histogramDocuments.length} histograma${histogramDocuments.length === 1 ? '' : 's'}</span>
          <span class="crosschecking-json-chip">${totalVersions} vers${totalVersions === 1 ? 'ão' : 'ões'}</span>
          <span class="crosschecking-json-chip">${registeredPricing.sourceCount} considerado${registeredPricing.sourceCount === 1 ? '' : 's'}</span>
          ${businessTitle ? `<span class="crosschecking-json-chip">${escapeHtml(businessTitle)}</span>` : ''}
          ${histogramTitleChips}
        </div>
        ${pricingState.error ? `<p class="crosschecking-json-note">${escapeHtml(pricingState.error)}</p>` : ''}
        ${registeredPricing.ignoredCount ? `<p class="crosschecking-json-note">${registeredPricing.ignoredCount} histograma${registeredPricing.ignoredCount === 1 ? '' : 's'} fora do total ${registeredPricing.ignoredCount === 1 ? 'foi ignorado' : 'foram ignorados'} na comparação.</p>` : ''}
        <section class="crosschecking-pricing-compare">
          ${comparisonHtml}
        </section>
        <details class="crosschecking-segment-raw">
          <summary>Ver JSON consolidado</summary>
          <pre>${escapeHtml(rawJson)}</pre>
        </details>
      </section>
    </section>
  `;
}

function renderUnderDevelopmentStage() {
  const stage = getStageById();
  return `
    <section class="crosschecking-stage-panel is-placeholder" id="crosscheckingStagePanel" role="tabpanel" aria-labelledby="crosschecking-tab-${stage.id}">
      <h4>${stage?.title || 'Etapa'} - em desenvolvimento</h4>
      <p class="muted">${escapeHtml(stage?.placeholder || 'Esta etapa do pipeline sera implementada na proxima fase.')}</p>
    </section>
  `;
}

function renderBody() {
  if (!elements.content) return;

  let stageContent = '';
  if (state.activeStage === 'md') {
    stageContent = renderMdStage();
  } else if (state.activeStage === 'md_segmented') {
    stageContent = renderSegmentedStage();
  } else if (state.activeStage === 'pricing') {
    stageContent = renderPricingStage();
  } else {
    stageContent = renderUnderDevelopmentStage();
  }

  elements.content.innerHTML = `
    <div class="crosschecking-pipeline">
      <div class="crosschecking-stage-list" role="tablist" aria-label="Etapas do crosschecking">${renderStageTabs()}</div>
      <div class="crosschecking-stage-content">${stageContent}</div>
    </div>
  `;

  const stageButtons = elements.content.querySelectorAll('[data-cross-stage]');
  stageButtons.forEach((button) => {
    button.addEventListener('click', () => {
      setActiveStage(String(button.dataset.crossStage || 'md'));
    });
    button.addEventListener('keydown', (event) => {
      const currentIndex = STAGES.findIndex((item) => item.id === String(button.dataset.crossStage || ''));
      if (currentIndex < 0) return;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        const next = STAGES[(currentIndex + 1) % STAGES.length];
        setActiveStage(next.id);
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        const previous = STAGES[(currentIndex - 1 + STAGES.length) % STAGES.length];
        setActiveStage(previous.id);
      }
    });
  });

  const uploadBtn = document.getElementById('crosscheckingMdUploadBtn');
  const input = document.getElementById('crosscheckingMdFileInput');
  const chooseBtn = document.getElementById('crosscheckingMdChooseBtn');
  const optionsBtn = document.getElementById('crosscheckingMdOptionsBtn');
  const optionsModal = document.getElementById('crosscheckingMdOptionsModal');
  const closeOptionsBtn = document.getElementById('crosscheckingCloseMdOptionsBtn');
  const viewExtractedBtn = document.getElementById('crosscheckingMdViewExtractedBtn');
  const dropzone = document.getElementById('crosscheckingMdDropzone');
  const selectedFileEls = [
    document.getElementById('crosscheckingMdSelectedFile'),
    document.getElementById('crosscheckingMdDropzoneSelectedFile'),
  ].filter(Boolean);
  const extractedModal = document.getElementById('crosscheckingExtractedTextModal');
  const closeExtractedModalBtn = document.getElementById('crosscheckingCloseExtractedTextBtn');
  const laborTeamToggleBtn = elements.content.querySelector('[data-labor-team-toggle]');
  const pricingComparisonBtn = elements.content.querySelector('#crosscheckingRunPricingComparisonBtn');

  if (laborTeamToggleBtn) {
    laborTeamToggleBtn.addEventListener('click', () => {
      state.laborTeamExpanded = !state.laborTeamExpanded;
      renderBody();
    });
  }

  if (pricingComparisonBtn) {
    pricingComparisonBtn.addEventListener('click', () => {
      void runPricingComparisonAnalysis();
    });
  }

  if (viewExtractedBtn) {
    viewExtractedBtn.addEventListener('click', () => {
      state.extractedTextModalOpen = true;
      state.mdOptionsModalOpen = false;
      renderBody();
    });
  }

  if (optionsBtn) {
    optionsBtn.addEventListener('click', () => {
      state.mdOptionsModalOpen = true;
      renderBody();
    });
  }

  if (closeOptionsBtn) {
    closeOptionsBtn.addEventListener('click', () => {
      state.mdOptionsModalOpen = false;
      renderBody();
    });
  }

  if (optionsModal) {
    optionsModal.addEventListener('click', (event) => {
      if (event.target === optionsModal) {
        state.mdOptionsModalOpen = false;
        renderBody();
      }
    });
  }

  if (closeExtractedModalBtn) {
    closeExtractedModalBtn.addEventListener('click', () => {
      state.extractedTextModalOpen = false;
      renderBody();
    });
  }

  if (extractedModal) {
    extractedModal.addEventListener('click', (event) => {
      if (event.target === extractedModal) {
        state.extractedTextModalOpen = false;
        renderBody();
      }
    });
  }

  if (uploadBtn && input && chooseBtn) {
    const updateSelectedFile = (file) => {
      state.selectedMdFile = file || null;
      const selectedText = state.selectedMdFile
        ? `${state.selectedMdFile.name} (${formatFileSize(state.selectedMdFile.size)})`
        : 'Nenhum arquivo selecionado';
      selectedFileEls.forEach((selectedFileEl) => {
        selectedFileEl.textContent = selectedText;
      });
    };

    chooseBtn.disabled = Boolean(state.uploadInFlight);
    uploadBtn.disabled = Boolean(state.uploadInFlight);

    chooseBtn.addEventListener('click', () => {
      if (state.uploadInFlight) return;
      input.click();
    });

    input.addEventListener('change', () => {
      const file = input.files?.[0] || null;
      if (!file) {
        updateSelectedFile(null);
        return;
      }
      if (!isPdfFile(file)) {
        updateSelectedFile(null);
        input.value = '';
        setSaveStatus('Apenas arquivo PDF e permitido para a analise do MD.', true);
        return;
      }
      updateSelectedFile(file);
      setSaveStatus('Arquivo pronto para analise.');
    });

    if (dropzone) {
      dropzone.addEventListener('click', () => {
        if (state.uploadInFlight) return;
        input.click();
      });
      dropzone.addEventListener('keydown', (event) => {
        if (state.uploadInFlight) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          input.click();
        }
      });

      ['dragenter', 'dragover'].forEach((eventName) => {
        dropzone.addEventListener(eventName, (event) => {
          event.preventDefault();
          if (state.uploadInFlight) return;
          dropzone.classList.add('is-dragover');
        });
      });
      ['dragleave', 'drop'].forEach((eventName) => {
        dropzone.addEventListener(eventName, (event) => {
          event.preventDefault();
          dropzone.classList.remove('is-dragover');
        });
      });
      dropzone.addEventListener('drop', (event) => {
        if (state.uploadInFlight) return;
        const file = event.dataTransfer?.files?.[0] || null;
        if (!file) return;
        if (!isPdfFile(file)) {
          updateSelectedFile(null);
          input.value = '';
          setSaveStatus('Apenas arquivo PDF e permitido para a analise do MD.', true);
          return;
        }
        updateSelectedFile(file);
        setSaveStatus('Arquivo pronto para analise.');
      });
    }

    uploadBtn.addEventListener('click', async () => {
      const file = state.selectedMdFile || input.files?.[0] || null;
      if (!file) {
        setSaveStatus('Solte ou selecione um arquivo PDF antes de analisar.', true);
        return;
      }
      const isPdf = isPdfFile(file);
      if (!isPdf) {
        setSaveStatus('Apenas arquivo PDF e permitido para a analise do MD.', true);
        return;
      }

      try {
        setSaveStatus('Arquivo enviado. Análise do MD em andamento...');
        state.uploadInFlight = businessService.uploadCrosscheckingMd(state.businessId, file);
        renderBody();
        const result = await state.uploadInFlight;

        if (result?.business && typeof result.business === 'object') {
          state.business = result.business;
          if (typeof state.onBusinessUpdated === 'function') {
            state.onBusinessUpdated(result.business);
          }
        }

        state.data = normalizeCrosscheckingData(
          result?.crosschecking
          || result?.business?.others?.crosschecking
          || state.data
        );
        updateSelectedFile(null);
        input.value = '';

        setSaveStatus('Análise do MD concluída.');
        state.mdOptionsModalOpen = false;
        updateTriggerBadge();
        renderBody();
      } catch (error) {
        setSaveStatus(error?.message || 'Falha ao analisar o MD.', true);
      } finally {
        state.uploadInFlight = null;
        renderBody();
      }
    });
  }
}

function openModal() {
  if (!elements.modal || !state.businessId) return;
  elements.modal.hidden = false;
  renderBody();
}

function closeModal() {
  if (!elements.modal) return;
  state.extractedTextModalOpen = false;
  state.mdOptionsModalOpen = false;
  state.laborTeamExpanded = false;
  elements.modal.hidden = true;
}

function bindEvents() {
  if (state.bound) return;
  elements.openBtn?.addEventListener('click', openModal);
  elements.closeBtn?.addEventListener('click', closeModal);
  elements.closeFooterBtn?.addEventListener('click', closeModal);
  elements.modal?.addEventListener('click', (event) => {
    if (event.target === elements.modal) closeModal();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && elements.modal && !elements.modal.hidden) {
      closeModal();
    }
  });
  state.bound = true;
}

function initialize({ businessId = '', business = null, documents = [], onBusinessUpdated = null } = {}) {
  cacheElements();
  if (!elements.openBtn || !elements.modal || !elements.content) return;

  state.businessId = String(businessId || business?._id || '').trim();
  state.business = business || null;
  state.documents = Array.isArray(documents) ? [...documents] : [];
  state.data = normalizeCrosscheckingData(state.business?.others?.crosschecking);
  state.activeStage = 'md';
  state.selectedMdFile = null;
  state.extractedTextModalOpen = false;
  state.mdOptionsModalOpen = false;
  state.laborTeamExpanded = false;
  state.uploadInFlight = null;
  state.pricingHistogram = {
    loaded: false,
    loading: false,
    error: '',
    summaries: [],
    documents: [],
    failedCount: 0,
  };
  state.onBusinessUpdated = typeof onBusinessUpdated === 'function' ? onBusinessUpdated : null;

  if (elements.subtitle) {
    elements.subtitle.textContent = '';
    elements.subtitle.hidden = true;
  }

  bindEvents();
  renderBody();
  updateTriggerBadge();
  setSaveStatus('Solte um PDF do MD e clique em Analisar para iniciar a leitura.');
}

async function flushPendingSave() {
  if (state.uploadInFlight) {
    await state.uploadInFlight;
  }
}

function getData() {
  return normalizeCrosscheckingData(state.data);
}

export const CrosscheckingPipelineView = {
  initialize,
  flushPendingSave,
  getData,
  getCompletionStatus,
};
