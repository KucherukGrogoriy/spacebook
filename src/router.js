const routes = [
  { name: 'home', pattern: /^\/$/, keys: [] },
  { name: 'catalog', pattern: /^\/spaces\/?$/, keys: [] },
  { name: 'detail', pattern: /^\/spaces\/(\d+)\/?$/, keys: ['id'] },
  { name: 'booking', pattern: /^\/booking\/(\d+)\/([1-4])\/?$/, keys: ['id', 'step'] },
  { name: 'confirmation', pattern: /^\/confirmation\/(\d+)\/?$/, keys: ['id'] },
  { name: 'history', pattern: /^\/my-bookings\/?$/, keys: [] },
];

let onRoute = null;

export function matchRoute(pathname) {
  for (const route of routes) {
    const m = pathname.match(route.pattern);
    if (m) {
      const params = {};
      route.keys.forEach((k, i) => { params[k] = m[i + 1]; });
      return { name: route.name, params };
    }
  }
  return { name: 'notFound', params: {} };
}

export function navigate(path, { replace = false } = {}) {
  if (replace) history.replaceState(null, '', path);
  else history.pushState(null, '', path);
  handleLocation();
}

export function replace(path) {
  navigate(path, { replace: true });
}

function handleLocation() {
  const pathname = location.pathname || '/';
  const matched = matchRoute(pathname);
  if (onRoute) onRoute(matched, pathname);
}

function isModifiedClick(e) {
  return e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0;
}

function onClick(e) {
  if (e.defaultPrevented || isModifiedClick(e)) return;
  const link = e.target.closest('a[data-route]');
  if (!link) return;
  const href = link.getAttribute('href');
  if (!href || href.startsWith('http') || href.startsWith('//')) return;
  e.preventDefault();
  navigate(href);
}

export function startRouter(handler) {
  onRoute = handler;
  window.addEventListener('click', onClick);
  window.addEventListener('popstate', handleLocation);
  handleLocation();
}