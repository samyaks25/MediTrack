import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, isMockMode } from '../services/api';

const InventoryContext = createContext(null);

export function InventoryProvider({ children }) {
  const [medicines, setMedicines] = useState([]);
  const [alerts, setAlerts] = useState({ lowStock: 0, criticalStock: 0, expired: 0, nearExpiry: 0 });
  const [activities, setActivities] = useState([]);
  const [reports, setReports] = useState(null);
  const [fastMoving, setFastMoving] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState([]);

  // Shared modal states so any routed page can inspect, edit, issue, stock-in, or delete
  const [modalState, setModalState] = useState({ type: null, medicine: null });

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (message, type = 'success', title = '') => {
      const id = Date.now() + Math.random();
      const resolvedTitle =
        title || (type === 'error' ? 'Error' : type === 'warning' ? 'Notice' : 'Success');
      setToasts((prev) => [...prev, { id, message, type, title: resolvedTitle }]);
      setTimeout(() => removeToast(id), 4500);
    },
    [removeToast]
  );

  const refreshAll = useCallback(async () => {
    try {
      const [medsRes, alertsRes, actsRes, reportsRes, fastRes] = await Promise.all([
        api.getMedicines(),
        api.getAlerts(),
        api.getActivities(),
        api.getReports(),
        api.getFastMoving(),
      ]);

      const [medsData, alertsData, actsData, reportsData, fastData] = await Promise.all([
        medsRes.json(),
        alertsRes.json(),
        actsRes.json(),
        reportsRes.json(),
        fastRes.json(),
      ]);

      setMedicines(Array.isArray(medsData) ? medsData : []);
      setAlerts(alertsData || { lowStock: 0, criticalStock: 0, expired: 0, nearExpiry: 0 });
      setActivities(Array.isArray(actsData) ? actsData : []);
      setReports(reportsData || null);
      setFastMoving(Array.isArray(fastData) ? fastData : []);
    } catch (err) {
      console.error('Failed to sync MediTrack data:', err);
      addToast('Unable to refresh inventory records', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const openModal = useCallback((type, medicine = null) => {
    setModalState({ type, medicine });
  }, []);

  const closeModal = useCallback(() => {
    setModalState({ type: null, medicine: null });
  }, []);

  const createMedicine = useCallback(
    async (payload) => {
      const res = await api.createMedicine(payload);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to add medicine');
      }
      await refreshAll();
      addToast(`${data.name} (Batch ${data.batchNo}) added to inventory.`, 'success', 'Medicine Added');
      return data;
    },
    [refreshAll, addToast]
  );

  const updateMedicine = useCallback(
    async (id, payload) => {
      const res = await api.updateMedicine(id, payload);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to update medicine');
      }
      await refreshAll();
      addToast(`${data.name} record updated.`, 'success', 'Record Updated');
      return data;
    },
    [refreshAll, addToast]
  );

  const deleteMedicine = useCallback(
    async (medicine) => {
      const res = await api.deleteMedicine(medicine.id);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to delete medicine');
      }
      await refreshAll();
      addToast(`${medicine.name} (Batch ${medicine.batchNo}) removed.`, 'success', 'Record Deleted');
    },
    [refreshAll, addToast]
  );

  const issueMedicine = useCallback(
    async (medicine, quantity) => {
      const res = await api.issueMedicine(medicine.id, quantity);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Insufficient stock');
      }
      await refreshAll();
      addToast(
        `${quantity} unit(s) of ${medicine.name} issued from batch ${medicine.batchNo}.`,
        'success',
        'Stock Issued'
      );
      return data;
    },
    [refreshAll, addToast]
  );

  const stockInMedicine = useCallback(
    async (medicine, quantity) => {
      const res = await api.stockInMedicine(medicine.id, quantity);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to add stock');
      }
      await refreshAll();
      addToast(
        `${quantity} unit(s) added to ${medicine.name} (Batch ${medicine.batchNo}).`,
        'success',
        'Stock Replenished'
      );
      return data;
    },
    [refreshAll, addToast]
  );

  return (
    <InventoryContext.Provider
      value={{
        medicines,
        alerts,
        activities,
        reports,
        fastMoving,
        loading,
        mockMode: isMockMode(),
        toasts,
        addToast,
        removeToast,
        modalState,
        openModal,
        closeModal,
        refreshAll,
        createMedicine,
        updateMedicine,
        deleteMedicine,
        issueMedicine,
        stockInMedicine,
      }}
    >
      {children}
    </InventoryContext.Provider>
  );
}

export function useInventory() {
  const ctx = useContext(InventoryContext);
  if (!ctx) {
    throw new Error('useInventory must be used within an InventoryProvider');
  }
  return ctx;
}
