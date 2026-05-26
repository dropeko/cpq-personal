export function createProposalExport({
  exportScale,
  a4Width,
  a4Height,
  paginateProposalSections,
  getProposalHtmlFilename,
  getProposalPdfFilename,
} = {}) {
  const PDF_LIBRARY_SOURCES = {
    html2canvas: new URL('../../../public/vendor/html2canvas.min.js', import.meta.url).href,
    jsPdf: new URL('../../../public/vendor/jspdf.umd.min.js', import.meta.url).href,
    html2pdf: new URL('../../../public/vendor/html2pdf.min.js', import.meta.url).href,
  };
  const scriptLoadPromises = new Map();
  let pdfLibrariesPromise = null;

  function hasAdvancedPdfStack() {
    return typeof window.html2canvas === 'function'
      && typeof window.jspdf?.jsPDF === 'function';
  }

  function hasFallbackPdfStack() {
    return typeof window.html2pdf === 'function';
  }

  function loadScriptOnce(src) {
    if (scriptLoadPromises.has(src)) {
      return scriptLoadPromises.get(src);
    }

    const existingScript = Array.from(document.scripts)
      .find((script) => script.src === src);

    const promise = new Promise((resolve, reject) => {
      const script = existingScript || document.createElement('script');
      const cleanup = () => {
        script.removeEventListener('load', handleLoad);
        script.removeEventListener('error', handleError);
      };
      const handleLoad = () => {
        script.dataset.loaded = '1';
        cleanup();
        resolve();
      };
      const handleError = () => {
        cleanup();
        reject(new Error(`failed to load script: ${src}`));
      };

      if (script.dataset.loaded === '1') {
        resolve();
        return;
      }

      script.addEventListener('load', handleLoad, { once: true });
      script.addEventListener('error', handleError, { once: true });

      if (!existingScript) {
        script.src = src;
        script.async = true;
        document.head.appendChild(script);
      }
    });

    scriptLoadPromises.set(src, promise);
    return promise;
  }

  async function ensurePdfLibraries() {
    if (hasAdvancedPdfStack() && hasFallbackPdfStack()) return true;
    if (pdfLibrariesPromise) return pdfLibrariesPromise;

    pdfLibrariesPromise = (async () => {
      try {
        await loadScriptOnce(PDF_LIBRARY_SOURCES.html2canvas);
        await loadScriptOnce(PDF_LIBRARY_SOURCES.jsPdf);
        await loadScriptOnce(PDF_LIBRARY_SOURCES.html2pdf);
      } catch (error) {
        console.error('[ProposalView] Failed to load PDF libraries', error);
      }
      return hasAdvancedPdfStack() || hasFallbackPdfStack();
    })();

    try {
      return await pdfLibrariesPromise;
    } finally {
      pdfLibrariesPromise = null;
    }
  }

  function waitNextFrame() {
    return new Promise((resolve) => {
      requestAnimationFrame(() => resolve());
    });
  }

  async function waitForLayoutStabilization() {
    await waitNextFrame();
    await waitNextFrame();
  }

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }

  function absolutizeResourceAttributes(root) {
    const elementsWithSrc = root.querySelectorAll('[src]');
    elementsWithSrc.forEach((el) => {
      const raw = el.getAttribute('src');
      if (!raw || raw.startsWith('data:')) return;
      try {
        el.setAttribute('src', new URL(raw, window.location.href).href);
      } catch {
        // Keep original URL when it cannot be resolved.
      }
    });

    const links = root.querySelectorAll('a[href]');
    links.forEach((el) => {
      const raw = el.getAttribute('href');
      if (!raw || raw.startsWith('#') || /^mailto:|^tel:/i.test(raw)) return;
      try {
        el.setAttribute('href', new URL(raw, window.location.href).href);
      } catch {
        // Keep original URL when it cannot be resolved.
      }
    });
  }

  function inlineComputedStyles(sourceRoot, targetRoot) {
    const sourceNodes = [sourceRoot, ...Array.from(sourceRoot.querySelectorAll('*'))];
    const targetNodes = [targetRoot, ...Array.from(targetRoot.querySelectorAll('*'))];
    const nodeCount = Math.min(sourceNodes.length, targetNodes.length);

    for (let index = 0; index < nodeCount; index += 1) {
      const sourceNode = sourceNodes[index];
      const targetNode = targetNodes[index];
      if (!(targetNode instanceof HTMLElement) && !(targetNode instanceof SVGElement)) continue;
      const computed = getComputedStyle(sourceNode);
      const styleText = Array.from(computed)
        .map((prop) => `${prop}:${computed.getPropertyValue(prop)};`)
        .join('');
      targetNode.setAttribute('style', styleText);
    }
  }

  function buildStandalonePreviewHtml(snapshot) {
    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Proposta tecnica</title>
  <style>
    html, body { margin: 0; padding: 0; background: #f1f5f9; }
    body { display: flex; justify-content: center; padding: 24px; }
  </style>
</head>
<body>
${snapshot.outerHTML}
</body>
</html>`;
  }

  function extractCssUrls(value) {
    if (!value || value === 'none') return [];
    const urls = [];
    const pattern = /url\((['"]?)(.*?)\1\)/gi;
    let match = pattern.exec(value);
    while (match) {
      const raw = String(match[2] || '').trim();
      if (raw) urls.push(raw);
      match = pattern.exec(value);
    }
    return urls;
  }

  function resolveAssetUrl(value) {
    const raw = String(value || '').trim();
    if (!raw || raw === 'none') return null;
    if (raw.startsWith('data:')) return raw;
    try {
      return new URL(raw, window.location.href).href;
    } catch {
      return null;
    }
  }

  function collectPreviewAssetUrls(preview) {
    const urls = new Set();
    const collectFromValue = (cssValue) => {
      extractCssUrls(cssValue).forEach((url) => {
        const resolved = resolveAssetUrl(url);
        if (resolved) urls.add(resolved);
      });
    };

    const allNodes = [preview, ...Array.from(preview.querySelectorAll('*'))];
    allNodes.forEach((node) => {
      const src = node instanceof HTMLImageElement ? (node.currentSrc || node.src) : '';
      const resolvedSrc = resolveAssetUrl(src);
      if (resolvedSrc) urls.add(resolvedSrc);

      ['', '::before', '::after'].forEach((pseudo) => {
        let style = null;
        try {
          style = pseudo ? getComputedStyle(node, pseudo) : getComputedStyle(node);
        } catch {
          style = null;
        }
        if (!style) return;
        collectFromValue(style.backgroundImage);
        collectFromValue(style.maskImage);
      });
    });

    return Array.from(urls);
  }

  function waitForImageElement(image, timeoutMs = 15000) {
    if (!(image instanceof HTMLImageElement)) return Promise.resolve();
    if (image.complete && image.naturalWidth > 0) return Promise.resolve();
    return new Promise((resolve) => {
      let completed = false;
      const finalize = () => {
        if (completed) return;
        completed = true;
        clearTimeout(timer);
        image.removeEventListener('load', finalize);
        image.removeEventListener('error', finalize);
        resolve();
      };
      const timer = setTimeout(finalize, timeoutMs);
      image.addEventListener('load', finalize, { once: true });
      image.addEventListener('error', finalize, { once: true });
    });
  }

  function preloadImageUrl(url, timeoutMs = 15000) {
    if (!url) return Promise.resolve();
    return new Promise((resolve) => {
      const img = new Image();
      let completed = false;
      const finalize = () => {
        if (completed) return;
        completed = true;
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(finalize, timeoutMs);
      img.onload = finalize;
      img.onerror = finalize;
      if (!url.startsWith('data:')) {
        img.crossOrigin = 'anonymous';
      }
      img.decoding = 'async';
      img.src = url;
      if (img.complete) finalize();
    });
  }

  async function ensurePreviewAssetsReady(preview) {
    if (!preview) return;
    if (document.fonts?.ready) {
      try {
        await document.fonts.ready;
      } catch {
        // Ignore font loading errors and proceed with export.
      }
    }

    const domImages = Array.from(preview.querySelectorAll('img'));
    await Promise.all(domImages.map((img) => waitForImageElement(img)));

    const urls = collectPreviewAssetUrls(preview);
    await Promise.all(urls.map((url) => preloadImageUrl(url)));
  }

  async function exportProposalHtml() {
    const preview = document.getElementById('proposalPreview');
    if (!preview) return;

    paginateProposalSections();
    await waitForLayoutStabilization();
    await ensurePreviewAssetsReady(preview);
    await waitForLayoutStabilization();

    const snapshot = preview.cloneNode(true);
    inlineComputedStyles(preview, snapshot);
    absolutizeResourceAttributes(snapshot);

    const htmlContent = buildStandalonePreviewHtml(snapshot);
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    triggerBlobDownload(blob, getProposalHtmlFilename());
  }

  async function captureProposalCanvases(preview, { scale = exportScale } = {}) {
    if (!preview) throw new Error('preview element missing');
    if (typeof window.html2canvas !== 'function') {
      throw new Error('html2canvas indisponivel');
    }

    paginateProposalSections();
    await waitForLayoutStabilization();
    await ensurePreviewAssetsReady(preview);
    await waitForLayoutStabilization();

    const sheets = Array.from(preview.querySelectorAll('.proposal-sheet'));
    if (!sheets.length) throw new Error('nenhuma pagina da proposta encontrada');

    const canvases = [];
    for (const sheet of sheets) {
      const canvas = await window.html2canvas(sheet, {
        scale,
        useCORS: true,
        allowTaint: false,
        backgroundColor: '#ffffff',
        imageTimeout: 20000,
        logging: false,
        scrollX: 0,
        scrollY: -window.scrollY,
        windowWidth: sheet.scrollWidth,
        windowHeight: sheet.scrollHeight,
      });
      canvases.push(canvas);
    }
    return canvases;
  }

  function renderPdfFromCanvases(canvases, filename) {
    if (!canvases.length) throw new Error('nenhuma pagina para exportar');
    const jsPdfCtor = window.jspdf?.jsPDF;
    if (typeof jsPdfCtor !== 'function') {
      throw new Error('jsPDF indisponivel');
    }

    const pdf = new jsPdfCtor({
      unit: 'mm',
      format: 'a4',
      orientation: 'portrait',
      compress: true,
    });

    canvases.forEach((canvas, index) => {
      if (index > 0) pdf.addPage('a4', 'portrait');
      const imageData = canvas.toDataURL('image/jpeg', 0.98);
      pdf.addImage(imageData, 'JPEG', 0, 0, a4Width, a4Height, undefined, 'FAST');
    });

    pdf.save(filename);
  }

  async function exportPdfWithHtml2Pdf(preview, filename) {
    const html2pdfFn = window.html2pdf;
    if (typeof html2pdfFn !== 'function') return false;
    await html2pdfFn().set({
      margin: 0,
      filename,
      pagebreak: { mode: ['css', 'legacy'] },
      html2canvas: { scale: exportScale, useCORS: true, scrollY: 0 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
    }).from(preview).save();
    return true;
  }

  async function exportProposalPdf() {
    const preview = document.getElementById('proposalPreview');
    if (!preview) return;

    const filename = getProposalPdfFilename();
    await ensurePdfLibraries();

    if (!hasAdvancedPdfStack()) {
      const exported = await exportPdfWithHtml2Pdf(preview, filename);
      if (!exported) {
        alert('Nao foi possivel exportar o PDF da proposta.');
      }
      return;
    }

    try {
      const canvases = await captureProposalCanvases(preview);
      renderPdfFromCanvases(canvases, filename);
    } catch (error) {
      console.error('[ProposalView] PDF export failed', error);
      const exported = await exportPdfWithHtml2Pdf(preview, filename);
      if (!exported) {
        alert('Nao foi possivel exportar o PDF da proposta.');
      }
    }
  }

  async function runButtonAction(button, busyLabel, action) {
    if (button?.dataset.busy === '1') return;
    const targetButton = button || null;
    const originalLabel = targetButton?.textContent || '';
    if (targetButton) {
      targetButton.dataset.busy = '1';
      targetButton.disabled = true;
      targetButton.textContent = busyLabel;
    }
    try {
      await action();
    } catch (error) {
      console.error('[ProposalView] Action failed', error);
    } finally {
      if (targetButton) {
        targetButton.disabled = false;
        targetButton.dataset.busy = '0';
        targetButton.textContent = originalLabel;
      }
    }
  }

  return {
    exportProposalHtml,
    exportProposalPdf,
    triggerHtmlExport: exportProposalHtml,
    triggerPdf: exportProposalPdf,
    runButtonAction,
  };
}
