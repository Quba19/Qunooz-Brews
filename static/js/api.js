// HTTP + SSE API Client for THE COFFEE CORNER

const TOKEN_STORAGE_KEY = 'tcc_auth_token';

export function getAuthToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getAuthToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: 'same-origin',
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const msg = (data && data.error) || `Request failed (${response.status})`;
    throw new Error(msg);
  }
  return data;
}

export function subscribeOrderEvents(orderCode, onUpdate) {
  if (!orderCode || typeof EventSource === 'undefined') return () => {};
  const es = new EventSource(`/api/events/orders/${encodeURIComponent(orderCode)}`);
  es.onmessage = (evt) => {
    try {
      const order = JSON.parse(evt.data);
      onUpdate(order);
    } catch {
      // ignore malformed keepalive
    }
  };
  return () => es.close();
}
