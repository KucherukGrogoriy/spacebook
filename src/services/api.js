// HTTP-адаптер с ограниченным ретраем для GET.
// Повторяем только GET при сетевой ошибке или 5xx: не более 2 повторов (итого 3 попытки).
// POST и ответы 4xx не повторяем.

const MAX_RETRIES = 2;
const BASE_DELAY = 500; // мс, пауза перед 1-м повтором

let retryListener = null;
export function onRetry(listener) {
  retryListener = listener;
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function request(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const isGet = method === 'GET';
  const maxAttempts = isGet ? MAX_RETRIES + 1 : 1;

  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch('/api' + path, {
        ...options,
        headers: { 'Content-Type': 'application/json', ...options.headers }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const e = new Error(data.message || 'Ошибка сервера');
        e.status = res.status;
        throw e;
      }
      return data;
    } catch (err) {
      lastError = err;
      const status = err.status;
      const isClientError = status >= 400 && status < 500;
      if (isClientError) throw err; // 4xx — без повторов

      if (attempt < maxAttempts) {
        const delay = BASE_DELAY * Math.pow(2, attempt - 1); // 500, 1000
        if (retryListener) {
          retryListener({ attempt, maxAttempts, delay, path });
        }
        await sleep(delay);
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

export const api = {
  spaces: () => request('/spaces'),
  space: id => request('/spaces/' + id),
  services: () => request('/services'),
  tariffs: () => request('/tariffs'),
  meta: () => request('/meta'),
  bookings: (query = {}) => request('/bookings?' + new URLSearchParams(query)),
  booking: id => request('/bookings/' + id),
  createBooking: draft => request('/bookings', { method: 'POST', body: JSON.stringify(draft) })
};