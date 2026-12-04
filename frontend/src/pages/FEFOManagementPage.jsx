import React, { useMemo, useState } from 'react';
import { Eye, Info, PackageMinus, Search } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { formatDate, getDaysUntilExpiry, getFEFOPriority } from '../utils/medicineUtils';
import { StatusBadge } from '../components/StatusBadge';

export function FEFOManagementPage() {
  const { medicines, openModal } = useInventory();
  const [searchTerm, setSearchTerm] = useState('');

  const queue = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return medicines
      .filter((med) => {
        const days = getDaysUntilExpiry(med.expiryDate);
        const isEligible = days !== null && days >= 0 && med.quantity > 0;
        if (!isEligible) return false;
        if (!q) return true;
        return (
          med.name.toLowerCase().includes(q) ||
          med.batchNo.toLowerCase().includes(q) ||
          String(med.id).includes(q)
        );
      })
      .sort((a, b) => new Date(a.expiryDate) - new Date(b.expiryDate));
  }, [medicines, searchTerm]);

  return (
    <div>
      <div className="page-header-row">
        <div>
          <div className="page-kicker">Dispensing Queue</div>
          <h1 className="page-heading">FEFO Management</h1>
          <p className="page-subtitle">
            First-Expired, First-Out dispensing order ensuring earliest-expiring stock is issued before newer batches.
          </p>
        </div>
      </div>

      <div className="fefo-banner">
        <div className="fefo-banner-icon">
          <Info size={18} />
        </div>
        <div>
          <h3>FEFO Dispensing Protocol</h3>
          <p>
            All active, non-expired batches with positive stock are ordered chronologically by expiration date.
            Issue from Rank #1 downwards to minimize pharmaceutical waste.
          </p>
        </div>
      </div>

      <div className="filter-bar">
        <div className="search-field">
          <Search size={16} />
          <input
            type="text"
            className="input-control"
            placeholder="Search dispensing queue..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
          {queue.length} eligible batch(es) in queue
        </div>
      </div>

      <div className="table-card">
        <div className="table-scroll">
          <table className="editorial-table">
            <thead>
              <tr>
                <th>Priority Rank</th>
                <th>Medicine Name</th>
                <th>Batch No.</th>
                <th>Available Qty</th>
                <th>Expiry Date</th>
                <th>Days to Expiry</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {queue.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-box">
                    No valid in-stock medicines available for FEFO issuance.
                  </td>
                </tr>
              ) : (
                queue.map((med, idx) => {
                  const daysLeft = getDaysUntilExpiry(med.expiryDate);
                  const priority = getFEFOPriority(daysLeft);
                  return (
                    <tr key={med.id}>
                      <td>
                        <StatusBadge tone={priority.tone}>
                          #{idx + 1} · {priority.label}
                        </StatusBadge>
                      </td>
                      <td className="med-name-cell">{med.name}</td>
                      <td className="mono-cell">{med.batchNo}</td>
                      <td className="mono-cell">{med.quantity}</td>
                      <td>{formatDate(med.expiryDate)}</td>
                      <td className="mono-cell">{daysLeft} days</td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => openModal('issue', med)}
                          >
                            <PackageMinus size={14} />
                            Issue
                          </button>
                          <button
                            type="button"
                            className="icon-action-btn"
                            title="View Details"
                            onClick={() => openModal('view', med)}
                          >
                            <Eye size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
