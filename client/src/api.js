// Every call to the server goes through here.
const TOKEN_KEY = 'jajodia-token';

export const getToken = () => {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
};
export const setToken = (t) => {
  try { localStorage.setItem(TOKEN_KEY, t); } catch { /* storage blocked */ }
};
export const clearToken = () => {
  try { localStorage.removeItem(TOKEN_KEY); } catch { /* storage blocked */ }
};

async function request(method, url, body, { auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`/api${url}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  if (res.status === 401 && auth) {
    clearToken();
    window.dispatchEvent(new Event('jajodia-signed-out'));
    throw new Error('Please sign in again');
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new Error((data && data.error) || 'Request failed');
  return data;
}

export const api = {
  login: (password) => request('POST', '/login', { password }, { auth: false }),
  getData: () => request('GET', '/data'),
  putSettings: (s) => request('PUT', '/settings', s),
  createWorker: (name) => request('POST', '/workers', { name }),
  renameWorker: (id, name) => request('PATCH', `/workers/${id}`, { name }),
  deleteWorker: (id) => request('DELETE', `/workers/${id}`),
  putPluck: (worker, date, kg) => request('PUT', '/plucks', { worker, date, kg }),
  putWeek: (week, v) => request('PUT', `/week-accounts/${week}`, v),
  createMedicine: (m) => request('POST', '/medicines', m),
  deleteMedicine: (id) => request('DELETE', `/medicines/${id}`),
  createMachine: (m) => request('POST', '/machines', m),
  deleteMachine: (id) => request('DELETE', `/machines/${id}`),
};
