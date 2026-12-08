import { catalog, availabilityId } from './availability-paths.js';
import { featureForLink } from './feature-registry.js';

const labels = {
  coming_soon: 'Coming Soon',
  under_improvement: 'Under Improvement',
  unavailable: 'Temporarily Unavailable',
};
const decorations = new WeakMap();
const refreshMs = 5000;
let active = false;
let pending;
let snapshot;
let lastRead = 0;

function styles() {
  if (document.querySelector('link[data-ta-feature-style]')) return;
  const sheet = document.createElement('link');
  sheet.rel = 'stylesheet';
  sheet.href = '/assets/feature-availability.css';
  sheet.dataset.taFeatureStyle = '1';
  document.head.append(sheet);
}

function resolve(link) {
  if (!link.hasAttribute('href')) return null;
  let url;
  try { url = new URL(link.href, location.href); } catch { return null; }
  const publicHosts = ['teacharcade.com', 'www.teacharcade.com'];
  const samePublicSite = url.protocol === 'https:' && publicHosts.includes(url.hostname) &&
    publicHosts.includes(location.hostname);
  if (url.origin !== location.origin && !samePublicSite) return null;
  return availabilityId(url.pathname, url.searchParams) ??
    featureForLink({ href: link.href, base: location.href });
}

function clear(link) {
  const old = decorations.get(link);
  if (!old) return;
  old.badge.remove();
  link.classList.remove('ta-feature-blocked');
  if (link.getAttribute('aria-label') === old.display) {
    if (old.aria === null) link.removeAttribute('aria-label');
    else link.setAttribute('aria-label', old.aria);
  }
  decorations.delete(link);
}

function decorate(link) {
  const id = resolve(link);
  const state = id && (snapshot?.features[id] ??
    (snapshot?.scope === 'sitewide' && snapshot.mode === 'unavailable' ? 'unavailable' : undefined));
  const label = labels[state];
  const old = decorations.get(link);
  if (label && old?.id === id && old.label === label && old.badge.isConnected) return;
  clear(link);
  if (!label) return;
  styles();
  const badge = document.createElement('span');
  badge.className = 'ta-availability-badge';
  badge.textContent = label;
  const aria = link.getAttribute('aria-label');
  const display = (aria || catalog[id]?.title || link.textContent.trim()) + ' — ' + label;
  decorations.set(link, { id, label, badge, aria, display });
  link.classList.add('ta-feature-blocked');
  link.setAttribute('aria-label', display);
  link.append(badge);
}

function launchLinks(root) {
  if (root.nodeType !== 1 && root.nodeType !== 9) return [];
  if (root.classList?.contains('ta-availability-badge')) return [];
  return [
    ...(root.matches?.('a') ? [root] : []),
    ...root.querySelectorAll('a[href]'),
  ].filter(link => decorations.has(link) || (link.hasAttribute('href') && resolve(link)));
}

function refresh(force = false) {
  if (snapshot?.mode === 'disabled' || document.hidden || pending || (!force && Date.now() - lastRead < refreshMs)) return;
  if (!launchLinks(document).length) return;
  lastRead = Date.now();
  pending = fetch('/api/feature-availability', {
    cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(3500),
  }).then(async response => {
    if (response.status !== 200 && response.status !== 503) return;
    const body = await response.json();
    if (!body.features || typeof body.features !== 'object') return;
    snapshot = body;
    launchLinks(document).forEach(decorate);
  }).catch(() => {
    // Keep the last confirmed badge when a request fails in this tab.
  }).finally(() => { pending = undefined; });
}

export function initFeatureAvailability() {
  if (active) return;
  active = true;
  const start = () => {
    refresh();
    new MutationObserver(records => {
      let needsRead = false;
      for (const record of records) {
        const roots = record.type === 'attributes' ? [record.target] : record.addedNodes;
        for (const root of roots) {
          const links = launchLinks(root);
          if (links.length) needsRead = true;
          if (snapshot) links.forEach(decorate);
        }
      }
      if (needsRead && !snapshot) refresh();
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
    document.addEventListener('visibilitychange', () => refresh(true));
    window.addEventListener('pageshow', event => { if (event.persisted) refresh(true); });
    window.setInterval(refresh, refreshMs);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
}
