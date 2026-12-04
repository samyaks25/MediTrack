import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { InventoryProvider } from './context/InventoryContext';
import { MainLayout } from './components/MainLayout';
import { DashboardPage } from './pages/DashboardPage';
import { InventoryPage } from './pages/InventoryPage';
import { AddMedicinePage } from './pages/AddMedicinePage';
import { StockManagementPage } from './pages/StockManagementPage';
import { ExpiryTrackingPage } from './pages/ExpiryTrackingPage';
import { FEFOManagementPage } from './pages/FEFOManagementPage';
import { ReportsPage } from './pages/ReportsPage';

export default function App() {
  return (
    <InventoryProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<MainLayout />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/add-medicine" element={<AddMedicinePage />} />
            <Route path="/stock-management" element={<StockManagementPage />} />
            <Route path="/expiry-tracking" element={<ExpiryTrackingPage />} />
            <Route path="/fefo-management" element={<FEFOManagementPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </InventoryProvider>
  );
}
