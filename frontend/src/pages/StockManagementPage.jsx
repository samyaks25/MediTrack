import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  IndianRupee,
  Layers,
  PackageMinus,
  Pencil,
  Plus,
  Search,
  XCircle,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { formatCurrency, getStockStatus } from '../utils/medicineUtils';
import { StatusBadge } from '../components/StatusBadge';

const TABS = [
  { id: 'available', label: 'Available Stock' },
  { id: 'low-stock', label: 'Low Stock' },
  { id: 'critical', label: 'Critical Warnings' },
  { id: 'reorder', label: 'Reorder Suggestions' },
];

export function StockManagementPage() {
  const { medicines, openModal } = useInventory();
  const [activeTab, setActiveTab] = useState('available');
  const [searchTerm, setSearchTerm] = useState('');

  const stats = useMemo(() => {
    const totalItems = medicines.length;
    const totalUnits = medicines.reduce((sum, m) => sum + m.quantity, 0);
    const inStock = medicines.filter((m) => m.quantity > m.minStock).length;
    const lowStock = medicines.filter((m) => m.quantity > 0 && m.quantity <= m.minStock).length;
    const outOfStock = medicines.filter((m) => m.quantity === 0).length;
    const totalValue = medicines.reduce((sum, m) => sum + m.quantity * m.price, 0);

    return [
      { label: 'Total Items', value: totalItems, tone: 'sage', icon: Layers },
      { label: 'Total Units', value: totalUnits.toLocaleString(), tone: 'sage', icon: Box },
      { label: 'Healthy Stock', value: inStock, tone: 'sage', icon: CheckCircle2 },
      { label: 'Low Stock', value: lowStock, tone: 'amber', icon: AlertTriangle },
      { label: 'Out of Stock', value: outOfStock, tone: 'terracotta', icon: XCircle },
      { label: 'Inventory Value', value: formatCurrency(totalValue), tone: 'slate', icon: IndianRupee },
    ];
  }, [medicines]);

  const rows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch = (m) =>
      !q ||
      String(m.id).includes(q) ||
      m.name.toLowerCase().includes(q) ||
      m.batchNo.toLowerCase().includes(q);

    if (activeTab === 'available') {
      return medicines.filter((m) => m.quantity > 0 && matchesSearch(m));
    }
    if (activeTab === 'low-stock') {
      return medicines.filter((m) => m.quantity > 0 && m.quantity <= m.minStock && matchesSearch(m));
    }
    if (activeTab === 'critical') {
      return medicines.filter((m) => m.quantity === 0 && matchesSearch(m));
    }
    return medicines.filter((m) => m.quantity <= m.minStock && matchesSearch(m));
  }, [medicines, activeTab, searchTerm]);

  return (
    <div>
      <div className="page-header-row">
        <div>
          <div className="page-kicker">Replenishment &amp; Issuance</div>
          <h1 className="page-heading">Stock Management</h1>
          <p className="page-subtitle">
            Execute stock-in replenishments, stock-out dispensing, and review automated reorder quantities.
          </p>
        </div>
      </div>

      <section className="kpi-grid">
        {stats.map(({ label, value, tone, icon: Icon }) => (
          <article key={label} className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">{label}</span>
              <span className={`kpi-icon-badge ${tone}`}>
                <Icon size={17} />
              </span>
            </div>
            <div className="kpi-value" style={{ fontSize: label === 'Inventory Value' ? '2rem' : undefined }}>
              {value}
            </div>
          </article>
        ))}
      </section>

      <div className="filter-bar">
        <div className="search-field">
          <Search size={16} />
          <input
            type="text"
            className="input-control"
            placeholder="Filter stock records..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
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
                <th>Current Stock</th>
                {activeTab === 'reorder' ? (
                  <>
                    <th>Suggested Qty</th>
                    <th>Est. Cost</th>
                  </>
                ) : (
                  <>
                    <th>Min Stock</th>
                    <th>
                      {activeTab === 'low-stock'
                        ? 'Deficit'
                        : activeTab === 'critical'
                          ? 'Severity'
                          : 'Status'}
                    </th>
                  </>
                )}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-box">
                    No records in this stock category.
                  </td>
                </tr>
              ) : (
                rows.map((med) => {
                  const status = getStockStatus(med.quantity, med.minStock);
                  const deficit = Math.max(0, med.minStock - med.quantity);
                  const suggestedQty = Math.max(med.minStock * 3 - med.quantity, med.minStock * 2);
                  const estCost = suggestedQty * med.price;

                  return (
                    <tr key={med.id}>
                      <td className="mono-cell">#{med.id}</td>
                      <td className="med-name-cell">{med.name}</td>
                      <td className="mono-cell">{med.batchNo}</td>
                      <td className="mono-cell">{med.quantity}</td>

                      {activeTab === 'reorder' ? (
                        <>
                          <td className="mono-cell">+{suggestedQty}</td>
                          <td className="mono-cell">{formatCurrency(estCost)}</td>
                        </>
                      ) : (
                        <>
                          <td className="mono-cell">{med.minStock}</td>
                          <td>
                            {activeTab === 'low-stock' ? (
                              <StatusBadge tone="amber">{deficit} short</StatusBadge>
                            ) : activeTab === 'critical' ? (
                              <StatusBadge tone="terracotta">Out of Stock</StatusBadge>
                            ) : (
                              <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
                            )}
                          </td>
                        </>
                      )}

                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-action-btn sage"
                            title="Stock In (+)"
                            onClick={() => openModal('stockin', med)}
                          >
                            <Plus size={15} />
                          </button>
                          {med.quantity > 0 && (
                            <button
                              type="button"
                              className="icon-action-btn"
                              title="Issue Stock (-)"
                              onClick={() => openModal('issue', med)}
                            >
                              <PackageMinus size={15} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="icon-action-btn"
                            title="Edit Medicine"
                            onClick={() => openModal('edit', med)}
                          >
                            <Pencil size={15} />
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
