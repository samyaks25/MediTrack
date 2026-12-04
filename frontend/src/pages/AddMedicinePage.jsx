import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useInventory } from '../context/InventoryContext';
import { validateMedicineForm } from '../utils/medicineUtils';

const INITIAL_FORM = {
  id: '',
  name: '',
  batchNo: '',
  quantity: '',
  minStock: '',
  expiryDate: '',
  price: '',
};

export function AddMedicinePage() {
  const { medicines, createMedicine, addToast } = useInventory();
  const navigate = useNavigate();

  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const todayStr = new Date().toISOString().split('T')[0];

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const handleReset = () => {
    setForm(INITIAL_FORM);
    setErrors({});
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      id: form.id !== '' ? parseInt(form.id, 10) : undefined,
      name: form.name.trim(),
      batchNo: form.batchNo.trim(),
      quantity: form.quantity !== '' ? parseInt(form.quantity, 10) : '',
      minStock: form.minStock !== '' ? parseInt(form.minStock, 10) : '',
      expiryDate: form.expiryDate,
      price: form.price !== '' ? parseFloat(form.price) : '',
    };

    const validationErrors = validateMedicineForm(payload, {
      isUpdate: false,
      currentMedicineId: null,
      allMedicines: medicines,
    });

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      await createMedicine(payload);
      handleReset();
      navigate('/inventory');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="page-header-row">
        <div>
          <div className="page-kicker">Intake Form</div>
          <h1 className="page-heading">Add Medicine</h1>
          <p className="page-subtitle">
            Register a new medicine batch with stock thresholds, pricing, and verified expiration dates.
          </p>
        </div>
      </div>

      <div className="form-layout">
        <div className="editorial-card">
          <div className="editorial-card-header">
            <div>
              <h2 className="editorial-card-title">Batch Registration</h2>
              <p className="editorial-card-subtitle">Fields marked with * are required</p>
            </div>
          </div>
          <form className="editorial-card-body" onSubmit={handleSubmit} noValidate>
            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="add-id">Medicine ID</label>
                <input
                  id="add-id"
                  type="number"
                  min="1"
                  className={`input-control ${errors.id ? 'is-error' : ''}`}
                  value={form.id}
                  onChange={(e) => updateField('id', e.target.value)}
                  placeholder="Optional — auto-assigned if blank"
                />
                <span className="field-error">{errors.id}</span>
              </div>

              <div className="form-field">
                <label htmlFor="add-name">
                  Medicine Name <span className="req-star">*</span>
                </label>
                <input
                  id="add-name"
                  type="text"
                  maxLength={100}
                  className={`input-control ${errors.name ? 'is-error' : ''}`}
                  value={form.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  placeholder="e.g. Amoxicillin 500mg"
                />
                <span className="field-error">{errors.name}</span>
              </div>

              <div className="form-field">
                <label htmlFor="add-batch">
                  Batch Number <span className="req-star">*</span>
                </label>
                <input
                  id="add-batch"
                  type="text"
                  maxLength={50}
                  className={`input-control ${errors.batchNo ? 'is-error' : ''}`}
                  value={form.batchNo}
                  onChange={(e) => updateField('batchNo', e.target.value)}
                  placeholder="e.g. B1013"
                />
                <span className="field-error">{errors.batchNo}</span>
              </div>

              <div className="form-field">
                <label htmlFor="add-qty">
                  Opening Quantity <span className="req-star">*</span>
                </label>
                <input
                  id="add-qty"
                  type="number"
                  min="0"
                  className={`input-control ${errors.quantity ? 'is-error' : ''}`}
                  value={form.quantity}
                  onChange={(e) => updateField('quantity', e.target.value)}
                  placeholder="e.g. 120"
                />
                <span className="field-error">{errors.quantity}</span>
              </div>

              <div className="form-field">
                <label htmlFor="add-min">
                  Minimum Stock Level <span className="req-star">*</span>
                </label>
                <input
                  id="add-min"
                  type="number"
                  min="0"
                  className={`input-control ${errors.minStock ? 'is-error' : ''}`}
                  value={form.minStock}
                  onChange={(e) => updateField('minStock', e.target.value)}
                  placeholder="e.g. 25"
                />
                <span className="field-error">{errors.minStock}</span>
              </div>

              <div className="form-field">
                <label htmlFor="add-expiry">
                  Expiry Date <span className="req-star">*</span>
                </label>
                <input
                  id="add-expiry"
                  type="date"
                  min={todayStr}
                  className={`input-control ${errors.expiryDate ? 'is-error' : ''}`}
                  value={form.expiryDate}
                  onChange={(e) => updateField('expiryDate', e.target.value)}
                />
                <span className="field-error">{errors.expiryDate}</span>
              </div>

              <div className="form-field">
                <label htmlFor="add-price">
                  Unit Price (₹) <span className="req-star">*</span>
                </label>
                <input
                  id="add-price"
                  type="number"
                  min="0"
                  step="0.01"
                  className={`input-control ${errors.price ? 'is-error' : ''}`}
                  value={form.price}
                  onChange={(e) => updateField('price', e.target.value)}
                  placeholder="e.g. 48.00"
                />
                <span className="field-error">{errors.price}</span>
              </div>
            </div>

            <div className="form-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => navigate('/inventory')}
              >
                Cancel
              </button>
              <button type="button" className="btn btn-secondary" onClick={handleReset}>
                Reset
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Saving...' : 'Save Medicine'}
              </button>
            </div>
          </form>
        </div>

        <aside className="callout-panel">
          <h3>Intake Guidelines</h3>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Accurate batch registration powers automated FEFO dispensing and low-stock reorder warnings.
          </p>
          <ul className="callout-list">
            <li>Each batch number must be unique per medicine name.</li>
            <li>Expiry dates cannot be registered in the past.</li>
            <li>Minimum stock levels trigger low-stock alerts automatically when stock dips at or below the threshold.</li>
            <li>Newly added batches enter the FEFO queue immediately based on expiry date.</li>
          </ul>
        </aside>
      </div>
    </div>
  );
}
