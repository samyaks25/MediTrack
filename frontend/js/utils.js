window.formatDate = function(dateStr) {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

window.formatCurrency = function(amount) {
    if (amount === null || amount === undefined) return '-';
    return `₹${Number(amount).toFixed(2)}`;
};

window.getDaysUntilExpiry = function(expiryDate) {
    if (!expiryDate) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expiry = new Date(expiryDate);
    expiry.setHours(0, 0, 0, 0);
    const diff = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));
    return diff;
};

window.getExpiryStatus = function(expiryDate) {
    const days = window.getDaysUntilExpiry(expiryDate);
    if (days === null) return { label: 'Unknown', class: 'neutral' };
    if (days < 0) return { label: `Expired ${Math.abs(days)} days ago`, class: 'danger' };
    if (days === 0) return { label: 'Expires today', class: 'danger' };
    if (days <= 30) return { label: `${days} days left`, class: 'warning' };
    if (days <= 60) return { label: `${days} days left`, class: 'warning' };
    if (days <= 90) return { label: `${days} days left`, class: 'info' };
    return { label: `${days} days left`, class: 'success' };
};

window.getExpiryBucket = function(expiryDate) {
    const days = window.getDaysUntilExpiry(expiryDate);
    if (days === null) return 'unknown';
    if (days < 0) return 'expired';
    if (days === 0) return 'today';
    if (days <= 30) return '30';
    if (days <= 60) return '60';
    if (days <= 90) return '90';
    return 'valid';
};

window.getStockStatus = function(quantity, minStock) {
    if (quantity === 0) return { label: 'Out of Stock', class: 'danger' };
    if (quantity <= minStock) return { label: 'Low Stock', class: 'warning' };
    return { label: 'In Stock', class: 'success' };
};

window.getFEFOPriority = function(daysUntilExpiry) {
    if (daysUntilExpiry === null) return { label: 'Unknown', class: 'neutral' };
    if (daysUntilExpiry < 0) return { label: 'Expired', class: 'danger' };
    if (daysUntilExpiry === 0) return { label: 'Critical', class: 'danger' };
    if (daysUntilExpiry <= 7) return { label: 'High', class: 'warning' };
    if (daysUntilExpiry <= 30) return { label: 'Medium', class: 'info' };
    return { label: 'Low', class: 'success' };
};

window.createActionButtons = function(actions) {
    return actions.map(action => {
        const cls = `action-btn ${action.class || ''}`;
        const title = action.title || action.label;
        return `<button class="${cls}" data-action="${action.action}" data-id="${action.id}" title="${title}">${action.icon}</button>`;
    }).join('');
};

window.validateMedicineForm = function(formData, options = {}) {
    const errors = {};
    const isUpdate = options.isUpdate === true;
    const currentMedicineId = options.currentMedicineId || null;
    const allMedicines = options.allMedicines || [];

    // Medicine ID - required for update, optional for create (API auto-assigns)
    if (isUpdate) {
        if (!formData.id || formData.id < 1) {
            errors.id = 'Medicine ID is required and must be positive';
        }
    } else if (formData.id && formData.id < 1) {
        errors.id = 'Medicine ID must be positive';
    }

    if (!formData.name || !formData.name.trim()) {
        errors.name = 'Medicine name is required';
    } else if (formData.name.length > 100) {
        errors.name = 'Medicine name must be 100 characters or less';
    }

    if (!formData.batchNo || !formData.batchNo.trim()) {
        errors.batchNo = 'Batch number is required';
    } else if (formData.batchNo.length > 50) {
        errors.batchNo = 'Batch number must be 50 characters or less';
    } else {
        // Check for duplicate batch number for same medicine name
        const duplicateBatch = allMedicines.find(m => 
            m.name.toLowerCase() === formData.name.toLowerCase() && 
            m.batchNo === formData.batchNo &&
            (m.id !== currentMedicineId)
        );
        if (duplicateBatch) {
            errors.batchNo = 'A batch with this number already exists for this medicine';
        }
    }

    if (formData.quantity === '' || formData.quantity === null || formData.quantity < 0) {
        errors.quantity = 'Quantity is required and cannot be negative';
    }

    if (formData.minStock === '' || formData.minStock === null || formData.minStock < 0) {
        errors.minStock = 'Minimum stock level is required and cannot be negative';
    }

    if (!formData.expiryDate) {
        errors.expiryDate = 'Expiry date is required';
    } else {
        const expiry = new Date(formData.expiryDate);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (expiry < today) {
            errors.expiryDate = 'Expiry date cannot be in the past';
        }
    }

    if (formData.price === '' || formData.price === null || formData.price < 0) {
        errors.price = 'Price is required and cannot be negative';
    }

    return errors;
};

window.showFormErrors = function(errors) {
    Object.keys(errors).forEach(key => {
        const input = document.getElementById(key) || document.getElementById(`edit${key.charAt(0).toUpperCase() + key.slice(1)}`) || document.getElementById(`issue${key.charAt(0).toUpperCase() + key.slice(1)}`);
        const errorEl = document.getElementById(`${key}Error`) || document.getElementById(`edit${key.charAt(0).toUpperCase() + key.slice(1)}Error`) || document.getElementById(`issue${key.charAt(0).toUpperCase() + key.slice(1)}Error`);
        if (input) input.classList.add('error');
        if (errorEl) errorEl.textContent = errors[key];
    });
};

window.clearFormErrors = function(formId) {
    const form = document.getElementById(formId);
    if (!form) return;
    form.querySelectorAll('.error').forEach(el => el.classList.remove('error'));
    form.querySelectorAll('.error-message').forEach(el => el.textContent = '');
};

window.getFormData = function(formId) {
    const form = document.getElementById(formId);
    if (!form) return {};
    const formData = new FormData(form);
    const data = {};
    formData.forEach((value, key) => {
        if (key === 'quantity' || key === 'minStock' || key === 'id') {
            data[key] = parseInt(value) || 0;
        } else if (key === 'price') {
            data[key] = parseFloat(value) || 0;
        } else {
            data[key] = value;
        }
    });
    return data;
};

window.setFormData = function(formId, data) {
    const form = document.getElementById(formId);
    if (!form) return;
    Object.keys(data).forEach(key => {
        const input = form.querySelector(`[name="${key}"]`);
        if (input) {
            input.value = data[key] || '';
        }
    });
};

window.debounce = function(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
};

window.generateId = function() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
};