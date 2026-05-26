import { $ } from '../../utils/dom.js';

const elements = {
  marginTarget: $('#sc_margin_target'),
  marginObt: $('#sc_margin_obt'),
  marginObtCard: $('#sc_margin_obt_card'),
};

let state = null;

/**
 * Formata um número como porcentagem BRL.
 */
function pct(v) {
  return (Number(v) || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    style: 'percent',
    useGrouping: true,
  });
}

/**
 * Renderiza as informações de margem.
 * @param {object} currentState O estado completo da aplicação.
 */
function render(currentState) {
  const { derived } = currentState;
  // Agora, a view consome os valores já calculados do estado derivado
  const { marginPct, TARGET_MARGIN } = derived;

  if (elements.marginTarget) {
    // A view agora apenas exibe o TARGET_MARGIN que vem do estado derivado
    elements.marginTarget.textContent = pct(TARGET_MARGIN);
  }

  if (elements.marginObt) {
    elements.marginObt.textContent = pct(marginPct);
    elements.marginObt.title = `(PF·(1−0,1425) − direto − indireto) / (PF·(1−0,1425)) = ${elements.marginObt.textContent}`;
  }

  if (elements.marginObtCard) {
    const ok = marginPct >= TARGET_MARGIN;
    elements.marginObtCard.classList.toggle('ok', ok);
    elements.marginObtCard.classList.toggle('bad', !ok);
  }
}

export const MarginView = {
  /**
   * Inicializa o componente, inscrevendo-o para receber atualizações de estado.
   */
  initialize(appState) {
    console.log('MarginView Initialized.');
    state = appState || window.state;
    if (!state) return;
    state.subscribe(render);
  },
};
