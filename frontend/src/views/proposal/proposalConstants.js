export const HEADER_FIELDS = new Set(['proposalNumber', 'clientName', 'emissionDate']);

export const DEFAULT_PROPOSAL_COVER = Object.freeze({
  id: '__default_cover__',
  name: 'CAPA PADRAO',
  filename: 'CAPA - IRIS.png',
  url: '/public/assets/capas/CAPA%20-%20IRIS.png',
});

export const DEFAULT_TECHNICIAN = Object.freeze({
  name: 'Vitor Limongi',
  phone: '31 986990513',
  email: 'vlaraujo@isqbrasil.com.br',
});

export const PROPOSAL_DOCUMENT_CATEGORIES = Object.freeze([
  Object.freeze({
    key: 'curriculos',
    label: 'Curriculos',
    previewLabel: 'Curriculos selecionados',
    emptyLabel: 'Nenhum curriculo disponivel em backend/data/proposal-documents/curriculos.',
  }),
  Object.freeze({
    key: 'atestados',
    label: 'Atestados de capacidade tecnica',
    previewLabel: 'Atestados de capacidade tecnica selecionados',
    emptyLabel: 'Nenhum atestado disponivel em backend/data/proposal-documents/atestados.',
  }),
  Object.freeze({
    key: 'declaracoes',
    label: 'Declaracoes',
    previewLabel: 'Declaracoes selecionadas',
    emptyLabel: 'Nenhuma declaracao disponivel em backend/data/proposal-documents/declaracoes.',
  }),
]);

export const PROPOSAL_FORM_SECTION_KEYS = Object.freeze([
  'identificacao',
  'equipe',
  'projeto',
  'proposta',
  'condicoes',
  'valorTabela',
  'planoMedicao',
  'anexos',
  'curriculos',
]);

export const CUSTOM_ITEM_SECTION_KEYS = new Set(['projeto', 'proposta', 'condicoes', 'anexos']);

export const PROPOSAL_CONTENT_ITEMS = Object.freeze([
  Object.freeze({ key: 'servicoDesc', label: 'Descricao do servico', sectionKey: 'projeto' }),
  Object.freeze({ key: 'objetivo', label: 'Objetivo', sectionKey: 'projeto' }),
  Object.freeze({ key: 'metodologia', label: 'Metodologia', sectionKey: 'projeto' }),
  Object.freeze({ key: 'escopo', label: 'Escopo', sectionKey: 'proposta' }),
  Object.freeze({ key: 'foraEscopo', label: 'Fora de escopo', sectionKey: 'proposta' }),
  Object.freeze({ key: 'entregaveis', label: 'Entregaveis', sectionKey: 'proposta' }),
  Object.freeze({ key: 'premissas', label: 'Premissas', sectionKey: 'proposta' }),
  Object.freeze({ key: 'subcontratacao', label: 'Subcontratacao', sectionKey: 'proposta' }),
  Object.freeze({ key: 'episConsiderados', label: 'EPIs considerados', sectionKey: 'proposta' }),
  Object.freeze({ key: 'responsabilidadesIsq', label: 'Responsabilidades ISQ', sectionKey: 'proposta' }),
  Object.freeze({ key: 'responsabilidadesCliente', label: 'Responsabilidades da contratante', sectionKey: 'proposta' }),
  Object.freeze({ key: 'organograma', label: 'Organograma', sectionKey: 'proposta' }),
  Object.freeze({ key: 'prazosValor', label: 'Prazos e valor', sectionKey: 'condicoes' }),
  Object.freeze({ key: 'condicoesComerciais', label: 'Condicoes comerciais', sectionKey: 'condicoes' }),
  Object.freeze({ key: 'planoMedicao', label: 'Plano de medicao', sectionKey: 'condicoes' }),
  Object.freeze({ key: 'jurosMultas', label: 'Juros e multas', sectionKey: 'condicoes' }),
  Object.freeze({ key: 'notasComerciais', label: 'Notas comerciais', sectionKey: 'condicoes' }),
  Object.freeze({ key: 'anexos', label: 'Anexos da proposta', sectionKey: 'anexos' }),
  Object.freeze({ key: 'curriculos', label: 'Documentacao relevante', sectionKey: 'curriculos' }),
]);

export const PROPOSAL_PATTERN_FIELD_MAP = Object.freeze([
  { key: 'escopo', path: ['narrative', 'scope'] },
  { key: 'foraEscopo', path: ['narrative', 'outOfScope'] },
  { key: 'metodologiaIntro', path: ['others', 'methodologyIntro'] },
  { key: 'metodologiaEtapas', path: ['others', 'methodologySteps'] },
  { key: 'subcontratacao', path: ['others', 'subcontracting'] },
  { key: 'episConsiderados', path: ['others', 'consideredEpis'] },
  { key: 'organograma', path: ['others', 'organogram'] },
  { key: 'anexos', path: ['others', 'attachments'] },
  { key: 'entregaveis', path: ['narrative', 'deliverables'] },
  { key: 'premissas', path: ['narrative', 'assumptions'] },
  { key: 'responsabilidadesIsq', path: ['responsabilities', 'provider'] },
  { key: 'responsabilidadesCliente', path: ['responsabilities', 'client'] },
]);

export const VALUE_TABLE_COLUMNS = Object.freeze(['item', 'quantity', 'unitPrice', 'total']);

export const VALUE_TABLE_COLUMN_LABELS = Object.freeze({
  item: 'Item',
  quantity: 'Quantidade',
  unitPrice: 'Valor Unitario',
  total: 'Valor total',
});

export const DEFAULT_COMMERCIAL_TERMS = Object.freeze({
  paymentTermDays: '30',
  proposalValidityDays: '30',
  documentEvaluationDays: '5',
  lateFees: 'No caso de atraso:\nJuros: 0,2% ao dia\nMulta: 5% do valor da proposta',
  reajusteIndex: 'IPCA a cada 12 meses',
});

export const DEFAULT_EXECUTION_TERMS = Object.freeze({
  mobilization: '15 dias',
  workJourney: '8H/dia, seg a sex',
});

export const DEFAULT_MEASUREMENT_PLAN = Object.freeze([
  Object.freeze({ stage: 'Apos emissao do PC', percent: 30 }),
  Object.freeze({ stage: 'Apos desmobilizacao', percent: 60 }),
  Object.freeze({ stage: 'Apos entrega dos relatorios', percent: 10 }),
]);

export const PROPOSAL_INDEX_SECTIONS = Object.freeze([
  Object.freeze({
    key: 'isq',
    number: '01',
    title: 'ISQ',
    subtitleItems: Object.freeze([
      Object.freeze({ label: 'O ISQ', anchorSelector: '[data-index-anchor="isq"]' }),
      Object.freeze({ label: 'ISQ no mundo', anchorSelector: '.proposal-sheet-image-full img[src*="ISQ%20No%20munto.jpg"]' }),
    ]),
    anchorSelector: '[data-index-anchor="isq"]',
  }),
  Object.freeze({
    key: 'projeto',
    number: '02',
    title: 'O PROJETO',
    subtitleItems: Object.freeze([
      Object.freeze({ label: 'Descricao do servico', anchorSelector: '#bind-servicoDesc' }),
      Object.freeze({ label: 'Objetivo', anchorSelector: '#bind-objetivo' }),
      Object.freeze({ label: 'Metodologia', anchorSelector: '#bind-metodologiaEtapas' }),
    ]),
  }),
  Object.freeze({
    key: 'proposta',
    number: '03',
    title: 'A PROPOSTA',
    subtitleItems: Object.freeze([
      Object.freeze({ label: 'Escopo', anchorSelector: '#bind-escopo' }),
      Object.freeze({ label: 'Fora de escopo', anchorSelector: '#bind-foraEscopo' }),
      Object.freeze({ label: 'Entregaveis', anchorSelector: '#bind-entregaveis' }),
      Object.freeze({ label: 'Premissas', anchorSelector: '#bind-premissas' }),
      Object.freeze({ label: 'Subcontratacao', anchorSelector: '#bind-subcontratacao' }),
      Object.freeze({ label: 'EPIs considerados', anchorSelector: '#bind-episConsiderados' }),
      Object.freeze({ label: 'Responsabilidades ISQ', anchorSelector: '#bind-responsabilidadesIsq' }),
      Object.freeze({ label: 'Responsabilidades da contratante', anchorSelector: '#bind-responsabilidadesCliente' }),
      Object.freeze({ label: 'Organograma', anchorSelector: '#bind-organograma' }),
    ]),
  }),
  Object.freeze({
    key: 'condicoes',
    number: '04',
    title: 'CONDICOES',
    subtitleItems: Object.freeze([
      Object.freeze({ label: 'Prazos e valor', anchorSelector: '#bind-prazoExecucao' }),
      Object.freeze({ label: 'Condicoes comerciais', anchorSelector: '#bind-prazoPagamentoDias' }),
      Object.freeze({ label: 'Plano de medicao', anchorSelector: '#bind-measurementPlan' }),
      Object.freeze({ label: 'Juros e multas', anchorSelector: '#bind-jurosMultas' }),
      Object.freeze({ label: 'Notas comerciais', anchorSelector: '#bind-notasComerciais' }),
    ]),
  }),
  Object.freeze({
    key: 'anexos',
    number: '05',
    title: 'ANEXOS',
    hideWhenMissing: true,
    subtitleItems: Object.freeze([
      Object.freeze({ label: 'Anexos da proposta', anchorSelector: '#bind-anexos' }),
    ]),
  }),
  Object.freeze({
    key: 'curriculos',
    number: '06',
    title: 'DOCUMENTACAO RELEVANTE',
    hideWhenMissing: true,
    subtitleItems: Object.freeze([
      Object.freeze({ label: 'Curriculos', anchorSelector: '#bind-documents-curriculos-list' }),
      Object.freeze({ label: 'Atestados de capacidade tecnica', anchorSelector: '#bind-documents-atestados-list' }),
      Object.freeze({ label: 'Declaracoes', anchorSelector: '#bind-documents-declaracoes-list' }),
    ]),
  }),
  Object.freeze({
    key: 'garantias',
    number: '07',
    title: 'GARANTIAS',
    subtitleItems: Object.freeze([
      Object.freeze({ label: 'Seguro de responsabilidade civil', anchorSelector: '.proposal-section-garantias .doc-block-garantias p:nth-of-type(1)' }),
      Object.freeze({ label: 'Gestao da qualidade', anchorSelector: '.proposal-section-garantias .doc-block-garantias p:nth-of-type(2)' }),
      Object.freeze({ label: 'Certificacoes e selos', anchorSelector: '.proposal-section-garantias .garantias-selos' }),
    ]),
  }),
]);

export const EXPORT_SCALE = 2;
export const A4_MM_WIDTH = 210;
export const A4_MM_HEIGHT = 297;
