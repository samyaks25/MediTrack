export function formatDate(dateStr) {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatCurrency(amount) {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) return '-';
  return `₹${Number(amount).toFixed(2)}`;
}

export function getDaysUntilExpiry(expiryDate) {
  if (!expiryDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(expiryDate);
  expiry.setHours(0, 0, 0, 0);
  return Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));
}

export function getExpiryStatus(expiryDate) {
  const days = getDaysUntilExpiry(expiryDate);
  if (days === null) return { label: 'Unknown', tone: 'neutral', category: 'unknown' };
  if (days < 0) return { label: `Expired ${Math.abs(days)}d ago`, tone: 'terracotta', category: 'expired' };
  if (days === 0) return { label: 'Expires today', tone: 'terracotta', category: 'near' };
  if (days <= 30) return { label: `${days}d left`, tone: 'amber', category: 'near' };
  if (days <= 60) return { label: `${days}d left`, tone: 'amber', category: 'mid60' };
  if (days <= 90) return { label: `${days}d left`, tone: 'slate', category: 'mid90' };
  return { label: `${days}d left`, tone: 'sage', category: 'valid' };
}

export function getStockStatus(quantity, minStock) {
  if (quantity === 0) return { label: 'Out of Stock', tone: 'terracotta', key: 'critical' };
  if (quantity <= minStock) return { label: 'Low Stock', tone: 'amber', key: 'low' };
  return { label: 'In Stock', tone: 'sage', key: 'healthy' };
}

export function getFEFOPriority(daysUntilExpiry) {
  if (daysUntilExpiry === null) return { label: 'Unknown', tone: 'neutral' };
  if (daysUntilExpiry < 0) return { label: 'Expired', tone: 'terracotta' };
  if (daysUntilExpiry === 0) return { label: 'Critical', tone: 'terracotta' };
  if (daysUntilExpiry <= 7) return { label: 'High', tone: 'amber' };
  if (daysUntilExpiry <= 30) return { label: 'Medium', tone: 'slate' };
  return { label: 'Low', tone: 'sage' };
}

export function validateMedicineForm(formData, options = {}) {
  const errors = {};
  const isUpdate = options.isUpdate === true;
  const currentMedicineId = options.currentMedicineId || null;
  const allMedicines = options.allMedicines || [];

  const parsedId = formData.id !== '' && formData.id !== undefined ? Number(formData.id) : null;

  if (isUpdate) {
    if (!parsedId || parsedId < 1) {
      errors.id = 'Medicine ID is required and must be positive';
    }
  } else if (parsedId !== null && parsedId < 1) {
    errors.id = 'Medicine ID must be positive';
  } else if (parsedId && allMedicines.some((m) => m.id === parsedId)) {
    errors.id = 'Medicine ID already exists';
  }

  if (!formData.name || !formData.name.trim()) {
    errors.name = 'Medicine name is required';
  } else if (formData.name.trim().length > 100) {
    errors.name = 'Medicine name must be 100 characters or less';
  }

  if (!formData.batchNo || !formData.batchNo.trim()) {
    errors.batchNo = 'Batch number is required';
  } else if (formData.batchNo.trim().length > 50) {
    errors.batchNo = 'Batch number must be 50 characters or less';
  } else if (formData.name && formData.name.trim()) {
    const duplicateBatch = allMedicines.find(
      (m) =>
        m.name.toLowerCase() === formData.name.trim().toLowerCase() &&
        m.batchNo.toLowerCase() === formData.batchNo.trim().toLowerCase() &&
        m.id !== currentMedicineId
    );
    if (duplicateBatch) {
      errors.batchNo = 'A batch with this number already exists for this medicine';
    }
  }

  if (formData.quantity === '' || formData.quantity === null || Number(formData.quantity) < 0) {
    errors.quantity = 'Quantity is required and cannot be negative';
  }

  if (formData.minStock === '' || formData.minStock === null || Number(formData.minStock) < 0) {
    errors.minStock = 'Minimum stock level is required and cannot be negative';
  }

  if (!formData.expiryDate) {
    errors.expiryDate = 'Expiry date is required';
  } else {
    const expiry = new Date(formData.expiryDate);
    expiry.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (expiry < today) {
      errors.expiryDate = 'Expiry date cannot be in the past';
    }
  }

  if (formData.price === '' || formData.price === null || Number(formData.price) < 0) {
    errors.price = 'Price is required and cannot be negative';
  }

  return errors;
}
