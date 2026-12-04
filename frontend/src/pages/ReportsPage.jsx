import React, { useState } from 'react';
import { Download, FileText, Printer } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { formatCurrency, formatDate, getDaysUntilExpiry } from '../utils/medicineUtils';
import { StatusBadge } from '../components/StatusBadge';

const REPORT_TABS = [
  { id: 'low-stock', label: 'Low Stock Report' },
  { id: 'expired', label: 'Expired Medicine Report' },
  { id: 'near-expiry', label: 'Near Expiry Report' },
  { id: 'fast-moving', label: 'Fast-Moving Medicines' },
];

export function ReportsPage() {
  const { reports, fastMoving, medicines, addToast } = useInventory();
  const [activeTab, setActiveTab] = useState('low-stock');

  const summary = reports || {
    totalBatches: medicines.length,
    totalStock: medicines.reduce((s, m) => s + m.quantity, 0),
    totalValue: medicines.reduce((s, m) => s + m.quantity * m.price, 0),
    lowStockCount: 0,
    expiredCount: 0,
    nearExpiryCount: 0,
    lowStockItems: [],
    expiredItems: [],
    nearExpiryItems: [],
  };

  const healthyCount = Math.max(
    0,
    summary.totalBatches -
      summary.lowStockItems.length -
      summary.expiredItems.length -
      summary.nearExpiryItems.length
  );

  const chartSegments = [
    { label: 'Healthy Stock', value: healthyCount, color: '#2F5D50' },
    { label: 'Low Stock', value: summary.lowStockCount, color: '#D7A24E' },
    { label: 'Near Expiry', value: summary.nearExpiryCount, color: '#6E8F9B' },
    { label: 'Expired', value: summary.expiredCount, color: '#C86D5B' },
  ];

  const maxBar = Math.max(1, ...chartSegments.map((s) => s.value));
  const totalChart = Math.max(
    1,
    chartSegments.reduce((acc, s) => acc + s.value, 0)
  );

  const exportCsv = () => {
    let headers = [];
    let rows = [];

    if (activeTab === 'low-stock') {
      headers = ['ID', 'Name', 'Batch No', 'Current Stock', 'Min Stock', 'Deficit'];
      rows = summary.lowStockItems.map((m) => [
        m.id,
        m.name,
        m.batchNo,
        m.quantity,
        m.minStock,
        m.minStock - m.quantity,
      ]);
    } else if (activeTab === 'expired') {
      headers = ['ID', 'Name', 'Batch No', 'Quantity', 'Expiry Date', 'Days Expired'];
      rows = summary.expiredItems.map((m) => [
        m.id,
        m.name,
        m.batchNo,
        m.quantity,
        m.expiryDate,
        Math.abs(getDaysUntilExpiry(m.expiryDate)),
      ]);
    } else if (activeTab === 'near-expiry') {
      headers = ['ID', 'Name', 'Batch No', 'Quantity', 'Expiry Date', 'Days Left'];
      rows = summary.nearExpiryItems.map((m) => [
        m.id,
        m.name,
        m.batchNo,
        m.quantity,
        m.expiryDate,
        getDaysUntilExpiry(m.expiryDate),
      ]);
    } else {
      headers = ['ID', 'Name', 'Total Issued', 'Issue Count', 'Current Stock', 'Status'];
      rows = fastMoving.map((m) => [
        m.id || 'N/A',
        m.name,
        m.totalIssued,
        m.issueCount,
        m.currentStock,
        m.status,
      ]);
    }

    const csv = [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `meditrack-${activeTab}-report.csv`;
    link.click();
    URL.revokeObjectURL(url);
    addToast(`Exported ${activeTab} report as CSV.`, 'success', 'Report Exported');
  };

  return (
    <div>
      <div className="page-header-row">
        <div>
          <div className="page-kicker">Analytics &amp; Compliance</div>
          <h1 className="page-heading">Reports</h1>
          <p className="page-subtitle">
            Exportable inventory valuations, expiry compliance summaries, and fast-moving consumption analytics.
          </p>
        </div>
        <div className="page-header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => addToast('Comprehensive inventory report refreshed.', 'success', 'Report Generated')}
          >
            <FileText size={16} />
            Generate Report
          </button>
          <button type="button" className="btn btn-secondary" onClick={exportCsv}>
            <Download size={16} />
            Export CSV
          </button>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={16} />
            Print Report
          </button>
        </div>
      </div>

      <section className="report-summary-strip">
        <div className="summary-mini-card">
          <div className="summary-mini-value">{summary.totalBatches}</div>
          <div className="summary-mini-label">Total Batches</div>
        </div>
        <div className="summary-mini-card">
          <div className="summary-mini-value">{summary.totalStock.toLocaleString()}</div>
          <div className="summary-mini-label">Total Units</div>
        </div>
        <div className="summary-mini-card">
          <div className="summary-mini-value">{formatCurrency(summary.totalValue)}</div>
          <div className="summary-mini-label">Inventory Value</div>
        </div>
        <div className="summary-mini-card">
          <div className="summary-mini-value">{summary.lowStockCount}</div>
          <div className="summary-mini-label">Low Stock Items</div>
        </div>
        <div className="summary-mini-card">
          <div className="summary-mini-value">{summary.expiredCount}</div>
          <div className="summary-mini-label">Expired Batches</div>
        </div>
        <div className="summary-mini-card">
          <div className="summary-mini-value">{summary.nearExpiryCount}</div>
          <div className="summary-mini-label">Near Expiry</div>
        </div>
      </section>

      <section className="editorial-grid-2" style={{ marginBottom: '1.75rem' }}>
        <div className="editorial-card">
          <div className="editorial-card-header">
            <div>
              <h2 className="editorial-card-title">Inventory Breakdown</h2>
              <p className="editorial-card-subtitle">Batch count per operational category</p>
            </div>
          </div>
          <div className="editorial-card-body">
            <div className="chart-box">
              {chartSegments.map((seg) => (
                <div key={seg.label} className="bar-chart-row">
                  <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>{seg.label}</span>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${(seg.value / maxBar) * 100}%`,
                        background: seg.color,
                      }}
                    />
                  </div>
                  <strong style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                    {seg.value}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="editorial-card">
          <div className="editorial-card-header">
            <div>
              <h2 className="editorial-card-title">Status Composition</h2>
              <p className="editorial-card-subtitle">Share of batches by health state</p>
            </div>
          </div>
          <div className="editorial-card-body">
            <div className="donut-wrap">
              <svg width="164" height="164" viewBox="0 0 164 164" aria-label="Stock status chart">
                {(() => {
                  const r = 60;
                  const c = 2 * Math.PI * r;
                  let offset = 0;
                  return chartSegments.map((seg) => {
                    const frac = seg.value / totalChart;
                    const len = frac * c;
                    const el = (
                      <circle
                        key={seg.label}
                        cx="82"
                        cy="82"
                        r={r}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="22"
                        strokeDasharray={`${len} ${c - len}`}
                        strokeDashoffset={-offset}
                        transform="rotate(-90 82 82)"
                      />
                    );
                    offset += len;
                    return el;
                  });
                })()}
                <text
                  x="82"
                  y="78"
                  textAnchor="middle"
                  style={{ fontFamily: 'var(--font-serif)', fontSize: '28px', fill: 'var(--text-primary)' }}
                >
                  {summary.totalBatches}
                </text>
                <text
                  x="82"
                  y="98"
                  textAnchor="middle"
                  style={{ fontSize: '11px', fill: 'var(--text-muted)' }}
                >
                  Batches
                </text>
              </svg>

              <div className="donut-legend">
                {chartSegments.map((seg) => (
                  <div key={seg.label} className="legend-row">
                    <span className="legend-swatch" style={{ background: seg.color }} />
                    <span>
                      {seg.label}: <strong>{seg.value}</strong>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="editorial-card">
        <div className="editorial-card-header">
          <div>
            <h2 className="editorial-card-title">Detailed Reports</h2>
            <p className="editorial-card-subtitle">Inspect and export granular ledger views</p>
          </div>
        </div>
        <div className="editorial-card-body">
          <div className="tabs-bar" role="tablist">
            {REPORT_TABS.map((tab) => (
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

          <div className="table-scroll">
            {activeTab === 'low-stock' && (
              <table className="editorial-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Medicine</th>
                    <th>Batch No.</th>
                    <th>Current Stock</th>
                    <th>Min Stock</th>
                    <th>Deficit</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.lowStockItems.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="empty-box">No low stock items.</td>
                    </tr>
                  ) : (
                    summary.lowStockItems.map((m) => (
                      <tr key={m.id}>
                        <td className="mono-cell">#{m.id}</td>
                        <td className="med-name-cell">{m.name}</td>
                        <td className="mono-cell">{m.batchNo}</td>
                        <td className="mono-cell">{m.quantity}</td>
                        <td className="mono-cell">{m.minStock}</td>
                        <td>
                          <StatusBadge tone="amber">{m.minStock - m.quantity} short</StatusBadge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {activeTab === 'expired' && (
              <table className="editorial-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Medicine</th>
                    <th>Batch No.</th>
                    <th>Quantity</th>
                    <th>Expiry Date</th>
                    <th>Days Expired</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.expiredItems.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="empty-box">No expired medicines.</td>
                    </tr>
                  ) : (
                    summary.expiredItems.map((m) => (
                      <tr key={m.id}>
                        <td className="mono-cell">#{m.id}</td>
                        <td className="med-name-cell">{m.name}</td>
                        <td className="mono-cell">{m.batchNo}</td>
                        <td className="mono-cell">{m.quantity}</td>
                        <td>{formatDate(m.expiryDate)}</td>
                        <td>
                          <StatusBadge tone="terracotta">
                            {Math.abs(getDaysUntilExpiry(m.expiryDate))} days ago
                          </StatusBadge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {activeTab === 'near-expiry' && (
              <table className="editorial-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Medicine</th>
                    <th>Batch No.</th>
                    <th>Quantity</th>
                    <th>Expiry Date</th>
                    <th>Days Left</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.nearExpiryItems.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="empty-box">No near expiry medicines.</td>
                    </tr>
                  ) : (
                    summary.nearExpiryItems.map((m) => (
                      <tr key={m.id}>
                        <td className="mono-cell">#{m.id}</td>
                        <td className="med-name-cell">{m.name}</td>
                        <td className="mono-cell">{m.batchNo}</td>
                        <td className="mono-cell">{m.quantity}</td>
                        <td>{formatDate(m.expiryDate)}</td>
                        <td>
                          <StatusBadge tone="amber">
                            {getDaysUntilExpiry(m.expiryDate)} days
                          </StatusBadge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {activeTab === 'fast-moving' && (
              <table className="editorial-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Medicine</th>
                    <th>Total Issued</th>
                    <th>Issue Count</th>
                    <th>Current Stock</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {fastMoving.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="empty-box">
                        No issue history available for fast-moving report.
                      </td>
                    </tr>
                  ) : (
                    fastMoving.map((m, idx) => {
                      const tone =
                        m.status === 'In Stock'
                          ? 'sage'
                          : m.status === 'Low Stock'
                            ? 'amber'
                            : 'terracotta';
                      return (
                        <tr key={`${m.name}-${idx}`}>
                          <td className="mono-cell">{m.id ? `#${m.id}` : 'N/A'}</td>
                          <td className="med-name-cell">{m.name}</td>
                          <td className="mono-cell">{m.totalIssued}</td>
                          <td className="mono-cell">{m.issueCount}</td>
                          <td className="mono-cell">{m.currentStock}</td>
                          <td>
                            <StatusBadge tone={tone}>{m.status}</StatusBadge>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
