import { $ } from '../../utils/dom.js';
import { exportToHtml } from '../../utils/htmlExporter.js';
import { exportCronogramXlsx, exportHistogramXlsx } from '../../utils/xlsxExporter.js';
import { exportToJson } from '../../utils/jsonExporter.js';
import { exportHistogramPng } from '../../utils/histogramPngExporter.js';
import { importJson } from '../../utils/jsonImporter.js';
import { documentService } from '../../services/documentService.js';
import { NewVersionModalView } from './NewVersionModalView.js';
import { t } from '../../i18n/index.js';

export const ActionsView = {
  initialize(state) {
    const type = state.getState().type;
    const elements = {
      saveDocumentBtn: $('#saveDocumentBtn'),
      genPriceBtn: $('#genPriceBtn'),
      newVersionBtn: $('#newVersionBtn'),
      versionBtnGroup: $('#versionBtnGroup'),
      selectVersionBtn: $('#selectVersionBtn'),
      versionDropdown: $('#versionDropdown'),
      exportBtnGroup: $('#exportBtnGroup'),
      exportBtn: $('#exportBtn'),
      exportHistogramBtn: $('#exportHistogram'),
      exportHistogramPngBtn: $('#exportHistogramPng'),
      exportQuoteBtn: $('#exportQuote'),
      exportJsonBtn: $('#exportJson'),
      importDocumentBtn: $('#importDocumentInput'),
    };

    if (type !== 'tecproposal' && elements.genPriceBtn) {
      elements.genPriceBtn.disabled = false;
    }

    const isHistogram = type === 'histogram';
    const isCronogram = type === 'cronogram';
    const isTecProposal = type === 'tecproposal';
    const isJsonOnlyType = type === 'qqpsimplificada' || type === 'ciclofinanceiro';
    if (!isHistogram && !isCronogram) {
      if (elements.exportHistogramBtn) elements.exportHistogramBtn.style.display = 'none';
      if (elements.exportHistogramPngBtn) elements.exportHistogramPngBtn.style.display = 'none';
      if (elements.exportQuoteBtn) elements.exportQuoteBtn.style.display = isJsonOnlyType ? 'none' : '';
      if (elements.exportJsonBtn) elements.exportJsonBtn.style.display = isJsonOnlyType ? '' : 'none';
    } else if (isCronogram) {
      if (elements.exportHistogramBtn) {
        elements.exportHistogramBtn.style.display = '';
        elements.exportHistogramBtn.textContent = `${t('shared.actions.export_schedule')} (Excel)`;
      }
      if (elements.exportHistogramPngBtn) elements.exportHistogramPngBtn.style.display = 'none';
      if (elements.exportJsonBtn) elements.exportJsonBtn.textContent = t('shared.actions.export_schedule');
    } else if (elements.exportHistogramPngBtn) {
      elements.exportHistogramPngBtn.style.display = '';
    }
    if (isTecProposal && elements.exportQuoteBtn) {
      elements.exportQuoteBtn.textContent = 'Exportar HTML';
    }
    if (isJsonOnlyType && elements.exportJsonBtn) {
      elements.exportJsonBtn.textContent = t('shared.actions.export_json');
    }

    if (!elements.genPriceBtn) return;

    elements.saveDocumentBtn?.addEventListener('click', async () => {
      const currentState = state.getState();
      const documentId = currentState._id;
      if (!documentId) {
        alert(t('shared.actions.error_no_document_loaded'));
        return;
      }
      try {
        await documentService.updateDocument(documentId, currentState);
        alert(t('shared.actions.document_saved_success'));
        location.reload();
      } catch (error) {
        alert(t('shared.actions.error_save_document', { message: error.message }));
      }
    });

    elements.genPriceBtn.addEventListener('click', () => state.forceRecalculate());

    elements.newVersionBtn.addEventListener('click', async () => {
      NewVersionModalView.open();
    });

    let selectedVersionIndex = state.getState().selectedVersionIndex || 0;
    function renderVersionDropdown() {
      const versions = state.getState().versions;
      elements.versionDropdown.innerHTML = '';
      for (let idx = 0; idx < versions.length; idx++) {
        const btn = document.createElement('button');
        btn.className = 'btn primary';
        btn.textContent = t('shared.actions.version_label', {
          index: idx + 1,
          title: versions[idx].title || t('shared.untitled'),
        });
        btn.onclick = () => {
          state.updateVersion(idx);
          selectedVersionIndex = idx;
          elements.selectVersionBtn.textContent = `V${selectedVersionIndex + 1}`;
          elements.versionBtnGroup.classList.remove('open');
        };
        elements.versionDropdown.appendChild(btn);
      }
    }

    elements.selectVersionBtn.addEventListener('click', (e) => {
      elements.versionBtnGroup.classList.toggle('open');
      renderVersionDropdown();
      e.stopPropagation();
    });
    elements.selectVersionBtn.textContent = `V${selectedVersionIndex + 1}`;

    document.addEventListener('click', (e) => {
      if (!elements.versionBtnGroup.contains(e.target)) {
        elements.versionBtnGroup.classList.remove('open');
      }
      if (!elements.exportBtnGroup.contains(e.target)) {
        elements.exportBtnGroup.classList.remove('open');
      }
    });

    elements.exportBtn.addEventListener('click', () => {
      elements.exportBtnGroup.classList.toggle('open');
    });
    elements.exportHistogramBtn?.addEventListener('click', () => {
      const currentState = state.getState();
      if (currentState.type === 'cronogram') {
        exportCronogramXlsx(currentState, currentState.type);
        return;
      }
      exportHistogramXlsx(currentState, currentState.type);
    });
    elements.exportHistogramPngBtn?.addEventListener('click', async () => {
      const currentState = state.getState();
      try {
        await exportHistogramPng(currentState, currentState.type);
      } catch (error) {
        alert(t('shared.actions.error_export_png', { message: error?.message || '' }));
      }
    });
    elements.exportQuoteBtn?.addEventListener('click', () => {
      const currentState = state.getState();
      if (currentState.type === 'tecproposal') {
        const proposalExportBtn = document.getElementById('downloadPdf');
        proposalExportBtn?.click();
        return;
      }
      exportToHtml(currentState, currentState.type);
    });
    elements.exportJsonBtn?.addEventListener('click', () => {
      const currentState = state.getState();
      exportToJson(currentState, currentState.type);
    });

    elements.importDocumentBtn?.addEventListener('change', async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      try {
        const currentState = state.getState();
        await importJson(file, currentState.type, state);
        alert(t('shared.actions.document_imported_success'));
      } catch (e) {
        console.error('Import failed:', e);
        alert(t('shared.actions.error_import_quote', { message: e.message }));
      } finally {
        event.target.value = '';
      }
    });

    window.addEventListener('i18n:locale-changed', () => {
      if (isCronogram && elements.exportHistogramBtn) {
        elements.exportHistogramBtn.textContent = `${t('shared.actions.export_schedule')} (Excel)`;
      }
      if (isCronogram && elements.exportJsonBtn) {
        elements.exportJsonBtn.textContent = t('shared.actions.export_schedule');
      }
      if (isTecProposal && elements.exportQuoteBtn) {
        elements.exportQuoteBtn.textContent = 'Exportar HTML';
      }
      if (isJsonOnlyType && elements.exportJsonBtn) {
        elements.exportJsonBtn.textContent = t('shared.actions.export_json');
      }
      renderVersionDropdown();
    });
  },
};

