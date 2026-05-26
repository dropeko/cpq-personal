function formatDuration(ms) {
  const totalSeconds = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function createActivityCounterUpdater(element) {
  if (!element) {
    return () => {};
  }

  return ({ pageOpenMs = 0, mouseActiveMs = 0 } = {}) => {
    element.innerHTML = `
      <span class="activity-pill">Pagina aberta <span class="activity-value">${formatDuration(pageOpenMs)}</span></span>
      <span class="activity-pill">Mouse ativo <span class="activity-value">${formatDuration(mouseActiveMs)}</span></span>
    `;
  };
}
