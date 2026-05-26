export function createProposalPreviewPagination({
  getState,
  indexSections,
  isProposalItemEnabled,
  normalizeText,
} = {}) {
  let sectionPaginationFrame = null;

  function parseSectionTitle(value) {
    const text = normalizeText(value);
    const match = text.match(/^(\d{1,2})\s+(.+)$/);
    if (!match) {
      return {
        number: '',
        label: text || 'SECAO',
      };
    }
    return {
      number: String(match[1]).padStart(2, '0'),
      label: normalizeText(match[2]) || 'SECAO',
    };
  }

  function createSectionTitleElement(sectionTitle, { continued = false } = {}) {
    const { number, label } = parseSectionTitle(sectionTitle);
    const title = document.createElement('h2');
    title.className = 'doc-section-title';
    if (continued) title.classList.add('doc-section-title-continued');

    if (number) {
      const numberSpan = document.createElement('span');
      numberSpan.className = 'doc-section-title-number';
      numberSpan.textContent = number;
      title.appendChild(numberSpan);
    }

    const textSpan = document.createElement('span');
    textSpan.className = 'doc-section-title-text';
    textSpan.textContent = continued ? `${label} (CONT.)` : label;
    title.appendChild(textSpan);
    return title;
  }

  function createContinuationSectionPage(rootPage) {
    const sectionKey = rootPage.dataset.sectionKey || '';
    const sectionTitle = rootPage.dataset.sectionTitle || '';

    const page = document.createElement('article');
    page.className = 'proposal-sheet proposal-section-page proposal-section-page-continued';
    page.dataset.sectionKey = sectionKey;
    page.dataset.sectionTitle = sectionTitle;
    page.dataset.generatedSectionPage = 'true';

    const title = createSectionTitleElement(sectionTitle, { continued: true });

    const flow = document.createElement('div');
    flow.className = 'section-flow';
    flow.dataset.sectionFlow = '';

    page.appendChild(title);
    page.appendChild(flow);
    return page;
  }

  function normalizeSectionFlow(preview, rootPage) {
    const flow = rootPage.querySelector('[data-section-flow]');
    if (!flow) return null;

    const sectionKey = rootPage.dataset.sectionKey || '';
    const generatedPages = Array.from(preview.querySelectorAll('.proposal-section-page[data-generated-section-page="true"]'))
      .filter((page) => page.dataset.sectionKey === sectionKey);

    generatedPages.forEach((page) => {
      const pageFlow = page.querySelector('[data-section-flow]');
      if (pageFlow) {
        Array.from(pageFlow.children).forEach((child) => flow.appendChild(child));
      }
      page.remove();
    });

    return flow;
  }

  function paginateSingleSection(preview, rootPage) {
    const rootFlow = normalizeSectionFlow(preview, rootPage);
    if (!rootFlow) return;

    const items = Array.from(rootFlow.children);
    if (!items.length) return;
    rootFlow.innerHTML = '';

    const pages = [{ page: rootPage, flow: rootFlow }];
    let currentPageIndex = 0;

    const getOrCreateNextPage = () => {
      if (pages[currentPageIndex + 1]) return pages[currentPageIndex + 1];
      const newPage = createContinuationSectionPage(rootPage);
      pages[currentPageIndex].page.insertAdjacentElement('afterend', newPage);
      const entry = { page: newPage, flow: newPage.querySelector('[data-section-flow]') };
      pages.splice(currentPageIndex + 1, 0, entry);
      return entry;
    };

    items.forEach((item) => {
      let entry = pages[currentPageIndex];
      entry.flow.appendChild(item);

      if (entry.page.scrollHeight <= entry.page.clientHeight + 1) return;
      entry.flow.removeChild(item);

      const nextEntry = getOrCreateNextPage();
      nextEntry.flow.appendChild(item);
      currentPageIndex += 1;
    });

    for (let index = 0; index < pages.length; index += 1) {
      const entry = pages[index];
      while (entry.page.scrollHeight > entry.page.clientHeight + 1 && entry.flow.children.length > 1) {
        const overflowItem = entry.flow.lastElementChild;
        if (!overflowItem) break;

        let nextEntry = pages[index + 1];
        if (!nextEntry) {
          currentPageIndex = index;
          nextEntry = getOrCreateNextPage();
        }
        nextEntry.flow.insertBefore(overflowItem, nextEntry.flow.firstChild);
      }
    }

    pages.slice(1).forEach((entry) => {
      if (!entry.flow.children.length) entry.page.remove();
    });
  }

  function isNumberedProposalSheet(sheet) {
    if (!(sheet instanceof HTMLElement)) return false;
    if (sheet.hidden) return false;
    if (!sheet.classList.contains('proposal-sheet')) return false;
    if (sheet.classList.contains('proposal-sheet-cover')) return false;
    return sheet.dataset.hidePageNumber !== 'true';
  }

  function buildPreviewPageMap(preview) {
    const sheets = Array.from(preview.querySelectorAll('.proposal-sheet'));
    const pageBySheet = new Map();
    let currentPage = 0;
    sheets.forEach((sheet) => {
      if (!isNumberedProposalSheet(sheet)) return;
      currentPage += 1;
      pageBySheet.set(sheet, currentPage);
    });
    return { pageBySheet, totalPages: currentPage };
  }

  function upsertPageNumberElement(sheet) {
    let holder = sheet.querySelector('[data-generated-page-number="true"]');
    if (holder) return holder;

    holder = document.createElement('div');
    holder.className = 'proposal-page-number';
    holder.dataset.generatedPageNumber = 'true';

    const text = document.createElement('span');
    text.className = 'proposal-page-number-text';
    holder.appendChild(text);

    sheet.appendChild(holder);
    return holder;
  }

  function updatePreviewPageNumbers(preview, pageBySheet, totalPages) {
    const sheets = Array.from(preview.querySelectorAll('.proposal-sheet'));
    sheets.forEach((sheet) => {
      const current = sheet.querySelector('[data-generated-page-number="true"]');
      const pageNumber = pageBySheet.get(sheet);
      if (!pageNumber || !totalPages) {
        if (current) current.remove();
        return;
      }

      const holder = current || upsertPageNumberElement(sheet);
      const text = holder.querySelector('.proposal-page-number-text');
      if (text) {
        text.textContent = String(pageNumber);
      } else {
        holder.textContent = String(pageNumber);
      }
    });
  }

  function isIndexTargetVisible(target) {
    if (!(target instanceof HTMLElement)) return false;
    if (target.hidden) return false;
    if (target.closest('[hidden]')) return false;
    const proposalItemKey = target.dataset.proposalItemKey
      || target.closest('[data-proposal-item-key]')?.dataset.proposalItemKey;
    if (proposalItemKey) {
      const version = getState?.().versions?.[getState?.().selectedVersionIndex] || {};
      if (!isProposalItemEnabled(version, proposalItemKey)) return false;
    }
    return true;
  }

  function resolveIndexAnchor(preview, section) {
    if (section.anchorSelector) {
      const anchored = preview.querySelector(section.anchorSelector);
      if (anchored && isIndexTargetVisible(anchored)) return anchored;
    }
    if (!section.key) return null;
    const root = preview.querySelector(`.proposal-section-page[data-section-root="true"][data-section-key="${section.key}"]`);
    return isIndexTargetVisible(root) ? root : null;
  }

  function resolveIndexSubItemPage(preview, pageBySheet, sectionPage, subItem) {
    if (!subItem?.anchorSelector) return sectionPage;
    const target = preview.querySelector(subItem.anchorSelector);
    if (!target || !isIndexTargetVisible(target)) return null;
    const targetSheet = target.closest('.proposal-sheet');
    const targetPage = targetSheet ? pageBySheet.get(targetSheet) : null;
    return targetPage || sectionPage;
  }

  function renderDynamicProposalIndex(preview, pageBySheet) {
    const list = document.getElementById('proposalIndexList');
    if (!list) return;
    list.innerHTML = '';

    indexSections.forEach((section) => {
      const anchor = resolveIndexAnchor(preview, section);
      const pageNumber = anchor ? pageBySheet.get(anchor) : null;
      if (section.hideWhenMissing && !pageNumber) return;

      const item = document.createElement('div');
      item.className = 'proposal-index-item';

      const main = document.createElement('div');
      main.className = 'proposal-index-main';

      const heading = document.createElement('div');
      heading.className = 'proposal-index-heading';

      const number = document.createElement('span');
      number.className = 'proposal-index-number';
      number.textContent = section.number;

      const title = document.createElement('span');
      title.className = 'proposal-index-title';
      if (section.key === 'isq') {
        title.classList.add('proposal-index-title-isq');
      }
      title.textContent = section.title;

      heading.appendChild(number);
      heading.appendChild(title);

      const page = document.createElement('span');
      page.className = 'proposal-index-page';
      page.textContent = pageNumber ? String(pageNumber) : '--';

      main.appendChild(heading);
      main.appendChild(page);

      const sub = document.createElement('div');
      sub.className = 'proposal-index-sub';
      (section.subtitleItems || []).forEach((subItem) => {
        const subPageNumber = resolveIndexSubItemPage(preview, pageBySheet, pageNumber, subItem);
        if (!subPageNumber) return;
        const subRow = document.createElement('div');
        subRow.className = 'proposal-index-sub-item';

        const subLabel = document.createElement('span');
        subLabel.className = 'proposal-index-sub-label';
        subLabel.textContent = subItem.label || '';

        const subPage = document.createElement('span');
        subPage.className = 'proposal-index-sub-page';
        subPage.textContent = subPageNumber ? String(subPageNumber) : '--';

        subRow.appendChild(subLabel);
        subRow.appendChild(subPage);
        sub.appendChild(subRow);
      });

      item.appendChild(main);
      item.appendChild(sub);
      list.appendChild(item);
    });
  }

  function synchronizePreviewPaginationMeta(preview) {
    const { pageBySheet, totalPages } = buildPreviewPageMap(preview);
    updatePreviewPageNumbers(preview, pageBySheet, totalPages);
    renderDynamicProposalIndex(preview, pageBySheet);
  }

  function paginateProposalSections() {
    const preview = document.getElementById('proposalPreview');
    if (!preview) return;
    const roots = Array.from(preview.querySelectorAll('.proposal-section-page[data-section-root="true"]'))
      .filter((rootPage) => !rootPage.hidden);
    roots.forEach((rootPage) => paginateSingleSection(preview, rootPage));
    synchronizePreviewPaginationMeta(preview);
  }

  function scheduleSectionPagination() {
    if (sectionPaginationFrame) {
      cancelAnimationFrame(sectionPaginationFrame);
    }
    sectionPaginationFrame = requestAnimationFrame(() => {
      sectionPaginationFrame = null;
      paginateProposalSections();
    });
  }

  function setupPreviewPaginationListeners() {
    const preview = document.getElementById('proposalPreview');
    if (!preview) return;
    preview.addEventListener('load', (event) => {
      if (event.target instanceof HTMLImageElement) {
        scheduleSectionPagination();
      }
    }, true);
  }

  return {
    paginateProposalSections,
    scheduleSectionPagination,
    setupPreviewPaginationListeners,
  };
}
