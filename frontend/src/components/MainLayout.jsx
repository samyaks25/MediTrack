import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  ArrowLeftRight,
  CalendarClock,
  FileBarChart2,
  LayoutDashboard,
  ListOrdered,
  Menu,
  Package,
  PlusCircle,
  Sparkles,
  X,
} from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { MedicineModals } from './MedicineModals';
import { ToastContainer } from './ToastContainer';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/inventory', label: 'Medicine Inventory', icon: Package },
  { to: '/add-medicine', label: 'Add Medicine', icon: PlusCircle },
  { to: '/stock-management', label: 'Stock Management', icon: ArrowLeftRight },
  { to: '/expiry-tracking', label: 'Expiry Tracking', icon: CalendarClock },
  { to: '/fefo-management', label: 'FEFO Management', icon: ListOrdered },
  { to: '/reports', label: 'Reports', icon: FileBarChart2 },
];

export function MainLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const { mockMode, medicines } = useInventory();

  const currentNav =
    NAV_ITEMS.find((item) => location.pathname === item.to) || NAV_ITEMS[0];

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'active' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <NavLink to="/dashboard" className="brand-link">
            <div className="brand-mark">
              <Sparkles size={18} />
            </div>
            <div>
              <span className="brand-name">MediTrack</span>
              <span className="brand-sub">Apothecary Registry</span>
            </div>
          </NavLink>
          <button
            type="button"
            className="sidebar-close-btn"
            aria-label="Close menu"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <div className="nav-section-label">Pharmacy Operations</div>
          <ul className="nav-list">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  className={({ isActive }) =>
                    `nav-item-link ${isActive ? 'active' : ''}`
                  }
                >
                  <Icon size={18} strokeWidth={1.9} />
                  <span>{label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-meta">
            <span>Active Batches</span>
            <strong>{medicines.length}</strong>
          </div>
          <div className="sidebar-meta">
            <span>Version</span>
            <span>v2.0 Editorial</span>
          </div>
        </div>
      </aside>

      <div className="main-workspace">
        <header className="top-header">
          <div className="header-left">
            <button
              type="button"
              className="mobile-menu-btn"
              aria-label="Open navigation menu"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={19} />
            </button>
            <nav className="breadcrumb" aria-label="Breadcrumb">
              <span>MediTrack</span>
              <span className="breadcrumb-sep">/</span>
              <span className="breadcrumb-current">{currentNav.label}</span>
            </nav>
          </div>

          <div className="header-right">
            {mockMode && (
              <div className="mock-pill" title="Using local in-memory mock pharmacy dataset">
                <span className="mock-dot" />
                <span>Mock Mode Active</span>
              </div>
            )}
            <div className="profile-chip">
              <div className="profile-avatar">AD</div>
              <span className="profile-label">Lead Pharmacist</span>
            </div>
          </div>
        </header>

        <main className="page-container">
          <Outlet />
        </main>
      </div>

      <MedicineModals />
      <ToastContainer />
    </div>
  );
}
