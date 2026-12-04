import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';

export function ToastContainer() {
  const { toasts, removeToast } = useInventory();

  if (toasts.length === 0) return null;

  const getIcon = (type) => {
    if (type === 'error') return <AlertCircle size={17} style={{ color: 'var(--status-terracotta-text)' }} />;
    if (type === 'warning') return <Info size={17} style={{ color: 'var(--status-amber-text)' }} />;
    return <CheckCircle2 size={17} style={{ color: 'var(--accent-sage)' }} />;
  };

  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast-card ${toast.type}`}>
          <div style={{ marginTop: 2 }}>{getIcon(toast.type)}</div>
          <div style={{ flex: 1 }}>
            <div className="toast-title">{toast.title}</div>
            <div className="toast-msg">{toast.message}</div>
          </div>
          <button
            type="button"
            className="icon-action-btn"
            style={{ width: 26, height: 26, border: 'none' }}
            aria-label="Dismiss notification"
            onClick={() => removeToast(toast.id)}
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
