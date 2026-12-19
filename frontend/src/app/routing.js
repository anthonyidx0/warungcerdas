// Bagian murni dari router (bisa diuji tanpa browser).
export function parseLocation(raw = '/') {
  const [path, queryString = ''] = raw.split('?');
  return { path: path || '/', query: Object.fromEntries(new URLSearchParams(queryString)) };
}

export function matchRoute(routes, path) {
  const parts = path.split('/').filter(Boolean);
  for (const route of routes) {
    const pattern = route.path.split('/').filter(Boolean);
    if (pattern.length !== parts.length) continue;
    const params = {};
    const ok = pattern.every((segment, i) => {
      if (!segment.startsWith(':')) return segment === parts[i];
      try { params[segment.slice(1)] = decodeURIComponent(parts[i]); return true; } catch { return false; }
    });
    if (ok) return { route, params };
  }
  return null;
}

export const withQuery = (path, query) => {
  const qs = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();
  return qs ? `${path}?${qs}` : path;
};
