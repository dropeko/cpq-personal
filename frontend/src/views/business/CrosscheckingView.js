import { businessService } from '../../services/businessService.js';

const YES_NO_OPTIONS = [
  { value: '', label: 'Selecione' },
  { value: 'sim', label: 'Sim' },
  { value: 'nao', label: 'Nao' },
];

const YES_NO_UNDEFINED_OPTIONS = [
  { value: '', label: 'Selecione' },
  { value: 'sim', label: 'Sim' },
  { value: 'nao', label: 'Nao' },
  { value: 'indefinido', label: 'Indefinido' },
];

export const CROSSCHECKING_SECTIONS = [
  {
    id: 'opportunity',
    title: '1. Resumo da Oportunidade',
    fields: [
      { key: 'opportunitySummary', label: 'Resumo da oportunidade', type: 'textarea', size: 'medium' },
      { key: 'contractDynamics', label: 'Dinamica do contrato', type: 'textarea', size: 'medium' },
    ],
  },
  {
    id: 'customer',
    title: 'Informacoes do Cliente',
    fields: [
      { key: 'customerQna', label: 'Perguntas feitas ao cliente e respostas do cliente', type: 'textarea', size: 'medium' },
    ],
  },
  {
    id: 'risks',
    title: '2. Riscos',
    fields: [
      { key: 'identifiedRisks', label: 'Riscos identificados', type: 'textarea', size: 'medium' },
      { key: 'contractReceived', label: 'Contrato recebido?', type: 'select', options: YES_NO_OPTIONS },
    ],
  },
  {
    id: 'staff',
    title: '3. Requisitos de Pessoal',
    fields: [
      { key: 'staffHistogram', label: 'Histograma', type: 'textarea', size: 'small' },
      { key: 'requiredCertifications', label: 'Certificacoes exigidas', type: 'textarea', size: 'small' },
      { key: 'minimumQualifications', label: 'Qualificacoes e experiencias minimas', type: 'textarea', size: 'small' },
      { key: 'pjHiringAllowed', label: 'Contratacao via PJ e permitida?', type: 'select', options: YES_NO_UNDEFINED_OPTIONS },
      {
        key: 'pjPremisesRegistered',
        label: 'Se sim ou indefinido, foi registrada nas premissas?',
        type: 'select',
        options: YES_NO_OPTIONS,
        visibleWhen: data => ['sim', 'indefinido'].includes(String(data.pjHiringAllowed || '')),
      },
      { key: 'needsSafetyTechnician', label: 'Tecnico de seguranca e necessario?', type: 'select', options: YES_NO_OPTIONS },
      { key: 'needsCoordinatorOrSupervisor', label: 'Coordenador ou supervisor sao necessarios?', type: 'select', options: YES_NO_OPTIONS },
      { key: 'reportSupportConsidered', label: 'Foi considerado apoio na construcao de relatorios?', type: 'select', options: YES_NO_OPTIONS },
      {
        key: 'specialResponsibilities',
        label: 'Responsabilidade por preparacao de superficie, tecnico de seguranca, espaco confinado, vigia, supervisor',
        type: 'textarea',
        size: 'small',
      },
    ],
  },
  {
    id: 'additionals',
    title: '4. Adicionais',
    fields: [
      { key: 'plannedAdditionals', label: 'Adicionais previsto', type: 'textarea', size: 'small' },
      { key: 'additionalEvidence', label: 'Existe evidencia (resposta do cliente ou MD)?', type: 'select', options: YES_NO_OPTIONS },
      { key: 'noDangerPremisesRegistered', label: 'Ausencia de periculosidade foi registrada nas premissas?', type: 'select', options: YES_NO_OPTIONS },
    ],
  },
  {
    id: 'canteiro',
    title: '5. Canteiro',
    fields: [
      { key: 'siteStructure', label: 'Canteiro?', type: 'select', options: YES_NO_OPTIONS },
      {
        key: 'siteTypeQuantity',
        label: 'Tipo e quantidade (alvenaria ou conteiner)',
        type: 'textarea',
        size: 'small',
        visibleWhen: data => String(data.siteStructure || '') !== 'nao',
      },
      {
        key: 'siteFurniture',
        label: 'Mobilia',
        type: 'textarea',
        size: 'small',
        visibleWhen: data => String(data.siteStructure || '') !== 'nao',
      },
      {
        key: 'siteInfrastructure',
        label: 'Energia e agua, banheiro e internet',
        type: 'textarea',
        size: 'small',
        visibleWhen: data => String(data.siteStructure || '') !== 'nao',
      },
      {
        key: 'siteOfficeFurniture',
        label: 'Mobilia (escritorio, filtro, geladeira)',
        type: 'textarea',
        size: 'small',
        visibleWhen: data => String(data.siteStructure || '') !== 'nao',
      },
      {
        key: 'siteAirConditioning',
        label: 'Ar',
        type: 'textarea',
        size: 'small',
        visibleWhen: data => String(data.siteStructure || '') !== 'nao',
      },
      {
        key: 'siteCleaning',
        label: 'Limpeza',
        type: 'textarea',
        size: 'small',
        visibleWhen: data => String(data.siteStructure || '') !== 'nao',
      },
      {
        key: 'siteContainerMoveOwner',
        label: 'Responsavel por movimentacao de conteiner internamente no local do cliente',
        type: 'textarea',
        size: 'small',
        visibleWhen: data => String(data.siteStructure || '') !== 'nao',
      },
    ],
  },
  {
    id: 'commercial',
    title: '6. Condicoes Comerciais',
    fields: [
      { key: 'paymentTerm', label: 'Prazo de pagamento', type: 'textarea', size: 'small' },
      { key: 'portalUsage', label: 'Existe uso de portal?', type: 'select', options: YES_NO_OPTIONS },
      { key: 'portalFeeConsidered', label: 'A taxa do portal foi considerada?', type: 'select', options: YES_NO_OPTIONS },
      { key: 'salaryOrRevenueDefined', label: 'Salario (CLT) ou faturamento (PJ) esta definido?', type: 'textarea', size: 'small' },
    ],
  },
  {
    id: 'integration',
    title: '7. Integracao',
    fields: [
      { key: 'integrationRequired', label: 'Integracao?', type: 'select', options: YES_NO_OPTIONS },
      {
        key: 'integrationRequirements',
        label: 'Requisitos de integracao',
        type: 'textarea',
        size: 'small',
        visibleWhen: data => String(data.integrationRequired || '') !== 'nao',
      },
      {
        key: 'integrationDuration',
        label: 'Tempo de duracao',
        type: 'textarea',
        size: 'small',
        visibleWhen: data => String(data.integrationRequired || '') !== 'nao',
      },
      {
        key: 'integrationMode',
        label: 'Modalidade presencial ou online?',
        type: 'textarea',
        size: 'small',
        visibleWhen: data => String(data.integrationRequired || '') !== 'nao',
      },
    ],
  },
  {
    id: 'legalSecurity',
    title: '8. Aspectos Legais e Seguranca',
    fields: [
      { key: 'legalProgramScope', label: 'E o da sede ou especifico do cliente?', type: 'textarea', size: 'small' },
      { key: 'needsProgramPerUnit', label: 'E necessario um programa para cada unidade da empresa?', type: 'select', options: YES_NO_OPTIONS },
      { key: 'requestedPpeList', label: 'Lista de EPIs solicitados', type: 'textarea', size: 'small' },
    ],
  },
  {
    id: 'mobilization',
    title: '9. Mobilizacao',
    fields: [
      { key: 'mobilizationDeadline', label: 'Prazo de mobilizacao', type: 'textarea', size: 'small' },
    ],
  },
  {
    id: 'logistics',
    title: '10. Logistica',
    fields: [
      { key: 'logisticsStrategy', label: 'Estrategia de logistica definida', type: 'textarea', size: 'small' },
      { key: 'lodgingType', label: 'Hospedagem (simples ou dupla)', type: 'textarea', size: 'small' },
      { key: 'transportationDefined', label: 'Meio de translado definido', type: 'textarea', size: 'small' },
      { key: 'materialShipment', label: 'Envio de material (mala extra, envio internacional)', type: 'textarea', size: 'small' },
    ],
  },
  {
    id: 'documentsEvidence',
    title: '11. Documentos e Evidencias',
    fields: [
      { key: 'providedEvidence', label: 'Evidencias disponibilizado', type: 'textarea', size: 'small' },
    ],
  },
  {
    id: 'reports',
    title: '12. Relatorios',
    fields: [
      { key: 'requiredReports', label: 'Relatorios obrigatorios', type: 'textarea', size: 'small' },
      { key: 'reportValues', label: 'Valores considerados', type: 'textarea', size: 'small' },
      { key: 'reportDeliveryDeadline', label: 'Prazo de entrega dos relatorios', type: 'textarea', size: 'small' },
    ],
  },
  {
    id: 'equipmentInvestment',
    title: '13. Equipamentos e Investimentos',
    fields: [
      { key: 'equipmentNeed', label: 'Sera necessario locar ou comprar algum equipamento?', type: 'textarea', size: 'small' },
      { key: 'investmentCostsEvaluated', label: 'Custos de investimento foram avaliados?', type: 'select', options: YES_NO_OPTIONS },
      { key: 'equipmentDepreciationConsidered', label: 'Depreciacao dos equipamentos foi considerada?', type: 'select', options: YES_NO_OPTIONS },
      { key: 'newEquipmentQuotationDone', label: 'Foi necessario realizar cotacao de compra e locacao de algum equipamento novo?', type: 'select', options: YES_NO_OPTIONS },
    ],
  },
  {
    id: 'suppliesCosts',
    title: '14. Insumos e Custos',
    fields: [
      { key: 'requiredSupplies', label: 'Insumos necessarios', type: 'textarea', size: 'small' },
      { key: 'materialsAndAccessoriesNeeded', label: 'Materiais e acessorios necessarios (Kit inspetor, lanterna, espelho, martelo...)', type: 'select', options: YES_NO_OPTIONS },
      { key: 'indirectCostsIncluded', label: 'Outros custos indiretos incluidos?', type: 'select', options: YES_NO_OPTIONS },
      { key: 'allocationValidated', label: 'Validar rateio', type: 'select', options: YES_NO_OPTIONS },
    ],
  },
  {
    id: 'contractualFines',
    title: 'Multas Contratuais',
    fields: [
      { key: 'contractFineClause', label: 'Existe clausula de multa no contrato?', type: 'select', options: YES_NO_OPTIONS },
    ],
  },
  {
    id: 'technicalChecklist',
    title: 'Pontos Tecnicos a Validar (checklist)',
    fields: [
      { key: 'checkIntrinsicSafetyEquipments', label: 'Equipamentos intrinsecamente seguros', type: 'checkbox' },
      { key: 'checkScaffolding', label: 'Andaimes', type: 'checkbox' },
      { key: 'checkHydrojet', label: 'Hidrojato', type: 'checkbox' },
      { key: 'checkInspectionOpening', label: 'Abertura de boca de visita', type: 'checkbox' },
      { key: 'checkConfinedSpace', label: 'Espaco confinado', type: 'checkbox' },
      { key: 'checkRepair', label: 'Reparo', type: 'checkbox' },
      { key: 'checkGasketReplacement', label: 'Substituicao de junta de vedacao', type: 'checkbox' },
    ],
  },
];

const FIELD_BY_KEY = new Map(
  CROSSCHECKING_SECTIONS.flatMap(section => section.fields.map(field => [field.key, field]))
);

function buildCrosscheckingFormSubsection(id, title, fieldKeys = []) {
  return {
    id,
    title,
    fields: fieldKeys
      .map((key) => FIELD_BY_KEY.get(key))
      .filter(Boolean),
  };
}

export const CROSSCHECKING_FORM_GROUPS = [
  {
    id: 'intro',
    title: 'Resumo da oportunidade e dinamica do contrato',
    sections: [
      buildCrosscheckingFormSubsection('intro-opportunity-contract', 'Resumo inicial', [
        'opportunitySummary',
        'contractDynamics',
      ]),
    ],
  },
  {
    id: 'labor',
    title: '1 - Mao de obra',
    sections: [
      buildCrosscheckingFormSubsection('labor-staff', '1.1 Requisitos de pessoal', [
        'staffHistogram',
        'requiredCertifications',
        'minimumQualifications',
        'pjHiringAllowed',
        'pjPremisesRegistered',
        'needsSafetyTechnician',
        'needsCoordinatorOrSupervisor',
        'reportSupportConsidered',
        'specialResponsibilities',
      ]),
      buildCrosscheckingFormSubsection('labor-additionals', '1.2 Adicionais', [
        'plannedAdditionals',
        'additionalEvidence',
        'noDangerPremisesRegistered',
      ]),
      buildCrosscheckingFormSubsection('labor-integration', '1.3 Integracao', [
        'integrationRequired',
        'integrationRequirements',
        'integrationDuration',
        'integrationMode',
      ]),
      buildCrosscheckingFormSubsection('labor-legal-security', '1.4 Aspectos legais e seguranca', [
        'legalProgramScope',
        'needsProgramPerUnit',
        'requestedPpeList',
      ]),
      buildCrosscheckingFormSubsection('labor-salary-revenue', '1.5 Salario (CLT) ou faturamento (PJ) esta definido?', [
        'salaryOrRevenueDefined',
      ]),
    ],
  },
  {
    id: 'logistics',
    title: '2 - Logistica',
    sections: [
      buildCrosscheckingFormSubsection('logistics-site', '2.1 Canteiro', [
        'siteStructure',
        'siteTypeQuantity',
        'siteFurniture',
        'siteInfrastructure',
        'siteOfficeFurniture',
        'siteAirConditioning',
        'siteCleaning',
        'siteContainerMoveOwner',
      ]),
      buildCrosscheckingFormSubsection('logistics-mobilization', '2.2 Mobilizacao', [
        'mobilizationDeadline',
      ]),
      buildCrosscheckingFormSubsection('logistics-plan', '2.3 Logistica', [
        'logisticsStrategy',
        'lodgingType',
        'transportationDefined',
        'materialShipment',
      ]),
    ],
  },
  {
    id: 'other-costs',
    title: '3 - Outros custos e execucao',
    sections: [
      buildCrosscheckingFormSubsection('other-risks', '3.1 Riscos', [
        'identifiedRisks',
        'contractReceived',
      ]),
      buildCrosscheckingFormSubsection('other-documents', '3.2 Documentos e evidencias', [
        'providedEvidence',
      ]),
      buildCrosscheckingFormSubsection('other-reports', '3.3 Relatorios', [
        'requiredReports',
        'reportValues',
        'reportDeliveryDeadline',
      ]),
      buildCrosscheckingFormSubsection('other-equipment', '3.4 Equipamentos e investimentos', [
        'equipmentNeed',
        'investmentCostsEvaluated',
        'equipmentDepreciationConsidered',
        'newEquipmentQuotationDone',
      ]),
      buildCrosscheckingFormSubsection('other-supplies', '3.5 Insumos e custos', [
        'requiredSupplies',
        'materialsAndAccessoriesNeeded',
        'indirectCostsIncluded',
        'allocationValidated',
      ]),
      buildCrosscheckingFormSubsection('other-payment-fines', '3.6 Pagamento e multas', [
        'paymentTerm',
        'portalUsage',
        'portalFeeConsidered',
        'contractFineClause',
      ]),
      buildCrosscheckingFormSubsection('other-technical', '3.7 Pontos tecnicos a validar', [
        'checkIntrinsicSafetyEquipments',
        'checkScaffolding',
        'checkHydrojet',
        'checkInspectionOpening',
        'checkConfinedSpace',
        'checkRepair',
        'checkGasketReplacement',
      ]),
    ],
  },
].map((group) => ({
  ...group,
  sections: group.sections.filter((section) => Array.isArray(section.fields) && section.fields.length > 0),
})).filter((group) => group.sections.length > 0);

const elements = {
  openBtn: null,
  incompleteBadge: null,
  modal: null,
  closeBtn: null,
  closeFooterBtn: null,
  subtitle: null,
  form: null,
  exportBtn: null,
  saveStatus: null,
};

const state = {
  businessId: '',
  business: null,
  data: {},
  saveTimer: null,
  saveInFlight: null,
  queuedSave: false,
  fieldContainers: new Map(),
  onBusinessUpdated: null,
  bound: false,
};

function buildDefaultData() {
  const data = {};
  CROSSCHECKING_SECTIONS.forEach((section) => {
    section.fields.forEach((field) => {
      data[field.key] = field.type === 'checkbox' ? false : '';
    });
  });
  return data;
}

export function normalizeCrosscheckingData(payload) {
  const data = buildDefaultData();
  if (!payload || typeof payload !== 'object') return data;

  Object.keys(data).forEach((key) => {
    if (!Object.prototype.hasOwnProperty.call(payload, key)) return;
    if (typeof data[key] === 'boolean') {
      data[key] = Boolean(payload[key]);
      return;
    }
    data[key] = payload[key] == null ? '' : String(payload[key]);
  });
  return data;
}

function cacheElements() {
  elements.openBtn = document.getElementById('openCrosscheckingBtn');
  elements.incompleteBadge = document.getElementById('crosscheckingIncompleteBadge');
  elements.modal = document.getElementById('crosscheckingModal');
  elements.closeBtn = document.getElementById('crosscheckingCloseBtn');
  elements.closeFooterBtn = document.getElementById('crosscheckingCloseFooterBtn');
  elements.subtitle = document.getElementById('crosscheckingSubtitle');
  elements.form = document.getElementById('crosscheckingForm');
  elements.exportBtn = document.getElementById('exportCrosscheckingBtn');
  elements.saveStatus = document.getElementById('crosscheckingSaveStatus');
}

function isFieldVisible(field, data) {
  if (typeof field.visibleWhen === 'function') {
    return Boolean(field.visibleWhen(data));
  }
  return true;
}

function isFieldFilled(field, value) {
  if (field.type === 'checkbox') return true;
  return String(value || '').trim().length > 0;
}

export function getCrosscheckingCompletionStatus(payload) {
  const normalized = normalizeCrosscheckingData(payload);
  const missingFields = [];

  CROSSCHECKING_FORM_GROUPS.forEach((group) => {
    group.sections.forEach((section) => {
      section.fields.forEach((field) => {
        if (!isFieldVisible(field, normalized)) return;
        if (isFieldFilled(field, normalized[field.key])) return;
        missingFields.push({
          key: field.key,
          label: field.label,
          section: section.title,
        });
      });
    });
  });

  return {
    complete: missingFields.length === 0,
    missingFields,
    missingCount: missingFields.length,
  };
}

function setSaveStatus(message, isError = false) {
  if (!elements.saveStatus) return;
  elements.saveStatus.textContent = message;
  elements.saveStatus.classList.toggle('is-error', Boolean(isError));
}

function updateIncompleteBadge() {
  const completion = getCrosscheckingCompletionStatus(state.data);
  if (elements.openBtn) {
    elements.openBtn.classList.toggle('is-complete', completion.complete);
  }
  if (elements.incompleteBadge) {
    elements.incompleteBadge.hidden = completion.complete;
  }
  return completion;
}

function openModal() {
  if (!elements.modal || !state.businessId) return;
  elements.modal.hidden = false;
  requestAnimationFrame(() => {
    const firstInput = elements.form?.querySelector('textarea, select, input');
    firstInput?.focus();
  });
}

function closeModal() {
  if (!elements.modal) return;
  elements.modal.hidden = true;
}

function getOptionLabel(field, value) {
  const options = Array.isArray(field.options) ? field.options : [];
  const found = options.find(option => option.value === value);
  return found?.label || '';
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeFilename(value, fallback = 'negocio') {
  const normalized = String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^_+|_+$/g, '');
  return normalized || fallback;
}

function formatFieldValueHtml(field, rawValue) {
  if (field.type === 'checkbox') {
    return rawValue ? 'Sim' : 'Nao';
  }
  if (field.type === 'select') {
    const label = getOptionLabel(field, String(rawValue || ''));
    return escapeHtml(label || 'Nao informado');
  }
  const text = String(rawValue || '').trim();
  if (!text) return 'Nao informado';
  return escapeHtml(text).replace(/\r?\n/g, '<br>');
}

export function buildCrosscheckingExportHtml(data, business) {
  const generatedAt = new Date().toLocaleString('pt-BR');
  const title = business?.title || 'Sem titulo';
  const client = business?.client || 'Nao informado';
  const sectionsHtml = CROSSCHECKING_FORM_GROUPS.map((group) => {
    const subsectionsHtml = group.sections.map((section) => {
      const itemsHtml = section.fields
        .filter((field) => isFieldVisible(field, data))
        .map((field) => {
          const valueHtml = formatFieldValueHtml(field, data[field.key]);
          const itemClass = field.type === 'checkbox' ? 'cross-item is-check' : 'cross-item';
          return `
            <article class="${itemClass}">
              <h4>${escapeHtml(field.label)}</h4>
              <p>${valueHtml}</p>
            </article>
          `;
        })
        .join('');

      if (!itemsHtml) return '';
      return `
        <section class="cross-subsection">
          <header>
            <h3>${escapeHtml(section.title)}</h3>
          </header>
          <div class="cross-grid">
            ${itemsHtml}
          </div>
        </section>
      `;
    }).join('');

    if (!subsectionsHtml) return '';
    return `
      <section class="cross-section">
        <header>
          <h2>${escapeHtml(group.title)}</h2>
        </header>
        <div class="cross-section-body">
          ${subsectionsHtml}
        </div>
      </section>
    `;
  }).join('');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Crosschecking - ${escapeHtml(title)}</title>
  <style>
    :root {
      --bg: #f4f7fb;
      --panel: #ffffff;
      --line: #d5deea;
      --title: #0f2940;
      --text: #1f2937;
      --muted: #5b6778;
      --tag: #ecf4ff;
      --accent: #0f7da4;
      --ok: #0f766e;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Segoe UI", Tahoma, sans-serif;
      background: linear-gradient(180deg, #f6f9fc 0%, #eef4fb 100%);
      color: var(--text);
      padding: 28px;
    }
    .wrapper {
      max-width: 1200px;
      margin: 0 auto;
      display: grid;
      gap: 16px;
    }
    .hero {
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: 16px;
      padding: 22px;
      box-shadow: 0 14px 28px rgba(15, 41, 64, 0.08);
    }
    .hero h1 {
      margin: 0 0 10px;
      color: var(--title);
      font-size: 28px;
      letter-spacing: 0.01em;
    }
    .hero .meta {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }
    .hero .chip {
      border-radius: 999px;
      border: 1px solid var(--line);
      background: var(--tag);
      padding: 7px 12px;
      font-size: 13px;
      color: var(--muted);
    }
    .cross-section {
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: 14px;
      overflow: hidden;
      box-shadow: 0 10px 22px rgba(15, 41, 64, 0.06);
    }
    .cross-section > header {
      padding: 14px 16px;
      border-bottom: 1px solid var(--line);
      background: linear-gradient(90deg, #f8fbff 0%, #f1f7ff 100%);
    }
    .cross-section h2 {
      margin: 0;
      color: var(--title);
      font-size: 18px;
    }
    .cross-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 12px;
      padding: 14px;
    }
    .cross-section-body {
      display: grid;
      gap: 12px;
      padding: 14px;
    }
    .cross-subsection {
      border: 1px solid var(--line);
      border-radius: 12px;
      background: #ffffff;
      overflow: hidden;
    }
    .cross-subsection > header {
      padding: 10px 12px;
      border-bottom: 1px solid var(--line);
      background: #f8fbff;
    }
    .cross-subsection h3 {
      margin: 0;
      color: var(--title);
      font-size: 15px;
    }
    .cross-subsection .cross-grid {
      padding: 12px;
    }
    .cross-item {
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 10px 11px;
      background: #fbfdff;
      min-height: 84px;
    }
    .cross-item h4 {
      margin: 0 0 8px;
      color: var(--title);
      font-size: 13px;
      font-weight: 700;
      line-height: 1.35;
    }
    .cross-item p {
      margin: 0;
      color: var(--text);
      font-size: 14px;
      line-height: 1.5;
      white-space: normal;
      word-break: break-word;
    }
    .cross-item.is-check p {
      font-weight: 700;
      color: var(--ok);
    }
    .footer {
      color: var(--muted);
      font-size: 12px;
      text-align: right;
      padding: 4px;
    }
    @media (max-width: 760px) {
      body { padding: 14px; }
      .hero { padding: 16px; }
      .hero h1 { font-size: 22px; }
      .cross-grid { grid-template-columns: 1fr; padding: 12px; }
    }
  </style>
</head>
<body>
  <main class="wrapper">
    <section class="hero">
      <h1>Crosschecking Comercial</h1>
      <div class="meta">
        <span class="chip"><strong>Negocio:</strong> ${escapeHtml(title)}</span>
        <span class="chip"><strong>Cliente:</strong> ${escapeHtml(client)}</span>
        <span class="chip"><strong>Gerado em:</strong> ${escapeHtml(generatedAt)}</span>
      </div>
    </section>
    ${sectionsHtml}
    <div class="footer">Documento gerado automaticamente pela pagina de negocio.</div>
  </main>
</body>
</html>`;
}

function updateConditionalVisibility() {
  state.fieldContainers.forEach((container, key) => {
    const field = FIELD_BY_KEY.get(key);
    if (!field || !container) return;
    container.hidden = !isFieldVisible(field, state.data);
  });
}

function scheduleSave() {
  if (!state.businessId) return;
  if (state.saveTimer) {
    clearTimeout(state.saveTimer);
  }
  setSaveStatus('Alteracoes pendentes...');
  state.saveTimer = window.setTimeout(() => {
    state.saveTimer = null;
    void persistCrosschecking();
  }, 700);
}

async function persistCrosschecking() {
  if (!state.businessId) return null;
  if (state.saveInFlight) {
    state.queuedSave = true;
    return state.saveInFlight;
  }

  setSaveStatus('Salvando...');
  state.saveInFlight = businessService.updateBusiness(state.businessId, {
    crosschecking: state.data,
  })
    .then((updatedBusiness) => {
      if (updatedBusiness && typeof updatedBusiness === 'object') {
        state.business = updatedBusiness;
        state.data = normalizeCrosscheckingData(updatedBusiness?.others?.crosschecking || state.data);
        if (typeof state.onBusinessUpdated === 'function') {
          state.onBusinessUpdated(updatedBusiness);
        }
      }
      updateIncompleteBadge();
      const hour = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      setSaveStatus(`Salvo automaticamente as ${hour}.`);
      return updatedBusiness;
    })
    .catch((error) => {
      console.error('[crosschecking] Falha ao salvar crosschecking', error);
      setSaveStatus('Falha ao salvar. Continue preenchendo e tente exportar novamente.', true);
      return null;
    })
    .finally(() => {
      state.saveInFlight = null;
      if (state.queuedSave) {
        state.queuedSave = false;
        void persistCrosschecking();
      }
    });

  return state.saveInFlight;
}

async function flushPendingSave() {
  if (state.saveTimer) {
    clearTimeout(state.saveTimer);
    state.saveTimer = null;
    await persistCrosschecking();
    return;
  }
  if (state.saveInFlight) {
    await state.saveInFlight;
  }
}

function getCurrentData() {
  return normalizeCrosscheckingData(state.data);
}

function handleFieldChange(field, control) {
  if (!field || !control) return;
  state.data[field.key] = field.type === 'checkbox' ? control.checked : control.value;
  updateConditionalVisibility();
  updateIncompleteBadge();
  scheduleSave();
}

function renderField(field) {
  const wrapper = document.createElement('div');
  wrapper.className = `crosschecking-field ${field.size === 'medium' ? 'is-medium' : ''}`.trim();
  wrapper.dataset.fieldKey = field.key;

  if (field.type === 'checkbox') {
    wrapper.classList.add('is-checkbox');
    const checkboxLabel = document.createElement('label');
    checkboxLabel.className = 'crosschecking-checkbox';

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = Boolean(state.data[field.key]);
    input.addEventListener('change', () => handleFieldChange(field, input));

    const text = document.createElement('span');
    text.textContent = field.label;

    checkboxLabel.appendChild(input);
    checkboxLabel.appendChild(text);
    wrapper.appendChild(checkboxLabel);
  } else {
    const inputId = `crosschecking-${field.key}`;
    const label = document.createElement('label');
    label.setAttribute('for', inputId);
    label.textContent = field.label;
    wrapper.appendChild(label);

    if (field.type === 'select') {
      const select = document.createElement('select');
      select.id = inputId;
      (field.options || []).forEach((option) => {
        const optionEl = document.createElement('option');
        optionEl.value = option.value;
        optionEl.textContent = option.label;
        select.appendChild(optionEl);
      });
      select.value = String(state.data[field.key] || '');
      select.addEventListener('change', () => handleFieldChange(field, select));
      wrapper.appendChild(select);
    } else {
      const textarea = document.createElement('textarea');
      textarea.id = inputId;
      textarea.rows = field.size === 'medium' ? 4 : 2;
      textarea.className = field.size === 'medium' ? 'crosschecking-textarea-medium' : 'crosschecking-textarea-small';
      textarea.value = String(state.data[field.key] || '');
      textarea.addEventListener('input', () => handleFieldChange(field, textarea));
      wrapper.appendChild(textarea);
    }
  }

  state.fieldContainers.set(field.key, wrapper);
  return wrapper;
}

function renderForm() {
  if (!elements.form) return;
  elements.form.innerHTML = '';
  state.fieldContainers.clear();

  CROSSCHECKING_FORM_GROUPS.forEach((group) => {
    const sectionEl = document.createElement('section');
    sectionEl.className = 'crosschecking-section';

    const title = document.createElement('h4');
    title.textContent = group.title;
    sectionEl.appendChild(title);

    group.sections.forEach((section) => {
      const subsectionEl = document.createElement('div');
      subsectionEl.className = 'crosschecking-subsection';

      const subsectionTitle = document.createElement('h5');
      subsectionTitle.textContent = section.title;
      subsectionEl.appendChild(subsectionTitle);

      const fieldsGrid = document.createElement('div');
      fieldsGrid.className = 'crosschecking-fields';
      section.fields.forEach((field) => {
        fieldsGrid.appendChild(renderField(field));
      });

      subsectionEl.appendChild(fieldsGrid);
      sectionEl.appendChild(subsectionEl);
    });

    elements.form.appendChild(sectionEl);
  });

  updateConditionalVisibility();
}

async function handleExportClick(event) {
  event.preventDefault();
  await flushPendingSave();

  const html = buildCrosscheckingExportHtml(state.data, state.business);
  const fileNameBase = sanitizeFilename(state.business?.title || 'negocio', 'negocio');
  const fileName = `${fileNameBase}_crosschecking.html`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  setSaveStatus(`Arquivo exportado: ${fileName}`);
}

function bindEvents() {
  if (state.bound) return;
  elements.openBtn?.addEventListener('click', openModal);
  elements.closeBtn?.addEventListener('click', closeModal);
  elements.closeFooterBtn?.addEventListener('click', closeModal);
  elements.exportBtn?.addEventListener('click', handleExportClick);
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

function initialize({ businessId = '', business = null, onBusinessUpdated = null } = {}) {
  cacheElements();
  if (!elements.openBtn || !elements.modal || !elements.form) return;

  state.businessId = String(businessId || business?._id || '');
  state.business = business || null;
  state.data = normalizeCrosscheckingData(state.business?.others?.crosschecking);
  state.onBusinessUpdated = typeof onBusinessUpdated === 'function' ? onBusinessUpdated : null;

  if (elements.subtitle) {
    const businessTitle = String(state.business?.title || '').trim();
    elements.subtitle.textContent = businessTitle
      ? `Valide os pontos tecnicos e comerciais de ${businessTitle} antes de exportar.`
      : 'Valide os pontos tecnicos e comerciais antes de exportar.';
  }

  renderForm();
  bindEvents();
  updateIncompleteBadge();
  setSaveStatus('Preencha os campos para salvar automaticamente.');
}

export const CrosscheckingView = {
  initialize,
  flushPendingSave,
  getData: getCurrentData,
  getCompletionStatus: (payload = state.data) => getCrosscheckingCompletionStatus(payload),
};
