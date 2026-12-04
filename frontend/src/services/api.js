const API_BASE_URL = window.API_BASE_URL || 'http://localhost:8080/api';
const USE_MOCK = false;

async function apiRequest(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  const config = {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  };
  return fetch(url, config);
}

export const api = {
  getMedicines: () => apiRequest('/medicines'),
  getMedicine: (id) => apiRequest(`/medicines/${id}`),
  createMedicine: (data) => apiRequest('/medicines', { method: 'POST', body: JSON.stringify(data) }),
  updateMedicine: (id, data) => apiRequest(`/medicines/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteMedicine: (id) => apiRequest(`/medicines/${id}`, { method: 'DELETE' }),
  getAlerts: () => apiRequest('/alerts'),
  getReports: () => apiRequest('/reports'),
  issueMedicine: (id, quantity) => apiRequest('/issue', { method: 'POST', body: JSON.stringify({ id, quantity }) }),
  stockInMedicine: (id, quantity) => apiRequest('/stock-in', { method: 'POST', body: JSON.stringify({ id, quantity }) }),
  getActivities: () => apiRequest('/activities'),
  getFastMoving: () => apiRequest('/fast-moving'),
};

export function isMockMode() {
  return USE_MOCK;
}

