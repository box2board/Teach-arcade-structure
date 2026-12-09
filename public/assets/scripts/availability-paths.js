import catalog from './availability-catalog.js';

export { catalog };
export const siteStatuses = Object.freeze(['live', 'under_improvement', 'coming_soon']);

function normalize(path) {
  try {
    return decodeURIComponent(path).replace(/\\/g, '/').replace(/\/{2,}/g, '/')
      .replace(/\/index\.html$/i, '/').replace(/\/$/, '').toLowerCase();
  } catch {
    return null;
  }
}

const idsByPath = new Map();
const variants = new Map();
for (const [id, feature] of Object.entries(catalog)) {
  for (const path of [feature.path, ...feature.aliases]) {
    const url = new URL(path, 'https://www.teacharcade.com');
    const normalized = normalize(url.pathname);
    if (url.search) {
      const [[parameter, value]] = [...url.searchParams];
      if (!variants.has(normalized)) variants.set(normalized, { parameter, values: new Map() });
      variants.get(normalized).values.set(value, id);
      continue;
    }
    if (idsByPath.has(normalized) && idsByPath.get(normalized) !== id) {
      throw new Error('Availability route belongs to two features: ' + path);
    }
    idsByPath.set(normalized, id);
  }
}

export function availabilityId(pathname, params) {
  const path = normalize(pathname);
  const variant = variants.get(path);
  if (variant && params) {
    const value = params.get(variant.parameter) || (path === '/escape/play.html' ? 'wwi' : '');
    if (variant.values.has(value)) return variant.values.get(value);
  }
  return idsByPath.get(path);
}
