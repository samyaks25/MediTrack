import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import {
  formatCurrency,
  formatDate,
  getDaysUntilExpiry,
  getExpiryStatus,
  getStockStatus,
  validateMedicineForm,
} from '../utils/medicineUtils';
import { StatusBadge } from './StatusBadge';

export function MedicineModals() {
  const {
    medicines,
    modalState,
    closeModal,
    createMedicine,
    updateMedicine,
    deleteMedicine,
    issueMedicine,
    stockInMedicine,
    addToast,
  } = useInventory();

  const { type, medicine } = modalState;
  const [formValues, setFormValues] = useState({
    id: '',
    name: '',
    batchNo: '',
    quantity: '',
    minStock: '',
    expiryDate: '',
    price: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [qtyInput, setQtyInput] = useState('');
  const [qtyError, setQtyError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setFormErrors({});
    setQtyError('');
    setQtyInput('');

    if ((type === 'edit' || type === 'add') && medicine) {
      setFormValues({
        id: String(medicine.id),
        name: medicine.name,
        batchNo: medicine.batchNo,
        quantity: String(medicine.quantity),
        minStock: String(medicine.minStock),
        expiryDate: medicine.expiryDate,
        price: String(medicine.price),
      });
    } else if (type === 'add') {
      setFormValues({
        id: '',
        name: '',
        batchNo: '',
        quantity: '',
        minStock: '',
        expiryDate: '',
        price: '',
      });
    }
  }, [type, medicine]);

  useEffect(() => {
    if (!type) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [type, closeModal]);

  if (!type) return null;

  const todayStr = new Date().toISOString().split('T')[0];

  const handleFieldChange = (field, value) => {
    setFormValues((prev) => ({ ...prev, [field]: value }));
    if (formErrors[field]) {
      setFormErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const handleSaveForm = async (e) => {
    e.preventDefault();
    const isUpdate = type === 'edit' && Boolean(medicine);
    const payload = {
      id: formValues.id !== '' ? parseInt(formValues.id, 10) : undefined,
      name: formValues.name.trim(),
      batchNo: formValues.batchNo.trim(),
      quantity: formValues.quantity !== '' ? parseInt(formValues.quantity, 10) : '',
      minStock: formValues.minStock !== '' ? parseInt(formValues.minStock, 10) : '',
      expiryDate: formValues.expiryDate,
      price: formValues.price !== '' ? parseFloat(formValues.price) : '',
    };

    const errors = validateMedicineForm(payload, {
      isUpdate,
      currentMedicineId: medicine?.id || null,
      allMedicines: medicines,
    });

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      if (isUpdate) {
        await updateMedicine(medicine.id, payload);
      } else {
        await createMedicine(payload);
      }
      closeModal();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleIssueSubmit = async (e) => {
    e.preventDefault();
    const qty = parseInt(qtyInput, 10);
    if (!qty || qty < 1) {
      setQtyError('Please enter a valid quantity');
      return;
    }
    if (qty > medicine.quantity) {
      setQtyError(`Cannot issue more than available (${medicine.quantity})`);
      return;
    }

    setSubmitting(true);
    try {
      await issueMedicine(medicine, qty);
      closeModal();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStockInSubmit = async (e) => {
    e.preventDefault();
    const qty = parseInt(qtyInput, 10);
    if (!qty || qty < 1) {
      setQtyError('Please enter a valid quantity');
      return;
    }

    setSubmitting(true);
    try {
      await stockInMedicine(medicine, qty);
      closeModal();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    setSubmitting(true);
    try {
      await deleteMedicine(medicine);
      closeModal();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeModal();
      }}
    >
      {type === 'view' && medicine && (
        <div className="modal-panel">
          <div className="modal-header">
            <h3>{medicine.name}</h3>
            <button type="button" className="icon-action-btn" onClick={closeModal} aria-label="Close">
              <X size={16} />
            </button>
          </div>
          <div className="modal-body">
            {(() => {
              const expiry = getExpiryStatus(medicine.expiryDate);
              const stock = getStockStatus(medicine.quantity, medicine.minStock);
              const daysLeft = getDaysUntilExpiry(medicine.expiryDate);
              return (
                <div className="detail-grid">
                  <div className="detail-item">
                    <div className="detail-label">Medicine ID</div>
                    <div className="detail-value">#{medicine.id}</div>
                  </div>
                  <div className="detail-item">
                    <div className="detail-label">Batch Number</div>
                    <div className="detail-value">{medicine.batchNo}</div>
                  </div>
                  <div className="detail-item">
                    <div className="detail-label">Available Quantity</div>
                    <div className="detail-value">{medicine.quantity} units</div>
                  </div>
                  <div className="detail-item">
                    <div className="detail-label">Minimum Stock Level</div>
                    <div className="detail-value">{medicine.minStock} units</div>
                  </div>
                  <div className="detail-item">
                    <div className="detail-label">Expiry Date</div>
                    <div className="detail-value" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span>{formatDate(medicine.expiryDate)}</span>
                      <StatusBadge tone={expiry.tone}>{expiry.label}</StatusBadge>
                    </div>
                  </div>
                  <div className="detail-item">
                    <div className="detail-label">Days to Expiry</div>
                    <div className="detail-value">{daysLeft !== null ? `${daysLeft} days` : 'N/A'}</div>
                  </div>
                  <div className="detail-item">
                    <div className="detail-label">Unit Price</div>
                    <div className="detail-value">{formatCurrency(medicine.price)}</div>
                  </div>
                  <div className="detail-item">
                    <div className="detail-label">Total Batch Value</div>
                    <div className="detail-value">{formatCurrency(medicine.quantity * medicine.price)}</div>
                  </div>
                  <div className="detail-item" style={{ gridColumn: '1 / -1' }}>
                    <div className="detail-label">Stock Health</div>
                    <div className="detail-value" style={{ marginTop: 6 }}>
                      <StatusBadge tone={stock.tone}>{stock.label}</StatusBadge>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={closeModal}>
              Close
            </button>
          </div>
        </div>
      )}

      {(type === 'add' || type === 'edit') && (
        <div className="modal-panel">
          <div className="modal-header">
            <h3>{type === 'edit' ? 'Edit Medicine Batch' : 'Add Medicine Batch'}</h3>
            <button type="button" className="icon-action-btn" onClick={closeModal} aria-label="Close">
              <X size={16} />
            </button>
          </div>
          <form onSubmit={handleSaveForm}>
            <div className="modal-body">
              <div className="form-grid-2">
                {type === 'add' && (
                  <div className="form-field">
                    <label htmlFor="modal-id">Medicine ID (optional)</label>
                    <input
                      id="modal-id"
                      type="number"
                      min="1"
                      className={`input-control ${formErrors.id ? 'is-error' : ''}`}
                      value={formValues.id}
                      onChange={(e) => handleFieldChange('id', e.target.value)}
                      placeholder="Auto-assigned if blank"
                    />
                    <span className="field-error">{formErrors.id}</span>
                  </div>
                )}
                <div className="form-field">
                  <label htmlFor="modal-name">
                    Medicine Name <span className="req-star">*</span>
                  </label>
                  <input
                    id="modal-name"
                    type="text"
                    maxLength={100}
                    className={`input-control ${formErrors.name ? 'is-error' : ''}`}
                    value={formValues.name}
                    onChange={(e) => handleFieldChange('name', e.target.value)}
                  />
                  <span className="field-error">{formErrors.name}</span>
                </div>
                <div className="form-field">
                  <label htmlFor="modal-batch">
                    Batch Number <span className="req-star">*</span>
                  </label>
                  <input
                    id="modal-batch"
                    type="text"
                    maxLength={50}
                    className={`input-control ${formErrors.batchNo ? 'is-error' : ''}`}
                    value={formValues.batchNo}
                    onChange={(e) => handleFieldChange('batchNo', e.target.value)}
                  />
                  <span className="field-error">{formErrors.batchNo}</span>
                </div>
                <div className="form-field">
                  <label htmlFor="modal-qty">
                    Quantity <span className="req-star">*</span>
                  </label>
                  <input
                    id="modal-qty"
                    type="number"
                    min="0"
                    className={`input-control ${formErrors.quantity ? 'is-error' : ''}`}
                    value={formValues.quantity}
                    onChange={(e) => handleFieldChange('quantity', e.target.value)}
                  />
                  <span className="field-error">{formErrors.quantity}</span>
                </div>
                <div className="form-field">
                  <label htmlFor="modal-min">
                    Minimum Stock <span className="req-star">*</span>
                  </label>
                  <input
                    id="modal-min"
                    type="number"
                    min="0"
                    className={`input-control ${formErrors.minStock ? 'is-error' : ''}`}
                    value={formValues.minStock}
                    onChange={(e) => handleFieldChange('minStock', e.target.value)}
                  />
                  <span className="field-error">{formErrors.minStock}</span>
                </div>
                <div className="form-field">
                  <label htmlFor="modal-expiry">
                    Expiry Date <span className="req-star">*</span>
                  </label>
                  <input
                    id="modal-expiry"
                    type="date"
                    min={todayStr}
                    className={`input-control ${formErrors.expiryDate ? 'is-error' : ''}`}
                    value={formValues.expiryDate}
                    onChange={(e) => handleFieldChange('expiryDate', e.target.value)}
                  />
                  <span className="field-error">{formErrors.expiryDate}</span>
                </div>
                <div className="form-field">
                  <label htmlFor="modal-price">
                    Price (₹) <span className="req-star">*</span>
                  </label>
                  <input
                    id="modal-price"
                    type="number"
                    min="0"
                    step="0.01"
                    className={`input-control ${formErrors.price ? 'is-error' : ''}`}
                    value={formValues.price}
                    onChange={(e) => handleFieldChange('price', e.target.value)}
                  />
                  <span className="field-error">{formErrors.price}</span>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={closeModal}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Saving...' : type === 'edit' ? 'Update Medicine' : 'Save Medicine'}
              </button>
            </div>
          </form>
        </div>
      )}

      {type === 'issue' && medicine && (
        <div className="modal-panel sm">
          <div className="modal-header">
            <h3>Issue Medicine</h3>
            <button type="button" className="icon-action-btn" onClick={closeModal} aria-label="Close">
              <X size={16} />
            </button>
          </div>
          <form onSubmit={handleIssueSubmit}>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
              <div className="form-field">
                <label>Medicine & Batch</label>
                <input
                  type="text"
                  readOnly
                  className="input-control"
                  value={`${medicine.name} — Batch ${medicine.batchNo}`}
                />
              </div>
              <div className="form-field">
                <label>Available Stock</label>
                <input type="text" readOnly className="input-control" value={`${medicine.quantity} units`} />
              </div>
              <div className="form-field">
                <label htmlFor="issue-qty">
                  Quantity to Issue <span className="req-star">*</span>
                </label>
                <input
                  id="issue-qty"
                  type="number"
                  min="1"
                  max={medicine.quantity}
                  autoFocus
                  className={`input-control ${qtyError ? 'is-error' : ''}`}
                  value={qtyInput}
                  onChange={(e) => {
                    setQtyInput(e.target.value);
                    setQtyError('');
                  }}
                />
                <span className="field-error">{qtyError}</span>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={closeModal}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Issuing...' : 'Confirm Issue'}
              </button>
            </div>
          </form>
        </div>
      )}

      {type === 'stockin' && medicine && (
        <div className="modal-panel sm">
          <div className="modal-header">
            <h3>Stock In Replenishment</h3>
            <button type="button" className="icon-action-btn" onClick={closeModal} aria-label="Close">
              <X size={16} />
            </button>
          </div>
          <form onSubmit={handleStockInSubmit}>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
              <div className="form-field">
                <label>Medicine & Batch</label>
                <input
                  type="text"
                  readOnly
                  className="input-control"
                  value={`${medicine.name} — Batch ${medicine.batchNo}`}
                />
              </div>
              <div className="form-field">
                <label>Current Stock</label>
                <input type="text" readOnly className="input-control" value={`${medicine.quantity} units`} />
              </div>
              <div className="form-field">
                <label htmlFor="stockin-qty">
                  Quantity to Add <span className="req-star">*</span>
                </label>
                <input
                  id="stockin-qty"
                  type="number"
                  min="1"
                  autoFocus
                  className={`input-control ${qtyError ? 'is-error' : ''}`}
                  value={qtyInput}
                  onChange={(e) => {
                    setQtyInput(e.target.value);
                    setQtyError('');
                  }}
                />
                <span className="field-error">{qtyError}</span>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={closeModal}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Updating...' : 'Add Stock'}
              </button>
            </div>
          </form>
        </div>
      )}

      {type === 'delete' && medicine && (
        <div className="modal-panel sm">
          <div className="modal-header">
            <h3>Confirm Removal</h3>
            <button type="button" className="icon-action-btn" onClick={closeModal} aria-label="Close">
              <X size={16} />
            </button>
          </div>
          <div className="modal-body">
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              Are you sure you want to permanently remove this medicine batch from the pharmacy registry?
            </p>
            <div
              style={{
                marginTop: '1rem',
                padding: '0.875rem 1rem',
                borderRadius: 12,
                background: 'var(--bg-page)',
                border: '1px solid var(--border-warm)',
                fontWeight: 600,
              }}
            >
              {medicine.name} — Batch {medicine.batchNo} (ID #{medicine.id})
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={closeModal}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={submitting}
              onClick={handleDeleteConfirm}
            >
              {submitting ? 'Deleting...' : 'Delete Record'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
