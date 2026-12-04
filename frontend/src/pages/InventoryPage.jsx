import React, { useMemo, useState } from 'react';
import { Eye, PackageMinus, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import {
  formatCurrency,
  formatDate,
  getDaysUntilExpiry,
  getExpiryStatus,
  getStockStatus,
} from '../utils/medicineUtils';
import { StatusBadge } from '../components/StatusBadge';

const PAGE_SIZE = 10;

const FILTERS = [
  { id: 'all', label: 'All Batches' },
  { id: 'healthy', label: 'In Stock' },
  { id: 'low', label: 'Low Stock' },
  { id: 'critical', label: 'Out of Stock' },
  { id: 'near-expiry', label: 'Near Expiry (≤30d)' },
  { id: 'expired', label: 'Expired' },
];

export function InventoryPage() {
  const { medicines, openModal } = useInventory();
  const [searchTerm, setSearchTerm] = useState('');
  const [sortOption, setSortOption] = useState('expiryDate-asc');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);

  const filtered = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    const list = medicines.filter((med) => {
      if (query) {
        const match =
          String(med.id).includes(query) ||
          med.name.toLowerCase().includes(query) ||
          med.batchNo.toLowerCase().includes(query);
        if (!match) return false;
      }

      const days = getDaysUntilExpiry(med.expiryDate);
      if (statusFilter === 'healthy') return med.quantity > med.minStock;
      if (statusFilter === 'low') return med.quantity > 0 && med.quantity <= med.minStock;
      if (statusFilter === 'critical') return med.quantity === 0;
      if (statusFilter === 'near-expiry') return days !== null && days >= 0 && days <= 30;
      if (statusFilter === 'expired') return days !== null && days < 0;
      return true;
    });

    const [key, dir] = sortOption.split('-');
    return [...list].sort((a, b) => {
      let aVal = a[key];
      let bVal = b[key];
      if (key === 'name') {
        aVal = aVal.toLowerCase();
        bVal = bVal.toLowerCase();
      }
      if (aVal < bVal) return dir === 'asc' ? -1 : 1;
      if (aVal > bVal) return dir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [medicines, searchTerm, sortOption, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pageData = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div>
      <div className="page-header-row">
        <div>
          <div className="page-kicker">Registry</div>
          <h1 className="page-heading">Medicine Inventory</h1>
          <p className="page-subtitle">
            Search, filter, and inspect every medicine batch, stock threshold, and shelf-life status.
          </p>
        </div>
        <div className="page-header-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => openModal('add')}
          >
            <Plus size={16} />
            Add Medicine
          </button>
        </div>
      </div>

      <div className="filter-bar">
        <div className="search-field">
          <Search size={16} />
          <input
            type="text"
            className="input-control"
            placeholder="Search by medicine ID, name, or batch..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>

        <div className="filter-controls">
          <select
            className="select-control"
            style={{ width: 'auto', minWidth: 220 }}
            value={sortOption}
            onChange={(e) => {
              setSortOption(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="expiryDate-asc">Sort: Expiry Date (Earliest)</option>
            <option value="expiryDate-desc">Sort: Expiry Date (Latest)</option>
            <option value="quantity-asc">Sort: Stock (Low to High)</option>
            <option value="quantity-desc">Sort: Stock (High to Low)</option>
            <option value="name-asc">Sort: Name (A–Z)</option>
          </select>
        </div>
      </div>

      <div className="filter-chips" role="tablist" aria-label="Filter inventory by status">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            className={`filter-chip ${statusFilter === f.id ? 'active' : ''}`}
            onClick={() => {
              setStatusFilter(f.id);
              setCurrentPage(1);
            }}
          >
            {f.label}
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
                <th>Min Stock</th>
                <th>Expiry Date</th>
                <th>Unit Price</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageData.length === 0 ? (
                <tr>
                  <td colSpan={9} className="empty-box">
                    No medicine records match the current filter.
                  </td>
                </tr>
              ) : (
                pageData.map((med) => {
                  const expiry = getExpiryStatus(med.expiryDate);
                  const stock = getStockStatus(med.quantity, med.minStock);
                  return (
                    <tr key={med.id}>
                      <td className="mono-cell">#{med.id}</td>
                      <td className="med-name-cell">{med.name}</td>
                      <td className="mono-cell">{med.batchNo}</td>
                      <td className="mono-cell">{med.quantity}</td>
                      <td className="mono-cell">{med.minStock}</td>
                      <td>{formatDate(med.expiryDate)}</td>
                      <td className="mono-cell">{formatCurrency(med.price)}</td>
                      <td>
                        <div className="status-stack">
                          <StatusBadge tone={expiry.tone}>{expiry.label}</StatusBadge>
                          <StatusBadge tone={stock.tone}>{stock.label}</StatusBadge>
                        </div>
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
                          <button
                            type="button"
                            className="icon-action-btn"
                            title="Edit Batch"
                            onClick={() => openModal('edit', med)}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-action-btn sage"
                            title="Issue Medicine"
                            disabled={med.quantity === 0}
                            onClick={() => openModal('issue', med)}
                          >
                            <PackageMinus size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-action-btn danger"
                            title="Delete Batch"
                            onClick={() => openModal('delete', med)}
                          >
                            <Trash2 size={15} />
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

      {filtered.length > PAGE_SIZE && (
        <div className="pagination-bar">
          <div className="pagination-info">
            Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of{' '}
            {filtered.length} batches
          </div>
          <div className="pagination-buttons">
            <button
              type="button"
              className="page-btn"
              disabled={safePage === 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            >
              Prev
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <button
                key={page}
                type="button"
                className={`page-btn ${page === safePage ? 'active' : ''}`}
                onClick={() => setCurrentPage(page)}
              >
                {page}
              </button>
            ))}
            <button
              type="button"
              className="page-btn"
              disabled={safePage === totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
