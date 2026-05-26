import { getInitialState } from './schema.js';

/**
 * Carrega os dados de uma proposta técnica completa no estado, substituindo os valores existentes.
 * @param {import('./schema.js').AppState} state - O estado atual da aplicaÃ§Ã£o.
 * @param {object} tecProposalData - Os dados da proposta técnica vindos do backend.
 */
export function loadTecProposal(state, tecProposalData) {
  if (!tecProposalData) return;

  // Limpa o estado atual para garantir que nÃ£o haja dados antigos
  const initialState = getInitialState();
  Object.assign(state, initialState);

  // Assign metadata directly
  state._id = tecProposalData._id;
  state.title = tecProposalData.title;
  state.description = tecProposalData.description || '';
  state.type = tecProposalData.type;
  state.owner = tecProposalData.owner;
  state.date = tecProposalData.date;
  state.access = tecProposalData.access;

  state.business._id = tecProposalData.business._id
  state.business.client = tecProposalData.business.client
  state.business.title = tecProposalData.business.title
  state.versions = (tecProposalData.versions || []).map(version => ({
    _id: version._id ?? null,
    title: version.title ?? '',
    description: version.description ?? '',
    others: version.others ?? {},
    num: version.num ?? null,
    requester: {
      name: version.requester?.name ?? '',
      email: version.requester?.email ?? '',
      telephone: version.requester?.telephone ?? ''
    },
    team: {
      analyst: {
        name: version.team?.analyst?.name ?? '',
        phone: version.team?.analyst?.phone ?? '',
        email: version.team?.analyst?.email ?? ''
      },
      technician: {
        name: version.team?.technician?.name ?? '',
        phone: version.team?.technician?.phone ?? '',
        email: version.team?.technician?.email ?? ''
      }
    },
    narrative: {
      briefDescription: version.narrative?.briefDescription ?? '',
      serviceDescription: version.narrative?.serviceDescription ?? '',
      objetives: version.narrative?.objetives ?? '',
      scope: version.narrative?.scope ?? '',
      outOfScope: version.narrative?.outOfScope ?? '',
      methodology: version.narrative?.methodology ?? '',
      deliverables: version.narrative?.deliverables ?? '',
      assumptions: version.narrative?.assumptions ?? ''
    },
    responsabilities: {
      provider: version.responsabilities?.provider ?? '',
      client: version.responsabilities?.client ?? ''
    },
    commercial: {
      deadline: version.commercial?.deadline ?? '',
      mobilization: version.commercial?.mobilization ?? '',
      contract: version.commercial?.contract ?? '',
      workHours: version.commercial?.workHours ?? null,
      price: version.commercial?.price ?? null
    },
    interactionNotes: Array.isArray(version.interactionNotes)
      ? version.interactionNotes
      : (Array.isArray(version.others?.interactionNotes) ? version.others.interactionNotes : [])
  }));
  if (state.versions.length === 0) {
    state.versions = getInitialState().versions;
  }
  const lastVersionIndex = tecProposalData.versions ? tecProposalData.versions.length - 1 : 0;
  state.selectedVersionIndex = lastVersionIndex >= 0 ? lastVersionIndex : 0;
  state.derived = {};
}

/**
 * Atualiza uma Ãºnica propriedade no cabeÃ§alho da proposta.
 * @param {import('./schema.js').AppState} state - O estado da aplicaÃ§Ã£o.
 * @param {{key: string, value: string}} payload - A chave e o valor a serem atualizados.
 */
export function updateHeaderInfo(state, { key, value }) {
  if (state[key] !== value) {
    state[key] = value;
  }
}

/**
 * Atualiza um campo dentro da versÃ£o selecionada.
 * @param {import('./schema.js').AppState} state
 * @param {{ path: string[], value: any }} payload
 */
export function updateCurrentVersionField(state, { path, value }) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version) return;
  let obj = version;
  for (let i = 0; i < path.length - 1; i++) {
    if (!obj[path[i]]) obj[path[i]] = {};
    obj = obj[path[i]];
  }
  obj[path[path.length - 1]] = value;
}

/**
 * Atualiza a data base para o inÃ­cio da proposta técnica
 * @param {import('./schema.js').AppState} state - O estado atual da aplicaÃ§Ã£o.
 * @param {string} date - A nova data base no formato 'YYYY-MM-DD'.
 */
export function updateBaseDate(state, date) {
  const version = state.versions[state.selectedVersionIndex];
  version.grid.baseDate = date;
}

export function updateVersion(state, newIndex) {
  if (newIndex >= 0 && newIndex < state.versions.length) {
    state.selectedVersionIndex = newIndex;
  }
}

export function createNewVersion(state) {
  const initialState = getInitialState();
  const newVersion = initialState.versions[0];
  state.versions.push(newVersion);
  state.selectedVersionIndex = state.versions.length - 1;
}

export function updateAccessList(state, newAccessList) {
  state.access = newAccessList;
}

export function updateConsolidatedVersion(state, versionId) {
  state.consolidated = versionId;
}

export function addInteractionNote(state, payload = {}) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version) return;
  if (!Array.isArray(version.interactionNotes)) version.interactionNotes = [];
  const content = String(payload?.content || payload?.text || '').trim();
  if (!content) return;
  const author = String(payload?.author || payload?.user || '').trim() || 'Usuario';
  const createdAt = payload?.createdAt || new Date().toISOString();
  const id = String(payload?.id || '').trim() || `note_${Date.now().toString(36)}_${version.interactionNotes.length + 1}`;
  const note = { id, author, content, createdAt };
  version.interactionNotes.push(note);
  if (!version.others || typeof version.others !== 'object') version.others = {};
  if (!Array.isArray(version.others.interactionNotes)) {
    version.others.interactionNotes = [];
  }
  version.others.interactionNotes.push(note);
}

export function setInteractionNotes(state, nextNotes = []) {
  const version = state.versions[state.selectedVersionIndex];
  if (!version) return;
  const normalized = Array.isArray(nextNotes) ? nextNotes : [];
  version.interactionNotes = normalized;
  if (!version.others || typeof version.others !== 'object') version.others = {};
  version.others.interactionNotes = normalized;
}

