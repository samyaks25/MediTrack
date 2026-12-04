import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CalendarX,
  CheckCircle2,
  Clock,
  Eye,
  PackageMinus,
  Pencil,
  Trash2,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { formatDate, getDaysUntilExpiry, getExpiryStatus } from '../utils/medicineUtils';
import { StatusBadge } from '../components/StatusBadge';

const TABS = [
  { id: 'all', label: 'All Timeline' },
  { id: 'expired', label: 'Expired' },
  { id: 'expiring-30', label: 'Near Expiry (≤30d)' },
  { id: 'expiring-60', label: '31–60 Days' },
  { id: 'expiring-90', label: '61–90 Days' },
  { id: 'valid', label: 'Valid (>90d)' },
];

export function ExpiryTrackingPage() {
  const { medicines, openModal } = useInventory();
  const [activeTab, setActiveTab] = useState('all');

  const buckets = useMemo(() => {
    const expired = [];
    const exp30 = [];
    const exp60 = [];
    const exp90 = [];
    const valid = [];

    const sorted = [...medicines].sort(
      (a, b) => new Date(a.expiryDate) - new Date(b.expiryDate)
    );

    sorted.forEach((med) => {
      const days = getDaysUntilExpiry(med.expiryDate);
      if (days === null) return;
      if (days < 0) expired.push(med);
      else if (days <= 30) exp30.push(med);
      else if (days <= 60) exp60.push(med);
      else if (days <= 90) exp90.push(med);
      else valid.push(med);
    });

    return { all: sorted, expired, exp30, exp60, exp90, valid };
  }, [medicines]);

  const total = Math.max(1, medicines.length);

  const summaryCards = [
    { label: 'Expired', count: buckets.expired.length, tone: 'terracotta', icon: CalendarX },
    { label: 'Near Expiry (≤30d)', count: buckets.exp30.length, tone: 'amber', icon: AlertTriangle },
    { label: '31–60 Days', count: buckets.exp60.length, tone: 'amber', icon: Clock },
    { label: '61–90 Days', count: buckets.exp90.length, tone: 'slate', icon: Calendar },
    { label: 'Valid (>90d)', count: buckets.valid.length, tone: 'sage', icon: CheckCircle2 },
  ];

  const activeRows = useMemo(() => {
    if (activeTab === 'expired') return buckets.expired;
    if (activeTab === 'expiring-30') return buckets.exp30;
    if (activeTab === 'expiring-60') return buckets.exp60;
    if (activeTab === 'expiring-90') return buckets.exp90;
    if (activeTab === 'valid') return buckets.valid;
    return buckets.all;
  }, [buckets, activeTab]);

  return (
    <div>
      <div className="page-header-row">
        <div>
          <div className="page-kicker">Shelf-Life Horizon</div>
          <h1 className="page-heading">Expiry Tracking</h1>
          <p className="page-subtitle">
            Chronological monitoring of expired, near-expiry, and long-horizon valid pharmacy batches.
          </p>
        </div>
      </div>

      <section className="kpi-grid cols-5">
        {summaryCards.map(({ label, count, tone, icon: Icon }) => (
          <article key={label} className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">{label}</span>
              <span className={`kpi-icon-badge ${tone}`}>
                <Icon size={17} />
              </span>
            </div>
            <div className="kpi-value">{count}</div>
          </article>
        ))}
      </section>

      <div className="timeline-bar-wrap">
        <div className="timeline-bar-header">
          <strong>Batch Shelf-Life Distribution</strong>
          <span>{medicines.length} total monitored batches</span>
        </div>
        <div className="timeline-progress">
          <div
            className="timeline-seg-expired"
            style={{ width: `${(buckets.expired.length / total) * 100}%` }}
            title={`Expired: ${buckets.expired.length}`}
          />
          <div
            className="timeline-seg-near"
            style={{ width: `${((buckets.exp30.length + buckets.exp60.length) / total) * 100}%` }}
            title={`Near Expiry (0-60d): ${buckets.exp30.length + buckets.exp60.length}`}
          />
          <div
            className="timeline-seg-mid"
            style={{ width: `${(buckets.exp90.length / total) * 100}%` }}
            title={`61-90d: ${buckets.exp90.length}`}
          />
          <div
            className="timeline-seg-valid"
            style={{ width: `${(buckets.valid.length / total) * 100}%` }}
            title={`Valid (>90d): ${buckets.valid.length}`}
          />
        </div>
      </div>

      <div className="tabs-bar" role="tablist">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`tab-pill ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="table-card">
        <div className="table-scroll">
          <table className="editorial-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Medicine</th>
                <th>Batch No.</th>
                <th>Quantity</th>
                <th>Expiry Date</th>
                <th>Timeline Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {activeRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-box">
                    No batches fall into this expiry category.
                  </td>
                </tr>
              ) : (
                activeRows.map((med) => {
                  const days = getDaysUntilExpiry(med.expiryDate);
                  const status = getExpiryStatus(med.expiryDate);
                  return (
                    <tr key={med.id}>
                      <td className="mono-cell">#{med.id}</td>
                      <td className="med-name-cell">{med.name}</td>
                      <td className="mono-cell">{med.batchNo}</td>
                      <td className="mono-cell">{med.quantity}</td>
                      <td>{formatDate(med.expiryDate)}</td>
                      <td>
                        <StatusBadge tone={status.tone}>
                          {days < 0
                            ? `Expired ${Math.abs(days)} days ago`
                            : days === 0
                              ? 'Expires today'
                              : `${days} days remaining`}
                        </StatusBadge>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-action-btn"
                            title="View Details"
                            onClick={() => openModal('view', med)}
                          >
                            <Eye size={15} />
                          </button>
                          {days >= 0 && med.quantity > 0 && (
                            <button
                              type="button"
                              className="icon-action-btn sage"
                              title="Issue (FEFO)"
                              onClick={() => openModal('issue', med)}
                            >
                              <PackageMinus size={15} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="icon-action-btn"
                            title="Edit Batch"
                            onClick={() => openModal('edit', med)}
                          >
                            <Pencil size={15} />
                          </button>
                          {days < 0 && (
                            <button
                              type="button"
                              className="icon-action-btn danger"
                              title="Remove Expired Batch"
                              onClick={() => openModal('delete', med)}
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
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
