const TOKEN_STORAGE_KEY = 'ruang_baca_admin_token';

export function getAdminToken() {
  return window.localStorage.getItem(TOKEN_STORAGE_KEY) || '';
}

export function setAdminToken(token) {
  window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearAdminToken() {
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
}

export function authFetch(url, options = {}) {
  const token = getAdminToken();
  const headers = {
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return fetch(url, {
    ...options,
    headers,
  });
}
