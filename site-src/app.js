const searchInput = document.querySelector('[data-icon-search]');
const categorySelect = document.querySelector('[data-category-filter]');
const items = [...document.querySelectorAll('[data-icon-item]')];
const resultCount = document.querySelector('[data-result-count]');
const emptyState = document.querySelector('[data-empty-state]');

function filterIcons() {
  if (!items.length) return;
  const query = (searchInput?.value || '').trim().toLowerCase();
  const category = categorySelect?.value || 'all';
  let visible = 0;

  for (const item of items) {
    const matchesQuery = !query || item.dataset.search.includes(query);
    const matchesCategory = category === 'all' || item.dataset.category === category;
    item.hidden = !(matchesQuery && matchesCategory);
    if (!item.hidden) visible += 1;
  }

  if (resultCount) resultCount.textContent = `${visible} icon${visible === 1 ? '' : 's'}`;
  if (emptyState) emptyState.hidden = visible !== 0;
}

searchInput?.addEventListener('input', filterIcons);
categorySelect?.addEventListener('change', filterIcons);

const svgSourceCache = new Map();
const copyButtons = [...document.querySelectorAll('[data-copy-svg]')];
let copyResetTimer;

function copySvgWithSelection(svgSource) {
  if (typeof document.execCommand !== 'function') return false;
  const source = document.createElement('div');
  source.className = 'clipboard-vector-source';
  source.setAttribute('contenteditable', 'true');
  source.setAttribute('aria-hidden', 'true');
  source.innerHTML = svgSource;
  document.body.append(source);

  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNode(source.firstElementChild || source);
  selection?.removeAllRanges();
  selection?.addRange(range);
  try {
    return document.execCommand('copy');
  } finally {
    selection?.removeAllRanges();
    source.remove();
  }
}

async function writeSvgToClipboard(svgSource) {
  if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
    const clipboardData = {
      'text/html': new Blob([svgSource], { type: 'text/html' }),
      'text/plain': new Blob([svgSource], { type: 'text/plain' }),
    };

    try {
      if (typeof ClipboardItem.supports === 'function' && ClipboardItem.supports('image/svg+xml')) {
        clipboardData['image/svg+xml'] = new Blob([svgSource], { type: 'image/svg+xml' });
      }
    } catch {
      // Keep the broadly supported HTML and plain-text clipboard representations.
    }

    try {
      await navigator.clipboard.write([new ClipboardItem(clipboardData)]);
      return;
    } catch {
      // Some browsers expose ClipboardItem but reject rich SVG clipboard types.
    }
  }

  if (copySvgWithSelection(svgSource)) return;
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(svgSource);
    return;
  }
  throw new Error('Clipboard access is unavailable');
}

async function loadSvgSource(url) {
  if (!svgSourceCache.has(url)) {
    svgSourceCache.set(url, fetch(url).then(async (response) => {
      if (!response.ok) throw new Error(`SVG request failed with ${response.status}`);
      const source = await response.text();
      if (!/<svg[\s>]/i.test(source)) throw new Error('The copied asset is not SVG');
      return source;
    }));
  }
  return svgSourceCache.get(url);
}

function showCopyState(button, label, state) {
  window.clearTimeout(copyResetTimer);
  const idleAriaLabel = button.dataset.idleAriaLabel || button.getAttribute('aria-label') || 'Copy SVG';
  button.dataset.idleAriaLabel = idleAriaLabel;
  button.textContent = label;
  button.setAttribute('aria-label', state === 'copied' ? idleAriaLabel.replace(/^Copy /, 'Copied ') : label);
  button.classList.toggle('is-copied', state === 'copied');
  button.classList.toggle('has-error', state === 'error');
  copyResetTimer = window.setTimeout(() => {
    button.textContent = 'Copy SVG';
    button.setAttribute('aria-label', idleAriaLabel);
    button.classList.remove('is-copied', 'has-error');
  }, 1800);
}

for (const button of copyButtons) {
  const url = button.dataset.copySvg;
  button.addEventListener('pointerenter', () => { loadSvgSource(url).catch(() => {}); }, { once: true });
  button.addEventListener('focus', () => { loadSvgSource(url).catch(() => {}); }, { once: true });
  button.addEventListener('click', async () => {
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    try {
      const svgSource = await loadSvgSource(url);
      await writeSvgToClipboard(svgSource);
      showCopyState(button, 'Copied SVG', 'copied');
    } catch (error) {
      console.error('Could not copy SVG', error);
      showCopyState(button, 'Copy failed', 'error');
    } finally {
      button.disabled = false;
      button.removeAttribute('aria-busy');
    }
  });
}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reducedMotion && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

  document.querySelectorAll('.reveal').forEach((element) => observer.observe(element));
} else {
  document.querySelectorAll('.reveal').forEach((element) => element.classList.add('is-visible'));
}
