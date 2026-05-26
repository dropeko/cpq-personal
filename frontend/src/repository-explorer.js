import { router } from './router.js';
import { repositoryExplorerService } from './services/repositoryExplorerService.js';
import { SidebarView } from './views/shared/SidebarView.js';
import { startPageActivityTracking } from './services/pageActivityService.js';

router.initialize();
startPageActivityTracking({
  pageKey: 'repository_explorer',
  pageLabel: 'Repositorio online',
  counterMode: 'admin',
});

const DEFAULT_INITIAL_FOLDER_NAME = 'NegociosCPQ';

const state = {
  repositories: [],
  repository: null,
  currentFolderId: '',
  breadcrumbs: [],
  items: [],
  draggedItem: null,
  uploads: [],
  searchTerm: '',
};

const els = {
  sidebarContainer: document.getElementById('sidebar-container'),
  repoSetupSection: document.getElementById('repoSetupSection'),
  repoSetupForm: document.getElementById('repoSetupForm'),
  explorerSection: document.getElementById('explorerSection'),
  repoSelect: document.getElementById('repoSelect'),
  itemSearchInput: document.getElementById('itemSearchInput'),
  newFolderBtn: document.getElementById('newFolderBtn'),
  syncBtn: document.getElementById('syncBtn'),
  refreshBtn: document.getElementById('refreshBtn'),
  breadcrumbs: document.getElementById('breadcrumbs'),
  currentPathLabel: document.getElementById('currentPathLabel'),
  visibleItemsSummary: document.getElementById('visibleItemsSummary'),
  statTotalItems: document.getElementById('statTotalItems'),
  statFolderCount: document.getElementById('statFolderCount'),
  statFileCount: document.getElementById('statFileCount'),
  statUploadCount: document.getElementById('statUploadCount'),
  dropZone: document.getElementById('dropZone'),
  itemsTableBody: document.getElementById('itemsTableBody'),
  uploadList: document.getElementById('uploadList'),
  previewModal: document.getElementById('previewModal'),
  previewTitle: document.getElementById('previewTitle'),
  previewFrame: document.getElementById('previewFrame'),
  previewFallback: document.getElementById('previewFallback'),
  previewLink: document.getElementById('previewLink'),
  closePreviewBtn: document.getElementById('closePreviewBtn'),
  toast: document.getElementById('toast'),
};

function normalizeText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function showToast(message, isError = false) {
  if (!els.toast) return;
  els.toast.textContent = message;
  els.toast.hidden = false;
  els.toast.classList.toggle('error', isError);
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => {
    els.toast.hidden = true;
  }, 3200);
}

function setPreviewVisible(isVisible) {
  if (!els.previewModal) return;
  els.previewModal.hidden = !isVisible;
  els.previewModal.classList.toggle('is-hidden', !isVisible);
}

function formatSize(bytes) {
  const size = Number(bytes || 0);
  if (!Number.isFinite(size) || size <= 0) return '-';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let index = 0;
  let value = size;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${value.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

function formatDate(date) {
  if (!date) return '-';
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return '-';
  return parsed.toLocaleString('pt-BR');
}

function resetRepositoryMetrics() {
  if (els.statTotalItems) els.statTotalItems.textContent = '0';
  if (els.statFolderCount) els.statFolderCount.textContent = '0';
  if (els.statFileCount) els.statFileCount.textContent = '0';
  if (els.visibleItemsSummary) els.visibleItemsSummary.textContent = '0 de 0 itens';
  if (els.currentPathLabel) els.currentPathLabel.textContent = '/';
}

function clearTableWithMessage(message) {
  if (!els.itemsTableBody) return;
  els.itemsTableBody.innerHTML = `
    <tr>
      <td class="table-empty" colspan="5">${message}</td>
    </tr>
  `;
}

function updateCurrentPathLabel() {
  if (!els.currentPathLabel) return;
  if (!state.breadcrumbs.length) {
    els.currentPathLabel.textContent = '/';
    return;
  }
  els.currentPathLabel.textContent = state.breadcrumbs.map((crumb) => crumb.name).join(' / ');
}

function renderBreadcrumbs() {
  if (!els.breadcrumbs) return;
  els.breadcrumbs.innerHTML = '';

  state.breadcrumbs.forEach((crumb, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `crumb-btn${index === state.breadcrumbs.length - 1 ? ' active' : ''}`;
    button.textContent = crumb.name;
    button.addEventListener('click', async () => {
      state.breadcrumbs = state.breadcrumbs.slice(0, index + 1);
      state.currentFolderId = crumb.id;
      renderBreadcrumbs();
      await loadItems();
    });
    els.breadcrumbs.appendChild(button);
  });

  updateCurrentPathLabel();
}

function getFilteredItems() {
  const term = String(state.searchTerm || '').trim().toLowerCase();
  if (!term) return state.items.slice();
  return state.items.filter((item) => String(item?.name || '').toLowerCase().includes(term));
}

function updateRepositoryStats(filteredItems = getFilteredItems()) {
  const folders = state.items.filter((item) => item.folder).length;
  const files = state.items.length - folders;

  if (els.statTotalItems) els.statTotalItems.textContent = String(state.items.length);
  if (els.statFolderCount) els.statFolderCount.textContent = String(folders);
  if (els.statFileCount) els.statFileCount.textContent = String(files);
  if (els.visibleItemsSummary) {
    els.visibleItemsSummary.textContent = `${filteredItems.length} de ${state.items.length} itens`;
  }
}

function updateUploadStats() {
  if (!els.statUploadCount) return;
  const active = state.uploads.filter(
    (task) => !task.error && task.status !== 'Concluido' && task.status !== 'Falhou'
  ).length;
  els.statUploadCount.textContent = String(active);
}

function updateUploadTask(taskId, patch) {
  const task = state.uploads.find((item) => item.id === taskId);
  if (!task) return;
  Object.assign(task, patch);
  renderUploadList();
}

function renderUploadList() {
  if (!els.uploadList) return;
  els.uploadList.innerHTML = '';

  if (!state.uploads.length) {
    const empty = document.createElement('li');
    empty.className = 'upload-item';
    empty.textContent = 'Nenhum upload em andamento.';
    els.uploadList.appendChild(empty);
    updateUploadStats();
    return;
  }

  state.uploads.forEach((task) => {
    const item = document.createElement('li');
    item.className = 'upload-item';
    const statusText = task.error ? `Erro: ${task.error}` : task.status;
    item.innerHTML = `
      <div class="upload-row">
        <strong>${task.name}</strong>
        <span>${statusText}</span>
      </div>
      <div class="upload-progress">
        <span style="width:${Math.min(100, Math.max(0, task.progress))}%"></span>
      </div>
    `;
    els.uploadList.appendChild(item);
  });

  updateUploadStats();
}

function handleApiError(error) {
  showToast(error?.message || 'Falha inesperada.', true);
}

function renderRepositoryOptions() {
  if (!els.repoSelect) return;
  els.repoSelect.innerHTML = '';
  state.repositories.forEach((repo) => {
    const option = document.createElement('option');
    option.value = repo._id;
    option.textContent = repo.name;
    els.repoSelect.appendChild(option);
  });
}

async function loadRepositories() {
  try {
    const repositories = await repositoryExplorerService.listRepositories();
    state.repositories = Array.isArray(repositories) ? repositories : [];

    if (!state.repositories.length) {
      els.repoSetupSection.hidden = false;
      els.explorerSection.hidden = true;
      state.items = [];
      updateRepositoryStats([]);
      clearTableWithMessage('Configure um repositorio para comecar.');
      return;
    }

    els.repoSetupSection.hidden = true;
    els.explorerSection.hidden = false;
    renderRepositoryOptions();

    const firstRepoId = state.repositories[0]?._id;
    if (firstRepoId) {
      els.repoSelect.value = firstRepoId;
      await setActiveRepository(firstRepoId);
    }
  } catch (error) {
    handleApiError(error);
  }
}

async function setActiveRepository(repoId) {
  if (!repoId) return;

  try {
    const repository = await repositoryExplorerService.getRepository(repoId);
    state.repository = repository;
    state.currentFolderId = repository.rootFolderId || '';
    state.breadcrumbs = [{
      id: state.currentFolderId,
      name: repository.name,
    }];

    state.searchTerm = '';
    if (els.itemSearchInput) {
      els.itemSearchInput.value = '';
    }

    await tryOpenDefaultInitialFolder();
    renderBreadcrumbs();
    await loadItems();
  } catch (error) {
    handleApiError(error);
  }
}

async function tryOpenDefaultInitialFolder() {
  if (!state.repository?._id || !state.currentFolderId) return;

  try {
    const rootItems = await repositoryExplorerService.listItems(
      state.repository._id,
      state.currentFolderId
    );
    const defaultFolder = (Array.isArray(rootItems) ? rootItems : []).find((item) => {
      return Boolean(item?.folder)
        && normalizeText(item?.name) === normalizeText(DEFAULT_INITIAL_FOLDER_NAME);
    });

    if (!defaultFolder?.id) return;

    const alreadyInPath = state.breadcrumbs.some((crumb) => crumb.id === defaultFolder.id);
    state.currentFolderId = defaultFolder.id;
    if (!alreadyInPath) {
      state.breadcrumbs.push({
        id: defaultFolder.id,
        name: defaultFolder.name || DEFAULT_INITIAL_FOLDER_NAME,
      });
    }
  } catch (error) {
    console.warn('[repository-explorer] Nao foi possivel iniciar em NegociosCPQ', error);
  }
}

function addFolderDragHandlers(row, item) {
  row.addEventListener('dragover', (event) => {
    if (!state.draggedItem || state.draggedItem.id === item.id) return;
    event.preventDefault();
    row.classList.add('folder-target');
  });

  row.addEventListener('dragleave', () => {
    row.classList.remove('folder-target');
  });

  row.addEventListener('drop', async (event) => {
    event.preventDefault();
    row.classList.remove('folder-target');

    const files = event.dataTransfer?.files;
    if (files && files.length) {
      await uploadFiles(Array.from(files), item.id);
      return;
    }

    if (!state.draggedItem || state.draggedItem.id === item.id) return;
    await moveItemToFolder(state.draggedItem.id, item.id);
  });
}

function renderItems() {
  if (!els.itemsTableBody) return;

  els.itemsTableBody.innerHTML = '';
  const filteredItems = getFilteredItems();
  updateRepositoryStats(filteredItems);

  if (!filteredItems.length) {
    if (state.items.length && state.searchTerm.trim()) {
      clearTableWithMessage('Nenhum item encontrado para o filtro informado.');
      return;
    }
    clearTableWithMessage('Pasta vazia.');
    return;
  }

  filteredItems.forEach((item) => {
    const row = document.createElement('tr');
    row.className = 'draggable-row';
    row.draggable = true;

    row.addEventListener('dragstart', (event) => {
      state.draggedItem = item;
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', item.id);
    });

    row.addEventListener('dragend', () => {
      state.draggedItem = null;
    });

    if (item.folder) {
      addFolderDragHandlers(row, item);
    }

    const nameCell = document.createElement('td');
    nameCell.className = 'name-cell';

    const marker = document.createElement('span');
    marker.className = item.folder ? 'folder-dot' : 'file-dot';

    const nameBtn = document.createElement('button');
    nameBtn.type = 'button';
    nameBtn.className = 'name-link';
    nameBtn.textContent = item.name;
    nameBtn.addEventListener('click', async () => {
      if (item.folder) {
        const existingIndex = state.breadcrumbs.findIndex((crumb) => crumb.id === item.id);
        if (existingIndex >= 0) {
          state.breadcrumbs = state.breadcrumbs.slice(0, existingIndex + 1);
        } else {
          state.breadcrumbs.push({ id: item.id, name: item.name });
        }
        state.currentFolderId = item.id;
        renderBreadcrumbs();
        await loadItems();
        return;
      }

      await openPreview(item);
    });

    nameCell.append(marker, nameBtn);

    const typeCell = document.createElement('td');
    typeCell.textContent = item.folder ? 'Pasta' : (item.mimeType || 'Arquivo');

    const sizeCell = document.createElement('td');
    sizeCell.textContent = item.folder ? '-' : formatSize(item.size);

    const modifiedCell = document.createElement('td');
    modifiedCell.textContent = formatDate(item.lastModifiedDateTime);

    const actionCell = document.createElement('td');
    actionCell.className = 'actions-inline';

    if (!item.folder) {
      const previewBtn = document.createElement('button');
      previewBtn.type = 'button';
      previewBtn.className = 'btn ghost';
      previewBtn.textContent = 'Preview';
      previewBtn.addEventListener('click', () => {
        void openPreview(item);
      });
      actionCell.appendChild(previewBtn);
    }

    const renameBtn = document.createElement('button');
    renameBtn.type = 'button';
    renameBtn.className = 'btn ghost';
    renameBtn.textContent = 'Renomear';
    renameBtn.addEventListener('click', () => {
      void renameItem(item);
    });
    actionCell.appendChild(renameBtn);

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn danger';
    deleteBtn.textContent = 'Excluir';
    deleteBtn.addEventListener('click', () => {
      void deleteItemById(item);
    });
    actionCell.appendChild(deleteBtn);

    row.append(nameCell, typeCell, sizeCell, modifiedCell, actionCell);
    els.itemsTableBody.appendChild(row);
  });
}

async function loadItems() {
  if (!state.repository || !state.currentFolderId) {
    state.items = [];
    renderItems();
    return;
  }

  clearTableWithMessage('Carregando...');

  try {
    const items = await repositoryExplorerService.listItems(
      state.repository._id,
      state.currentFolderId
    );
    state.items = Array.isArray(items) ? items : [];
    renderItems();
  } catch (error) {
    handleApiError(error);
    clearTableWithMessage('Falha ao carregar pasta.');
  }
}

async function moveItemToFolder(itemId, newParentId) {
  if (!state.repository || !itemId || !newParentId) return;

  try {
    await repositoryExplorerService.moveItem(state.repository._id, { itemId, newParentId });
    showToast('Item movido com sucesso.');
    await loadItems();
  } catch (error) {
    handleApiError(error);
  }
}

async function renameItem(item) {
  const newName = window.prompt('Novo nome:', item.name);
  if (!newName || newName === item.name) return;

  try {
    await repositoryExplorerService.renameItem(state.repository._id, item.id, { name: newName });
    showToast('Item renomeado.');
    await loadItems();
  } catch (error) {
    handleApiError(error);
  }
}

async function deleteItemById(item) {
  const confirmed = window.confirm(`Excluir "${item.name}"?`);
  if (!confirmed) return;

  try {
    await repositoryExplorerService.deleteItem(state.repository._id, item.id);
    showToast('Item removido.');
    await loadItems();
  } catch (error) {
    handleApiError(error);
  }
}

function parseNextStart(payload, fallback) {
  const value = payload?.nextExpectedRanges?.[0];
  if (!value) return fallback;
  const [start] = value.split('-');
  const parsed = Number(start);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function uploadFileInChunks(file, parentId, taskId) {
  const uploadSession = await repositoryExplorerService.createUploadSession(state.repository._id, {
    parentId,
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type || 'application/octet-stream',
  });

  if (!uploadSession?.uploadUrl) {
    throw new Error('Upload URL not returned by backend.');
  }

  const chunkSize = uploadSession.chunkSizeBytes || 5 * 1024 * 1024;
  let start = 0;

  while (start < file.size) {
    const end = Math.min(start + chunkSize, file.size) - 1;
    const chunk = file.slice(start, end + 1);
    let completed = false;

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const response = await fetch(uploadSession.uploadUrl, {
          method: 'PUT',
          headers: {
            'Content-Length': String(chunk.size),
            'Content-Range': `bytes ${start}-${end}/${file.size}`,
          },
          body: chunk,
        });

        if (response.status === 202) {
          const body = await response.json();
          start = parseNextStart(body, end + 1);
          const progress = Math.round((start / file.size) * 100);
          updateUploadTask(taskId, { progress, status: 'Enviando...' });
          completed = true;
          break;
        }

        if (response.ok) {
          const body = await response.json();
          if (body?.id) {
            await repositoryExplorerService.finalizeUpload(state.repository._id, {
              driveItemId: body.id,
            });
          }
          updateUploadTask(taskId, { progress: 100, status: 'Concluido' });
          return;
        }

        const failBody = await response.text();
        const retriable = response.status >= 500 || response.status === 429;
        if (!retriable || attempt === 3) {
          throw new Error(failBody || `Upload failed with status ${response.status}.`);
        }
      } catch (error) {
        if (attempt === 3) {
          throw error;
        }
      }

      await delay(400 * attempt);
    }

    if (!completed) {
      throw new Error('Falha ao transferir chunk.');
    }
  }
}

async function uploadFiles(files, parentId = state.currentFolderId) {
  if (!files.length) return;

  for (const file of files) {
    const taskId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    state.uploads.unshift({
      id: taskId,
      name: file.name,
      progress: 0,
      status: 'Iniciando...',
      error: '',
    });
    renderUploadList();

    try {
      await uploadFileInChunks(file, parentId, taskId);
    } catch (error) {
      updateUploadTask(taskId, {
        status: 'Falhou',
        error: error.message,
      });
      showToast(`Falha no upload de ${file.name}`, true);
    }
  }

  await loadItems();
}

function hidePreview() {
  setPreviewVisible(false);
  els.previewFrame.src = 'about:blank';
  els.previewFallback.hidden = true;
}

async function openPreview(item) {
  try {
    const preview = await repositoryExplorerService.getPreview(state.repository._id, item.id);
    if (!preview?.previewUrl) {
      throw new Error('Preview indisponivel para este arquivo.');
    }

    els.previewTitle.textContent = item.name;
    setPreviewVisible(true);
    els.previewFallback.hidden = true;
    els.previewLink.href = preview.previewUrl;

    if (preview.postParameters) {
      const frameName = 'graphPreviewFrameTarget';
      els.previewFrame.name = frameName;
      els.previewFrame.src = 'about:blank';

      const form = document.createElement('form');
      form.method = 'POST';
      form.action = preview.previewUrl;
      form.target = frameName;
      form.style.display = 'none';

      Object.entries(preview.postParameters).forEach(([key, value]) => {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = key;
        input.value = value;
        form.appendChild(input);
      });

      document.body.appendChild(form);
      form.submit();
      form.remove();
      return;
    }

    els.previewFrame.src = preview.previewUrl;
  } catch (error) {
    handleApiError(error);
    setPreviewVisible(true);
    els.previewFrame.src = 'about:blank';
    els.previewFallback.hidden = false;
    if (item?.webUrl) {
      els.previewLink.href = item.webUrl;
    }
  }
}

function bindDropZone() {
  const activate = () => els.dropZone.classList.add('drag-active');
  const deactivate = () => els.dropZone.classList.remove('drag-active');

  els.dropZone.addEventListener('dragenter', (event) => {
    event.preventDefault();
    activate();
  });

  els.dropZone.addEventListener('dragover', (event) => {
    event.preventDefault();
    activate();
  });

  els.dropZone.addEventListener('dragleave', (event) => {
    if (event.target === els.dropZone) {
      deactivate();
    }
  });

  els.dropZone.addEventListener('drop', async (event) => {
    event.preventDefault();
    deactivate();

    const files = event.dataTransfer?.files;
    if (files && files.length) {
      await uploadFiles(Array.from(files), state.currentFolderId);
      return;
    }

    if (state.draggedItem) {
      await moveItemToFolder(state.draggedItem.id, state.currentFolderId);
    }
  });
}

function bindEvents() {
  els.repoSetupForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const formData = new FormData(els.repoSetupForm);
    const payload = Object.fromEntries(formData.entries());

    try {
      await repositoryExplorerService.createRepository(payload);
      showToast('Repositorio salvo.');
      els.repoSetupForm.reset();
      await loadRepositories();
    } catch (error) {
      handleApiError(error);
    }
  });

  els.repoSelect.addEventListener('change', async (event) => {
    await setActiveRepository(event.target.value);
  });

  els.itemSearchInput.addEventListener('input', (event) => {
    state.searchTerm = String(event.target.value || '');
    renderItems();
  });

  els.newFolderBtn.addEventListener('click', async () => {
    const folderName = window.prompt('Nome da pasta:');
    if (!folderName) return;

    try {
      await repositoryExplorerService.createFolder(state.repository._id, {
        parentId: state.currentFolderId,
        name: folderName,
      });
      showToast('Pasta criada.');
      await loadItems();
    } catch (error) {
      handleApiError(error);
    }
  });

  els.refreshBtn.addEventListener('click', () => {
    void loadItems();
  });

  els.syncBtn.addEventListener('click', async () => {
    if (!state.repository) return;
    try {
      const result = await repositoryExplorerService.syncDelta(state.repository._id);
      showToast(`Sync concluido: ${result.totalChanges} mudancas.`);
    } catch (error) {
      handleApiError(error);
    }
  });

  els.closePreviewBtn.addEventListener('click', hidePreview);
  els.previewModal.addEventListener('click', (event) => {
    if (event.target === els.previewModal) hidePreview();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !els.previewModal.hidden) {
      hidePreview();
    }
  });

  bindDropZone();
}

async function loadSidebar() {
  if (!els.sidebarContainer) return;

  try {
    const response = await fetch('shared/sidebar.html');
    if (!response.ok) {
      throw new Error(`Falha ao carregar sidebar (HTTP ${response.status}).`);
    }

    const html = await response.text();
    els.sidebarContainer.innerHTML = html;
  } catch (error) {
    console.error('[repository-explorer] Falha ao carregar sidebar', error);
    showToast('Falha ao carregar menu lateral.', true);
    return;
  }

  try {
    await SidebarView.initialize();
  } catch (error) {
    console.error('[repository-explorer] Sidebar carregada parcialmente', error);
    showToast('Menu lateral carregado parcialmente.', true);
  }
}

async function initialize() {
  await loadSidebar();
  bindEvents();
  resetRepositoryMetrics();
  renderUploadList();
  await loadRepositories();
}

initialize().catch((error) => {
  handleApiError(error);
});
