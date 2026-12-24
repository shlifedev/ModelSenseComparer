// Universal Transparent Number Explanation Popover System.
// Every number on screen (damage, block, cost, enemy intent, HP, gold, shop price,
// beat metronome, status stack, combat log entry) displays its exact step-by-step calculation on hover.

let tooltipEl = null;

function ensureTooltip() {
  if (tooltipEl) return tooltipEl;
  tooltipEl = document.createElement('div');
  tooltipEl.id = 'explain-tooltip';
  tooltipEl.className = 'explain-tooltip hidden';
  tooltipEl.setAttribute('role', 'tooltip');
  document.body.appendChild(tooltipEl);
  return tooltipEl;
}

export function showTooltip(title, body, x, y, extra = '') {
  const el = ensureTooltip();
  el.innerHTML = `
    ${title ? `<div class="tt-title">${escapeHtml(title)}</div>` : ''}
    <div class="tt-body">${escapeHtml(body)}</div>
    ${extra ? `<div class="tt-extra">${escapeHtml(extra)}</div>` : ''}
  `;
  el.classList.remove('hidden');

  const pad = 14;
  const rect = el.getBoundingClientRect();
  let left = x + 16;
  let top = y - rect.height - 12;
  if (left + rect.width + pad > window.innerWidth) {
    left = Math.max(pad, window.innerWidth - rect.width - pad);
  }
  if (top < pad) {
    top = Math.min(window.innerHeight - rect.height - pad, y + 20);
  }
  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
}

export function hideTooltip() {
  if (tooltipEl) tooltipEl.classList.add('hidden');
}

export function bindGlobalTooltips() {
  document.addEventListener('pointermove', (e) => {
    const target = e.target && e.target.closest ? e.target.closest('[data-explain]') : null;
    if (!target) {
      hideTooltip();
      return;
    }
    const title = target.getAttribute('data-explain-title') || '';
    const body = target.getAttribute('data-explain') || '';
    const extra = target.getAttribute('data-explain-extra') || '';
    if (!body && !title) {
      hideTooltip();
      return;
    }
    showTooltip(title, body, e.clientX, e.clientY, extra);
  });

  document.addEventListener('pointerdown', () => hideTooltip());
  window.addEventListener('scroll', () => hideTooltip(), true);
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
