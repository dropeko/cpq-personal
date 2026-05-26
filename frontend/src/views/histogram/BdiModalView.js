import { $ } from '../../utils/dom.js';
import { getInitialState } from '../../state/histogram/schema.js';
import { calculateBdiPercentage } from '../../state/histogram/calculator.js';

let elements;
let state = null;
let currentBdiType = 'isq'; // 'isq' ou 'ter'
let workingItems = [];

/**
 * Formata um número para exibição com vírgula.
 */
function formatPct(v) {
  return (Number(v) || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Renderiza a tabela de itens do BDI dentro do modal.
 */
function render() {
  if (!elements.tbody) return;
  elements.tbody.innerHTML = '';

  workingItems.forEach(item => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="text-align:left">${item.label}</td>
      <td><input type="number" value="${item.value}" style="text-align:right; width: 100px;" /></td>
    `;
    tr.querySelector('input').addEventListener('input', (e) => {
      item.value = Number(e.target.value) || 0;
      updateTotal();
    });
    elements.tbody.appendChild(tr);
  });

  updateTotal();
}

/**
 * Atualiza o total percentual exibido no rodapé do modal.
 */
function updateTotal() {
  if (!elements.totalPct) return;
  const total = calculateBdiPercentage(workingItems);
  elements.totalPct.textContent = `${formatPct(total)}%`;
}

/**
 * Salva as alterações no estado global.
 */
function save() {
  const currentState = state.getState();
  currentState.versions[currentState.selectedVersionIndex].costs.bdi[currentBdiType] = structuredClone(workingItems);
  // Em vez de chamar o state.updateBdi, vamos usar uma função mais genérica se possível
  // Por enquanto, vamos criar uma específica para BDI no state.js
  state.updateBdi(currentBdiType, workingItems);
  close();
}

/**
 * Restaura os valores padrão para o BDI.
 */
function reset() {
  // Isso deve resetar completamente, para isso precisamos da api.
  const defaultBdi = getInitialState().versions[0].costs.bdi;
  workingItems = structuredClone(defaultBdi[currentBdiType]);
  render();
}

function close() {
  if (elements.modal) elements.modal.hidden = true;
}

export const BdiModalView = {
  initialize(appState) {
    state = appState || window.state;
    if (!state) return;
    elements = {
      modal: $('#bdiModal'),
      title: $('#bdiTitle'),
      tbody: $('#bdiTableBody'),
      totalPct: $('#bdiTotalPct'),
      closeBtn: $('#bdiClose'),
      cancelBtn: $('#bdiCancel'),
      okBtn: $('#bdiOk'),
      resetBtn: $('#bdiReset'),
    };

    if (!elements.modal) return;
    console.log('BdiModalView Initialized.');

    elements.okBtn?.addEventListener('click', save);
    elements.cancelBtn?.addEventListener('click', close);
    elements.closeBtn?.addEventListener('click', close);
    elements.resetBtn?.addEventListener('click', reset);

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !elements.modal.hidden) {
        close();
      }
    });
  },

  open(bdiType = 'isq') {
    currentBdiType = bdiType;
    const currentState = state.getState();
    workingItems = structuredClone(currentState.versions[currentState.selectedVersionIndex].costs.bdi[bdiType]);
    if (elements.title) elements.title.textContent = `Editar BDI ${bdiType.toUpperCase()}`;
    render();
    if (elements.modal) elements.modal.hidden = false;
  }
};
