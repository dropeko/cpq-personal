function byId(id) {
  return document.getElementById(id);
}

function setText(id, value, fallback = '-') {
  const el = byId(id);
  if (el) el.textContent = value || fallback;
}

export function renderPreviewCoverAndHeaderSection({
  meta,
  version,
  businessContext,
  normalizeText,
  getBusinessExecutionPlace,
  formatProposalType,
  formatDate,
  setRichText,
  renderProposalDocumentPages,
} = {}) {
  const businessClient = normalizeText(meta.business?.client || businessContext?.client);
  const businessDealTitle = normalizeText(version.others?.businessTitle || businessContext?.ploomesDealTitle || businessContext?.title);
  const businessPlace = getBusinessExecutionPlace(businessContext);
  const proposalType = normalizeText(version.others?.proposalType || 'tecnica comercial');
  const coverSolicitante = normalizeText(version.requester?.name || businessContext?.ploomesDealContact);
  const coverSolicitantePhone = normalizeText(version.requester?.telephone);
  const coverSolicitanteEmail = normalizeText(version.requester?.email);
  const businessFilesCount = Object.values(businessContext?.sharePointByTab || {})
    .reduce((acc, tabData) => acc + (Array.isArray(tabData?.items) ? tabData.items.filter((item) => item && !item.folder).length : 0), 0);

  setText('bind-proposalNumber', version.num, 'Sem numero');
  setText('bind-proposalNumberInline', version.num, 'Sem numero');
  setText('bind-clientName', businessClient, 'Cliente');
  setText('bind-clientTitle', businessClient, 'Cliente a definir');
  setText('bind-businessTitleCover', businessDealTitle || businessClient, 'Titulo do negocio');
  setText('bind-proposalTypeCover', formatProposalType(proposalType), 'TECNICA COMERCIAL');
  setText('bind-coverSolicitante', coverSolicitante, 'Solicitante nao informado');
  setText('bind-coverSolicitanteContact', `${coverSolicitantePhone || 'Telefone'} / ${coverSolicitanteEmail || 'Email'}`);
  setText('bind-emissionDateCover', formatDate(meta.date));
  setText('bind-emissionDate', formatDate(meta.date));
  setText('bind-solicitante', version.requester?.name || businessContext?.ploomesDealContact, 'Solicitante');
  setText('bind-analista', version.team?.analyst?.name, 'Analista responsavel');
  setText('bind-tecnico', version.team?.technician?.name, 'Tecnico');
  setText('bind-finalAnalista', version.team?.analyst?.name, 'Nao informado');
  setText('bind-finalTecnico', version.team?.technician?.name, 'Nao informado');
  setText('bind-businessDealTitle', businessDealTitle, 'Nao informado');
  setText('bind-serviceExecutionPlace', businessPlace, 'Nao informado');
  setText('bind-businessFilesCount', String(businessFilesCount), '0');

  setRichText('bind-servicoDesc', version.narrative?.serviceDescription, 'Descricao do servico.');
  setRichText('bind-objetivo', version.narrative?.objetives, 'Objetivo principal do trabalho.');
  setRichText('bind-metodologiaIntro', version.others?.methodologyIntro || version.narrative?.methodology, 'Descricao da abordagem e metodologia adotada.');
  setRichText('bind-organograma', version.others?.organogram, 'Organograma nao informado.');
  setRichText('bind-anexos', version.others?.attachments, 'Sem anexos cadastrados.');

  renderProposalDocumentPages(version);
}

export function renderPreviewCommercialSection({
  stateData,
  version,
  defaultExecutionTerms,
  defaultCommercialTerms,
  formatMoney,
  getValueTableFromVersion,
  getValueTableContext,
  renderValueTablePreview,
  renderValueTableEditor,
  updateValueEditorColumnVisibility,
  getMeasurementPlanFromVersion,
  renderMeasurementPlanPreview,
  renderMeasurementPlanEditor,
  updateMeasurementPlanHint,
} = {}) {
  setText('bind-prazoExecucao', version.commercial?.deadline, 'Definir prazo');
  setText('bind-diasMobilizacao', version.commercial?.mobilization, defaultExecutionTerms.mobilization);
  setText('bind-prazoContrato', version.commercial?.contract, 'Definir contrato');
  setText('bind-jornada', version.others?.jornada, defaultExecutionTerms.workJourney);
  setText('bind-diariaIntegracao', formatMoney(version.others?.integrationDailyRate, 'Definir diaria'));
  setText('bind-prazoPagamentoDias', version.others?.paymentTermDays, defaultCommercialTerms.paymentTermDays);
  setText('bind-validadePropostaDias', version.others?.proposalValidityDays, defaultCommercialTerms.proposalValidityDays);
  setText('bind-prazoAvaliacaoDocumentosDias', version.others?.documentEvaluationDays, defaultCommercialTerms.documentEvaluationDays);
  setText('bind-indiceReajuste', version.others?.reajusteIndex, defaultCommercialTerms.reajusteIndex);
  setText('bind-jurosMultas', version.others?.lateFees, defaultCommercialTerms.lateFees);
  setText('bind-notasComerciais', version.others?.commercialNotes, 'Sem notas comerciais adicionais.');

  const valueTable = getValueTableFromVersion(version, getValueTableContext(version));
  renderValueTablePreview(valueTable);
  const isEditingValueTable = Boolean(document.activeElement?.closest?.('#valueEditorTableBody'));
  if (!isEditingValueTable) {
    renderValueTableEditor(stateData);
  } else {
    updateValueEditorColumnVisibility(valueTable);
  }

  const measurementPlanRows = getMeasurementPlanFromVersion(version);
  renderMeasurementPlanPreview(measurementPlanRows);
  const isEditingMeasurementPlan = Boolean(document.activeElement?.closest?.('#measurementPlanTableBody'));
  if (!isEditingMeasurementPlan) {
    renderMeasurementPlanEditor(stateData);
  } else {
    updateMeasurementPlanHint(measurementPlanRows);
  }
}

export function renderPreviewContactSection(version = {}) {
  const solicitanteContact = byId('bind-solicitanteContact');
  const analistaContact = byId('bind-analistaContact');
  const tecnicoContact = byId('bind-tecnicoContact');
  const finalAnalistaContact = byId('bind-finalAnalistaContact');
  const finalTecnicoContact = byId('bind-finalTecnicoContact');

  if (solicitanteContact) solicitanteContact.textContent = `${version.requester?.telephone || 'Telefone'} - ${version.requester?.email || 'Email'}`;
  if (analistaContact) analistaContact.textContent = `${version.team?.analyst?.phone || 'Telefone'} - ${version.team?.analyst?.email || 'Email'}`;
  if (tecnicoContact) tecnicoContact.textContent = `${version.team?.technician?.phone || 'Telefone'} - ${version.team?.technician?.email || 'Email'}`;
  if (finalAnalistaContact) finalAnalistaContact.textContent = `${version.team?.analyst?.phone || 'Telefone'} - ${version.team?.analyst?.email || 'Email'}`;
  if (finalTecnicoContact) finalTecnicoContact.textContent = `${version.team?.technician?.phone || 'Telefone'} - ${version.team?.technician?.email || 'Email'}`;
}

export function renderPreviewNarrativeSection({
  stateData,
  version,
  renderList,
  renderCustomSectionPreview,
} = {}) {
  renderList('bind-escopo', version.narrative?.scope, 'Liste o escopo');
  renderList('bind-foraEscopo', version.narrative?.outOfScope, 'Liste o que esta fora de escopo');
  renderList('bind-metodologiaEtapas', version.others?.methodologySteps || version.narrative?.methodology, 'Inclua as etapas da metodologia');
  renderList('bind-entregaveis', version.narrative?.deliverables, 'Inclua os entregaveis');
  renderList('bind-premissas', version.narrative?.assumptions, 'Liste as premissas do projeto');
  renderList('bind-subcontratacao', version.others?.subcontracting, 'Liste as condicoes de subcontratacao');
  renderList('bind-episConsiderados', version.others?.consideredEpis, 'Liste os EPIs considerados');
  renderList('bind-responsabilidadesIsq', version.responsabilities?.provider, 'Responsabilidades da ISQ');
  renderList('bind-responsabilidadesCliente', version.responsabilities?.client, 'Responsabilidades da contratante');
  renderCustomSectionPreview(stateData);
}

export function renderPreviewUiSections({
  stateData,
  version,
  applyCoverToPreview,
  renderTeamSelectors,
  renderProposalPatternSelector,
  renderCoverPicker,
  renderProposalDocumentSelectors,
  renderProposalSettingsModal,
  renderCollapsedFormSections,
  renderRequiredCommercialFieldValidation,
  renderCustomSectionEditors,
  applyProposalContentVisibility,
} = {}) {
  applyCoverToPreview(version);
  renderTeamSelectors(stateData);
  renderProposalPatternSelector(stateData);
  renderCoverPicker(stateData);
  renderProposalDocumentSelectors(stateData);
  renderProposalSettingsModal(stateData);
  renderCollapsedFormSections(stateData);
  renderRequiredCommercialFieldValidation(stateData);
  if (!document.activeElement?.closest?.('.proposal-custom-item-editor')) {
    renderCustomSectionEditors(stateData);
  }
  applyProposalContentVisibility(stateData);
}

export function syncPreviewFormState({
  meta,
  version,
  getFieldValueFromState,
  syncEditorContent,
} = {}) {
  document.querySelectorAll('input[data-field], textarea[data-field], select[data-field]').forEach((input) => {
    const key = input.dataset.field;
    const value = getFieldValueFromState(key, meta, version);
    if (input.value !== value && value !== undefined) {
      input.value = value ?? '';
    }
  });

  document.querySelectorAll('.wysiwyg-editor[data-field]').forEach((editor) => {
    const key = editor.dataset.field;
    const value = getFieldValueFromState(key, meta, version);
    syncEditorContent(editor, value);
  });
}
