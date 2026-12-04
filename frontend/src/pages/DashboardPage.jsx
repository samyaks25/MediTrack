import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Box,
  CalendarX,
  Clock,
  Edit3,
  Layers,
  Plus,
  Trash2,
  Truck,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { formatDate } from '../utils/medicineUtils';
import { StatusBadge } from '../components/StatusBadge';

export function DashboardPage() {
  const { medicines, alerts, activities, loading } = useInventory();

  const totalBatches = medicines.length;
  const totalStock = medicines.reduce((sum, m) => sum + m.quantity, 0);

  const kpis = [
    {
      label: 'Total Batches',
      value: totalBatches,
      footnote: 'Active pharmacy SKUs',
      tone: 'sage',
      icon: Layers,
    },
    {
      label: 'Total Stock',
      value: totalStock.toLocaleString(),
      footnote: 'Units across all shelves',
      tone: 'sage',
      icon: Box,
    },
    {
      label: 'Low Stock',
      value: alerts.lowStock || 0,
      footnote: 'Below minimum threshold',
      tone: 'amber',
      icon: AlertTriangle,
    },
    {
      label: 'Critical Stock',
      value: alerts.criticalStock || 0,
      footnote: 'Zero units remaining',
      tone: 'terracotta',
      icon: AlertCircle,
    },
    {
      label: 'Expired',
      value: alerts.expired || 0,
      footnote: 'Requires quarantine',
      tone: 'terracotta',
      icon: CalendarX,
    },
    {
      label: 'Near Expiry',
      value: alerts.nearExpiry || 0,
      footnote: 'Expiring within 30 days',
      tone: 'slate',
      icon: Clock,
    },
  ];

  const activityMeta = {
    added: { label: 'Stock Added', tone: 'sage', icon: Plus },
    updated: { label: 'Record Updated', tone: 'slate', icon: Edit3 },
    issued: { label: 'Dispensed', tone: 'amber', icon: Truck },
    deleted: { label: 'Removed', tone: 'terracotta', icon: Trash2 },
    expired: { label: 'Expired Flag', tone: 'terracotta', icon: CalendarX },
  };

  const alertRows = [];
  if (alerts.criticalStock > 0) {
    alertRows.push({
      id: 'critical',
      title: 'Critical Stock Depletion',
      message: `${alerts.criticalStock} medicine batch(es) are completely out of stock. Immediate replenishment advised.`,
      badge: 'Critical',
      tone: 'terracotta',
      to: '/stock-management',
      actionLabel: 'Manage stock',
    });
  }
  if (alerts.expired > 0) {
    alertRows.push({
      id: 'expired',
      title: 'Expired Batches Detected',
      message: `${alerts.expired} medicine batch(es) have passed expiration and should be quarantined.`,
      badge: 'Expired',
      tone: 'terracotta',
      to: '/expiry-tracking',
      actionLabel: 'Review expiry',
    });
  }
  if (alerts.nearExpiry > 0) {
    alertRows.push({
      id: 'near-expiry',
      title: 'Near Expiry Window',
      message: `${alerts.nearExpiry} medicine batch(es) expire within 30 days. Prioritize via FEFO queue.`,
      badge: 'Near Expiry',
      tone: 'amber',
      to: '/fefo-management',
      actionLabel: 'Open FEFO',
    });
  }
  if (alerts.lowStock > 0) {
    alertRows.push({
      id: 'low-stock',
      title: 'Low Stock Threshold',
      message: `${alerts.lowStock} medicine(s) are operating below minimum stock levels.`,
      badge: 'Low Stock',
      tone: 'amber',
      to: '/stock-management',
      actionLabel: 'View reorders',
    });
  }

  return (
    <div>
      <div className="page-header-row">
        <div>
          <div className="page-kicker">Daily Overview</div>
          <h1 className="page-heading">Dashboard</h1>
          <p className="page-subtitle">
            A calm overview of active pharmacy stock, batch expiration horizons, and recent dispensing activity.
          </p>
        </div>
        <div className="page-header-actions">
          <Link to="/inventory" className="btn btn-secondary">
            View Inventory
          </Link>
          <Link to="/add-medicine" className="btn btn-primary">
            <Plus size={16} />
            Add Medicine
          </Link>
        </div>
      </div>

      <section className="kpi-grid" aria-label="Key inventory metrics">
        {kpis.map(({ label, value, footnote, tone, icon: Icon }) => (
          <article key={label} className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">{label}</span>
              <span className={`kpi-icon-badge ${tone}`}>
                <Icon size={17} strokeWidth={1.9} />
              </span>
            </div>
            <div>
              <div className="kpi-value">{loading ? '—' : value}</div>
              <div className="kpi-footnote">{footnote}</div>
            </div>
          </article>
        ))}
      </section>

      <section className="editorial-grid-2">
        <div className="editorial-card">
          <div className="editorial-card-header">
            <div>
              <h2 className="editorial-card-title">Recent Activity</h2>
              <p className="editorial-card-subtitle">Latest stock movements and batch updates</p>
            </div>
            <Link to="/reports" className="alert-editorial-link" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              Reports <ArrowUpRight size={14} />
            </Link>
          </div>
          <div className="editorial-card-body">
            {activities.length === 0 ? (
              <div className="empty-box">No recent pharmacy activity recorded yet.</div>
            ) : (
              <div className="editorial-list">
                {activities.slice(0, 8).map((act) => {
                  const meta = activityMeta[act.type] || activityMeta.updated;
                  const Icon = meta.icon;
                  return (
                    <div key={act.id} className="editorial-list-item">
                      <div className="editorial-list-left">
                        <span className={`list-icon-dot ${meta.tone}`}>
                          <Icon size={16} />
                        </span>
                        <div>
                          <div className="list-item-title">{act.medicine}</div>
                          <div className="list-item-meta">
                            Batch {act.batch}
                            {act.qty ? ` · ${act.qty} units` : ''}
                          </div>
                        </div>
                      </div>
                      <div className="list-item-right">
                        <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
                        <span className="list-item-time">{formatDate(act.time)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="editorial-card">
          <div className="editorial-card-header">
            <div>
              <h2 className="editorial-card-title">Alerts &amp; Warnings</h2>
              <p className="editorial-card-subtitle">Items requiring pharmacist attention</p>
            </div>
            <Link to="/expiry-tracking" className="alert-editorial-link" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              Expiry timeline <ArrowUpRight size={14} />
            </Link>
          </div>
          <div className="editorial-card-body">
            {alertRows.length === 0 ? (
              <div className="alert-editorial-card">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <StatusBadge tone="sage">Healthy</StatusBadge>
                    <strong style={{ fontSize: '0.9rem' }}>All Clear</strong>
                  </div>
                  <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
                    All medicine batches are adequately stocked and within valid shelf life.
                  </p>
                </div>
              </div>
            ) : (
              <div>
                {alertRows.map((alert) => (
                  <div key={alert.id} className="alert-editorial-card">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <StatusBadge tone={alert.tone}>{alert.badge}</StatusBadge>
                        <strong style={{ fontSize: '0.9rem' }}>{alert.title}</strong>
                      </div>
                      <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
                        {alert.message}
                      </p>
                    </div>
                    <Link to={alert.to} className="alert-editorial-link">
                      {alert.actionLabel} →
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
