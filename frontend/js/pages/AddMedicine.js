class AddMedicinePage {
    constructor() {
        this.form = document.getElementById('medicineForm');
        this.cancelBtn = document.getElementById('cancelBtn');
        this.resetBtn = document.getElementById('resetBtn');
        this.bindEvents();
    }

    bindEvents() {
        this.form?.addEventListener('submit', (e) => this.handleSubmit(e));
        this.cancelBtn?.addEventListener('click', () => this.handleCancel());
        this.resetBtn?.addEventListener('click', () => this.handleReset());

        this.form?.querySelectorAll('input').forEach(input => {
            input.addEventListener('input', () => {
                input.classList.remove('error');
                const errorEl = document.getElementById(`${input.id}Error`);
                if (errorEl) errorEl.textContent = '';
            });
        });

        const expiryInput = document.getElementById('expiryDate');
        if (expiryInput) {
            const today = new Date().toISOString().split('T')[0];
            expiryInput.min = today;
        }
    }

    async handleSubmit(event) {
        event.preventDefault();
        const formData = window.getFormData('medicineForm');
        const allMedicines = window.mockMedicinesData || [];
        const errors = window.validateMedicineForm(formData, {
            isUpdate: false,
            currentMedicineId: null,
            allMedicines
        });

        if (Object.keys(errors).length > 0) {
            window.showFormErrors(errors);
            return;
        }

        try {
            await window.api.createMedicine(formData);
            window.Toast.success('Medicine added successfully');
            this.handleReset();
            this.refreshAllPages();
        } catch (error) {
            console.error('Failed to add medicine:', error);
            window.Toast.error('Failed to add medicine: ' + (error.message || 'Unknown error'));
        }
    }

    handleCancel() {
        if (confirm('Discard changes and go back to inventory?')) {
            this.handleReset();
            window.App?.navigateTo('inventory');
        }
    }

    handleReset() {
        this.form?.reset();
        window.clearFormErrors('medicineForm');
        document.getElementById('medicineId').disabled = false;
        const expiryInput = document.getElementById('expiryDate');
        if (expiryInput) {
            const today = new Date().toISOString().split('T')[0];
            expiryInput.min = today;
        }
    }

    refreshAllPages() {
        if (window.InventoryPageInstance) window.InventoryPageInstance.refresh();
        if (window.DashboardPageInstance) window.DashboardPageInstance.refresh();
        if (window.StockPageInstance) window.StockPageInstance.refresh();
        if (window.ExpiryPageInstance) window.ExpiryPageInstance.refresh();
        if (window.FEFOPageInstance) window.FEFOPageInstance.refresh();
        if (window.ReportsPageInstance) window.ReportsPageInstance.refresh();
    }

    refresh() {}
}

window.AddMedicinePage = AddMedicinePage;