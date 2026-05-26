const ALLOWED_TAGS = new Set(['b', 'strong', 'i', 'em', 'u', 's', 'br', 'p', 'ul', 'ol', 'li', 'a', 'img', 'div', 'span', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th']);
const ALLOWED_ATTRS = {
  a: ['href'],
  img: ['src', 'alt', 'title'],
  td: ['colspan', 'rowspan'],
  th: ['colspan', 'rowspan'],
};

export function looksLikeHtml(value) {
  return /<\/?[a-z][\s\S]*>/i.test(String(value || ''));
}

function isSafeLink(value) {
  if (!value) return false;
  try {
    const url = new URL(value, window.location.origin);
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol);
  } catch {
    return false;
  }
}

function isSafeImage(value) {
  if (!value) return false;
  try {
    const url = new URL(value, window.location.origin);
    return ['http:', 'https:', 'data:'].includes(url.protocol);
  } catch {
    return false;
  }
}

function sanitizeNode(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    return document.createTextNode(node.textContent || '');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const tag = node.tagName.toLowerCase();
  if (!ALLOWED_TAGS.has(tag)) {
    const fragment = document.createDocumentFragment();
    node.childNodes.forEach((child) => {
      const cleaned = sanitizeNode(child);
      if (cleaned) fragment.appendChild(cleaned);
    });
    return fragment;
  }

  const el = document.createElement(tag);
  const allowedAttrs = ALLOWED_ATTRS[tag] || [];
  allowedAttrs.forEach((attr) => {
    const value = node.getAttribute(attr);
    if (!value) return;
    if (tag === 'a' && attr === 'href' && !isSafeLink(value)) return;
    if (tag === 'img' && attr === 'src' && !isSafeImage(value)) return;
    el.setAttribute(attr, value);
  });

  if (tag === 'a') {
    el.setAttribute('target', '_blank');
    el.setAttribute('rel', 'noopener noreferrer');
  }

  node.childNodes.forEach((child) => {
    const cleaned = sanitizeNode(child);
    if (cleaned) el.appendChild(cleaned);
  });
  return el;
}

export function sanitizeHtml(value) {
  if (!value) return '';
  const parser = new DOMParser();
  const doc = parser.parseFromString(String(value), 'text/html');
  const fragment = document.createDocumentFragment();
  doc.body.childNodes.forEach((node) => {
    const cleaned = sanitizeNode(node);
    if (cleaned) fragment.appendChild(cleaned);
  });
  const container = document.createElement('div');
  container.appendChild(fragment);
  return container.innerHTML;
}

export function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createWysiwygTableHtml(rows = 2, cols = 2) {
  const safeRows = Math.min(8, Math.max(1, Math.trunc(rows) || 2));
  const safeCols = Math.min(6, Math.max(1, Math.trunc(cols) || 2));
  const headerCells = Array.from({ length: safeCols }, (_, index) => (
    `<th>Coluna ${index + 1}</th>`
  )).join('');
  const bodyRows = Array.from({ length: safeRows }, (_, rowIndex) => {
    const cells = Array.from({ length: safeCols }, (_, colIndex) => (
      `<td>${rowIndex === 0 && colIndex === 0 ? 'Conteudo' : ''}</td>`
    )).join('');
    return `<tr>${cells}</tr>`;
  }).join('');
  return `<table><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table><p></p>`;
}

export function buildWysiwygToolbarHtml(ariaLabel = 'Editor rico') {
  return `
    <div class="wysiwyg-toolbar" role="toolbar" aria-label="${escapeHtml(ariaLabel)}">
      <button class="wysiwyg-btn" type="button" data-cmd="bold" title="Negrito"><strong>B</strong></button>
      <button class="wysiwyg-btn" type="button" data-cmd="italic" title="Italico"><em>I</em></button>
      <button class="wysiwyg-btn" type="button" data-cmd="underline" title="Sublinhado"><span class="wysiwyg-underline">U</span></button>
      <button class="wysiwyg-btn" type="button" data-cmd="insertUnorderedList" title="Lista">UL</button>
      <button class="wysiwyg-btn" type="button" data-cmd="insertOrderedList" title="Lista numerada">OL</button>
      <button class="wysiwyg-btn" type="button" data-action="link" title="Inserir link">Link</button>
      <button class="wysiwyg-btn" type="button" data-action="unlink" title="Remover link">Unlink</button>
      <button class="wysiwyg-btn" type="button" data-action="image" title="Inserir imagem">Imagem</button>
      <button class="wysiwyg-btn" type="button" data-action="clear" title="Limpar formatacao">Limpar</button>
      <input class="wysiwyg-file" type="file" accept="image/*" data-image-input />
    </div>
  `;
}

export function createWysiwygShell(editorId, ariaLabel = 'Editor rico') {
  return `
    ${buildWysiwygToolbarHtml(ariaLabel)}
    <div class="wysiwyg-editor" id="${escapeHtml(editorId)}" contenteditable="true"></div>
  `;
}

function ensureWysiwygTableButtons(root = document) {
  root.querySelectorAll('.wysiwyg-toolbar').forEach((toolbar) => {
    if (toolbar.querySelector('[data-action="table"]')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'wysiwyg-btn';
    button.dataset.action = 'table';
    button.title = 'Inserir tabela';
    button.textContent = 'Tabela';
    const imageInput = toolbar.querySelector('[data-image-input]');
    if (imageInput) {
      toolbar.insertBefore(button, imageInput);
      return;
    }
    toolbar.appendChild(button);
  });
}

function getEditableTableCellFromNode(node, editor) {
  let current = node instanceof Node ? node : null;
  while (current && current !== editor) {
    if (current instanceof HTMLTableCellElement && editor.contains(current)) {
      return current;
    }
    current = current.parentNode;
  }
  return null;
}

function getActiveEditableTableCell(editor) {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return null;
  return getEditableTableCellFromNode(selection.anchorNode, editor);
}

function getTableCellsForRow(row) {
  return Array.from(row?.children || []).filter((child) => child instanceof HTMLTableCellElement);
}

function getTableColumnIndex(cell) {
  return getTableCellsForRow(cell?.parentElement).indexOf(cell);
}

function getTableColumnCount(table) {
  const firstRow = table?.querySelector('tr');
  return getTableCellsForRow(firstRow).length;
}

function placeCaretInside(node) {
  if (!(node instanceof Node)) return;
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents(node);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}

function insertTableColumn(table, columnIndex) {
  Array.from(table?.querySelectorAll('tr') || []).forEach((row) => {
    const cells = getTableCellsForRow(row);
    const referenceCell = cells[columnIndex] || null;
    const tagName = row.closest('thead') ? 'th' : 'td';
    const newCell = document.createElement(tagName);
    if (tagName === 'th') {
      newCell.textContent = `Coluna ${cells.length + 1}`;
    }
    if (referenceCell?.nextSibling) {
      row.insertBefore(newCell, referenceCell.nextSibling);
      return;
    }
    row.appendChild(newCell);
  });
}

function removeTableColumn(table, columnIndex) {
  if (getTableColumnCount(table) <= 1) return false;
  Array.from(table?.querySelectorAll('tr') || []).forEach((row) => {
    const cells = getTableCellsForRow(row);
    const target = cells[columnIndex];
    if (target) target.remove();
  });
  return true;
}

function insertTableRow(cell) {
  const row = cell?.parentElement;
  if (!(row instanceof HTMLTableRowElement)) return null;
  const section = row.parentElement;
  if (!(section instanceof HTMLElement)) return null;
  const tagName = section.tagName.toLowerCase() === 'thead' ? 'th' : 'td';
  const colCount = getTableCellsForRow(row).length || getTableColumnCount(row.closest('table')) || 1;
  const newRow = document.createElement('tr');
  for (let index = 0; index < colCount; index += 1) {
    const nextCell = document.createElement(tagName);
    if (tagName === 'th') nextCell.textContent = `Coluna ${index + 1}`;
    newRow.appendChild(nextCell);
  }
  if (row.nextSibling) {
    section.insertBefore(newRow, row.nextSibling);
  } else {
    section.appendChild(newRow);
  }
  return newRow;
}

function removeTableRow(row) {
  const table = row?.closest('table');
  if (!(row instanceof HTMLTableRowElement) || !(table instanceof HTMLTableElement)) return false;
  const allRows = Array.from(table.querySelectorAll('tr'));
  if (allRows.length <= 1) return false;
  const section = row.parentElement;
  row.remove();
  if (section instanceof HTMLTableSectionElement && !section.querySelector('tr')) {
    section.remove();
  }
  return true;
}

function createWysiwygTableControls(wrapper, editor, commit) {
  const controls = document.createElement('div');
  controls.className = 'wysiwyg-table-controls';
  controls.hidden = true;
  controls.innerHTML = `
    <button type="button" class="wysiwyg-table-btn" data-table-action="add-row">+ Linha</button>
    <button type="button" class="wysiwyg-table-btn" data-table-action="remove-row">- Linha</button>
    <button type="button" class="wysiwyg-table-btn" data-table-action="add-col">+ Coluna</button>
    <button type="button" class="wysiwyg-table-btn" data-table-action="remove-col">- Coluna</button>
    <button type="button" class="wysiwyg-table-btn danger" data-table-action="delete-table">Excluir tabela</button>
  `;
  wrapper.appendChild(controls);

  let activeCell = null;

  const hideControls = () => {
    activeCell = null;
    controls.hidden = true;
  };

  const showControlsForCell = (cell) => {
    const table = cell?.closest('table');
    if (!(table instanceof HTMLTableElement)) {
      hideControls();
      return;
    }
    activeCell = cell;
    controls.hidden = false;

    const wrapperRect = wrapper.getBoundingClientRect();
    const tableRect = table.getBoundingClientRect();
    const top = Math.max(4, tableRect.top - wrapperRect.top - 44);
    const left = Math.max(4, Math.min(
      wrapper.clientWidth - controls.offsetWidth - 4,
      tableRect.left - wrapperRect.left,
    ));

    controls.style.top = `${top}px`;
    controls.style.left = `${left}px`;
  };

  const refreshControls = () => {
    const cell = getActiveEditableTableCell(editor);
    if (!cell) {
      hideControls();
      return;
    }
    showControlsForCell(cell);
  };

  controls.addEventListener('mousedown', (event) => {
    event.preventDefault();
  });

  controls.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('[data-table-action]') : null;
    if (!(button instanceof HTMLButtonElement) || !(activeCell instanceof HTMLTableCellElement)) return;

    const table = activeCell.closest('table');
    const row = activeCell.parentElement;
    if (!(table instanceof HTMLTableElement) || !(row instanceof HTMLTableRowElement)) return;

    const action = button.dataset.tableAction;
    if (action === 'add-col') {
      insertTableColumn(table, getTableColumnIndex(activeCell));
      const cells = getTableCellsForRow(row);
      const nextCell = cells[Math.min(cells.length - 1, getTableColumnIndex(activeCell) + 1)] || row.lastElementChild;
      placeCaretInside(nextCell);
    } else if (action === 'remove-col') {
      const currentIndex = getTableColumnIndex(activeCell);
      const removed = removeTableColumn(table, currentIndex);
      if (!removed) return;
      const fallbackCell = getTableCellsForRow(row)[Math.max(0, currentIndex - 1)] || table.querySelector('td, th');
      placeCaretInside(fallbackCell);
    } else if (action === 'add-row') {
      const newRow = insertTableRow(activeCell);
      placeCaretInside(newRow?.querySelector('td, th'));
    } else if (action === 'remove-row') {
      const removed = removeTableRow(row);
      if (!removed) return;
      placeCaretInside(table.querySelector('td, th'));
    } else if (action === 'delete-table') {
      table.remove();
      hideControls();
      commit();
      editor.focus();
      return;
    }

    commit();
    editor.focus();
    requestAnimationFrame(refreshControls);
  });

  editor.addEventListener('click', refreshControls);
  editor.addEventListener('keyup', refreshControls);
  editor.addEventListener('mouseup', refreshControls);
  editor.addEventListener('input', refreshControls);
  editor.addEventListener('scroll', refreshControls);
  editor.addEventListener('focus', refreshControls);
  editor.addEventListener('blur', () => {
    window.setTimeout(() => {
      if (!wrapper.contains(document.activeElement)) hideControls();
    }, 0);
  });
  window.addEventListener('resize', refreshControls);

  return { refreshControls, hideControls };
}

export function initializeWysiwygWrapper(wrapper, { onCommit } = {}) {
  if (!(wrapper instanceof HTMLElement) || wrapper.dataset.bound === '1') return;
  ensureWysiwygTableButtons(wrapper);

  const editor = wrapper.querySelector('.wysiwyg-editor');
  if (!(editor instanceof HTMLElement)) return;

  const toolbar = wrapper.querySelector('.wysiwyg-toolbar');
  const imageInput = wrapper.querySelector('[data-image-input]');
  let tableControls = { refreshControls() {} };
  const commit = () => {
    const sanitized = sanitizeHtml(editor.innerHTML);
    if (editor.innerHTML !== sanitized) editor.innerHTML = sanitized;
    if (typeof onCommit === 'function') onCommit(sanitized, editor);
    tableControls.refreshControls();
  };
  tableControls = createWysiwygTableControls(wrapper, editor, commit);

  const execCommand = (cmd, value = null) => {
    editor.focus();
    document.execCommand(cmd, false, value);
    commit();
  };

  toolbar?.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    if (!(button instanceof HTMLButtonElement)) return;
    const cmd = button.dataset.cmd;
    const action = button.dataset.action;

    if (cmd) {
      execCommand(cmd);
      return;
    }
    if (action === 'link') {
      const url = prompt('URL do link');
      if (url && isSafeLink(url)) {
        execCommand('createLink', url);
      } else if (url) {
        alert('Link invalido.');
      }
      return;
    }
    if (action === 'unlink') {
      execCommand('unlink');
      return;
    }
    if (action === 'image') {
      imageInput?.click();
      return;
    }
    if (action === 'table') {
      const rows = window.prompt('Quantidade de linhas da tabela', '2');
      if (rows === null) return;
      const cols = window.prompt('Quantidade de colunas da tabela', '2');
      if (cols === null) return;
      execCommand('insertHTML', createWysiwygTableHtml(Number(rows), Number(cols)));
      return;
    }
    if (action === 'clear') {
      execCommand('removeFormat');
    }
  });

  imageInput?.addEventListener('change', (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      execCommand('insertImage', reader.result);
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  });

  editor.addEventListener('input', commit);
  editor.addEventListener('paste', (event) => {
    const items = Array.from(event.clipboardData?.items || []);
    const imageItems = items.filter((item) => item.type?.startsWith('image/'));
    if (!imageItems.length) return;
    event.preventDefault();
    imageItems.forEach((item) => {
      const file = item.getAsFile();
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        execCommand('insertImage', reader.result);
      };
      reader.readAsDataURL(file);
    });
  });
  editor.addEventListener('blur', commit);
  wrapper.dataset.bound = '1';
}

export function setRichText(targetId, value, fallback) {
  const el = document.getElementById(targetId);
  if (!el) return;
  if (!value) {
    el.textContent = fallback;
    return;
  }
  if (looksLikeHtml(value)) {
    el.innerHTML = sanitizeHtml(value);
    return;
  }
  el.textContent = value;
}

export function hasRichTextContent(value) {
  const raw = String(value || '').trim();
  if (!raw) return false;
  if (!looksLikeHtml(raw)) return true;

  const parser = new DOMParser();
  const doc = parser.parseFromString(raw, 'text/html');
  const text = String(doc.body?.textContent || '').replace(/\u00A0/g, ' ').trim();
  if (text) return true;
  return Boolean(doc.body?.querySelector('img'));
}

export function syncEditorContent(editor, value) {
  if (!editor || value === undefined || editor === document.activeElement) return;
  if (looksLikeHtml(value)) {
    const sanitized = sanitizeHtml(value);
    if (editor.innerHTML !== sanitized) editor.innerHTML = sanitized;
    return;
  }
  const textValue = value ?? '';
  if (editor.textContent !== textValue) editor.textContent = textValue;
}
