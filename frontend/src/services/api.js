const API_BASE_URL = window.API_BASE_URL || 'http://localhost:8080/api';
const USE_MOCK = !window.API_BASE_URL;

const initialMockMedicines = [
  { id: 101, name: 'Paracetamol', batchNo: 'B1001', quantity: 150, minStock: 20, expiryDate: '2027-06-15', price: 25.5 },
  { id: 102, name: 'Amoxicillin', batchNo: 'B1002', quantity: 45, minStock: 30, expiryDate: '2026-12-20', price: 85.0 },
  { id: 103, name: 'Ibuprofen', batchNo: 'B1003', quantity: 200, minStock: 25, expiryDate: '2027-03-10', price: 32.0 },
  { id: 104, name: 'Cetirizine', batchNo: 'B1004', quantity: 12, minStock: 15, expiryDate: '2027-08-22', price: 18.5 },
  { id: 105, name: 'Metformin', batchNo: 'B1005', quantity: 80, minStock: 20, expiryDate: '2026-11-30', price: 45.0 },
  { id: 106, name: 'Omeprazole', batchNo: 'B1006', quantity: 60, minStock: 10, expiryDate: '2027-05-18', price: 55.0 },
  { id: 107, name: 'Azithromycin', batchNo: 'B1007', quantity: 8, minStock: 12, expiryDate: '2026-12-05', price: 120.0 },
  { id: 108, name: 'Diclofenac', batchNo: 'B1008', quantity: 95, minStock: 15, expiryDate: '2027-02-28', price: 28.0 },
  { id: 109, name: 'Pantoprazole', batchNo: 'B1009', quantity: 35, minStock: 20, expiryDate: '2027-09-12', price: 42.0 },
  { id: 110, name: 'Levocetirizine', batchNo: 'B1010', quantity: 0, minStock: 10, expiryDate: '2026-10-15', price: 22.0 },
  { id: 111, name: 'Cefixime', batchNo: 'B1011', quantity: 28, minStock: 25, expiryDate: '2027-01-20', price: 95.0 },
  { id: 112, name: 'Montelukast', batchNo: 'B1012', quantity: 55, minStock: 15, expiryDate: '2027-04-10', price: 65.0 },
];

const mockData = [...initialMockMedicines];
let mockIdCounter = 113;

const mockActivities = [
  { id: 1, type: 'added', medicine: 'Paracetamol', batch: 'B1001', qty: 50, time: '2026-12-03T10:30:00' },
  { id: 2, type: 'issued', medicine: 'Amoxicillin', batch: 'B1002', qty: 10, time: '2026-12-03T11:15:00' },
  { id: 3, type: 'updated', medicine: 'Ibuprofen', batch: 'B1003', qty: 25, time: '2026-12-03T14:20:00' },
  { id: 4, type: 'expired', medicine: 'Cetirizine', batch: 'B1004', qty: 0, time: '2026-12-02T09:00:00' },
  { id: 5, type: 'added', medicine: 'Metformin', batch: 'B1005', qty: 30, time: '2026-12-02T16:45:00' },
];

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function createErrorResponse(message, status = 400) {
  return {
    ok: false,
    status,
    json: () => Promise.resolve({ message }),
  };
}

function getStartOfToday() {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now;
}

function getDiffDays(expiryDate) {
  const today = getStartOfToday();
  const exp = new Date(expiryDate);
  exp.setHours(0, 0, 0, 0);
  return Math.ceil((exp - today) / (1000 * 60 * 60 * 24));
}

async function mockFetch(endpoint, options = {}) {
  await delay(180);
  const method = options.method || 'GET';
  const body = options.body ? JSON.parse(options.body) : null;

  if (endpoint === '/medicines' && method === 'GET') {
    return { ok: true, json: () => Promise.resolve(mockData.map((m) => ({ ...m }))) };
  }

  if (endpoint.startsWith('/medicines/') && method === 'GET') {
    const id = parseInt(endpoint.split('/')[2], 10);
    const med = mockData.find((m) => m.id === id);
    if (med) return { ok: true, json: () => Promise.resolve({ ...med }) };
    return createErrorResponse('Medicine not found', 404);
  }

  if (endpoint === '/medicines' && method === 'POST') {
    if (body.id && mockData.some((m) => m.id === body.id)) {
      return createErrorResponse('Medicine ID already exists');
    }

    if (
      mockData.some(
        (m) =>
          m.name.toLowerCase() === body.name.toLowerCase() &&
          m.batchNo.toLowerCase() === body.batchNo.toLowerCase()
      )
    ) {
      return createErrorResponse('A batch with this number already exists for this medicine');
    }

    const newMed = { ...body, id: body.id || mockIdCounter++ };
    mockData.push(newMed);
    mockActivities.unshift({
      id: Date.now(),
      type: 'added',
      medicine: newMed.name,
      batch: newMed.batchNo,
      qty: newMed.quantity,
      time: new Date().toISOString(),
    });
    return { ok: true, status: 201, json: () => Promise.resolve({ ...newMed }) };
  }

  if (endpoint.startsWith('/medicines/') && method === 'PUT') {
    const id = parseInt(endpoint.split('/')[2], 10);
    const idx = mockData.findIndex((m) => m.id === id);
    if (idx >= 0) {
      if (
        body.batchNo &&
        mockData.some(
          (m, i) =>
            i !== idx &&
            m.name.toLowerCase() === (body.name || mockData[idx].name).toLowerCase() &&
            m.batchNo.toLowerCase() === body.batchNo.toLowerCase()
        )
      ) {
        return createErrorResponse('A batch with this number already exists for this medicine');
      }

      mockData[idx] = { ...mockData[idx], ...body };
      mockActivities.unshift({
        id: Date.now(),
        type: 'updated',
        medicine: mockData[idx].name,
        batch: mockData[idx].batchNo,
        qty: body.quantity || 0,
        time: new Date().toISOString(),
      });
      return { ok: true, json: () => Promise.resolve({ ...mockData[idx] }) };
    }
    return createErrorResponse('Medicine not found', 404);
  }

  if (endpoint.startsWith('/medicines/') && method === 'DELETE') {
    const id = parseInt(endpoint.split('/')[2], 10);
    const idx = mockData.findIndex((m) => m.id === id);
    if (idx >= 0) {
      const deleted = mockData.splice(idx, 1)[0];
      mockActivities.unshift({
        id: Date.now(),
        type: 'deleted',
        medicine: deleted.name,
        batch: deleted.batchNo,
        qty: 0,
        time: new Date().toISOString(),
      });
      return { ok: true, json: () => Promise.resolve({ success: true }) };
    }
    return createErrorResponse('Medicine not found', 404);
  }

  if (endpoint === '/alerts' && method === 'GET') {
    const lowStock = mockData.filter((m) => m.quantity <= m.minStock && m.quantity > 0).length;
    const criticalStock = mockData.filter((m) => m.quantity === 0).length;
    const expired = mockData.filter((m) => getDiffDays(m.expiryDate) < 0).length;
    const nearExpiry = mockData.filter((m) => {
      const diff = getDiffDays(m.expiryDate);
      return diff >= 0 && diff <= 30;
    }).length;
    return { ok: true, json: () => Promise.resolve({ lowStock, criticalStock, expired, nearExpiry }) };
  }

  if (endpoint === '/reports' && method === 'GET') {
    const totalBatches = mockData.length;
    const totalStock = mockData.reduce((sum, m) => sum + m.quantity, 0);
    const totalValue = mockData.reduce((sum, m) => sum + m.quantity * m.price, 0);
    const lowStockItems = mockData.filter((m) => m.quantity <= m.minStock && m.quantity > 0);
    const expiredItems = mockData.filter((m) => getDiffDays(m.expiryDate) < 0);
    const nearExpiryItems = mockData.filter((m) => {
      const diff = getDiffDays(m.expiryDate);
      return diff >= 0 && diff <= 30;
    });
    return {
      ok: true,
      json: () =>
        Promise.resolve({
          totalBatches,
          totalStock,
          totalValue,
          lowStockCount: lowStockItems.length,
          expiredCount: expiredItems.length,
          nearExpiryCount: nearExpiryItems.length,
          lowStockItems,
          expiredItems,
          nearExpiryItems,
        }),
    };
  }

  if (endpoint === '/issue' && method === 'POST') {
    const { id, quantity } = body;
    const med = mockData.find((m) => m.id === id);
    if (med && quantity > 0 && med.quantity >= quantity) {
      med.quantity -= quantity;
      mockActivities.unshift({
        id: Date.now(),
        type: 'issued',
        medicine: med.name,
        batch: med.batchNo,
        qty: quantity,
        time: new Date().toISOString(),
      });
      return { ok: true, json: () => Promise.resolve({ ...med }) };
    }
    return createErrorResponse('Insufficient stock');
  }

  if (endpoint === '/stock-in' && method === 'POST') {
    const { id, quantity } = body;
    const med = mockData.find((m) => m.id === id);
    if (med && quantity > 0) {
      med.quantity += quantity;
      mockActivities.unshift({
        id: Date.now(),
        type: 'added',
        medicine: med.name,
        batch: med.batchNo,
        qty: quantity,
        time: new Date().toISOString(),
      });
      return { ok: true, json: () => Promise.resolve({ ...med }) };
    }
    return createErrorResponse('Invalid quantity');
  }

  return createErrorResponse('Not found', 404);
}

async function apiRequest(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  const config = {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  };

  if (USE_MOCK) {
    return mockFetch(endpoint, config);
  }

  return fetch(url, config);
}

async function getFastMovingMock() {
  await delay(180);
  const issuedActivities = mockActivities.filter((a) => a.type === 'issued');
  const agg = {};
  issuedActivities.forEach((a) => {
    const key = `${a.medicine}|${a.batch}`;
    if (!agg[key]) {
      agg[key] = { medicine: a.medicine, batch: a.batch, totalIssued: 0, issueCount: 0 };
    }
    agg[key].totalIssued += a.qty;
    agg[key].issueCount += 1;
  });
  const result = Object.values(agg)
    .map((v) => {
      const med = mockData.find((m) => m.name === v.medicine && m.batchNo === v.batch);
      return {
        id: med ? med.id : null,
        name: v.medicine,
        batchNo: v.batch,
        totalIssued: v.totalIssued,
        issueCount: v.issueCount,
        currentStock: med ? med.quantity : 0,
        minStock: med ? med.minStock : 0,
        price: med ? med.price : 0,
        status: med
          ? med.quantity === 0
            ? 'Out of Stock'
            : med.quantity <= med.minStock
              ? 'Low Stock'
              : 'In Stock'
          : 'Unknown',
      };
    })
    .sort((a, b) => b.totalIssued - a.totalIssued);
  return { ok: true, json: () => Promise.resolve(result) };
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
  getActivities: () =>
    USE_MOCK ? Promise.resolve({ ok: true, json: () => Promise.resolve([...mockActivities]) }) : apiRequest('/activities'),
  getFastMoving: () => (USE_MOCK ? getFastMovingMock() : apiRequest('/fast-moving')),
};

export function isMockMode() {
  return USE_MOCK;
}
