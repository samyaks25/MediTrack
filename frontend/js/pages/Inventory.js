class InventoryPage {
    constructor() {
        this.table = null;
        this.currentMedicine = null;
        this.initElements();
        this.bindEvents();
    }

    initElements() {
        this.searchInput = document.getElementById('inventorySearch');
        this.sortSelect = document.getElementById('sortSelect');
        this.addBtn = document.getElementById('addMedicineBtn');
        this.tableBody = document.getElementById('inventoryTableBody');
        this.pagination = document.getElementById('inventoryPagination');
    }

    bindEvents() {
        this.addBtn?.addEventListener('click', () => this.openAddModal());
    }

    async init() {
        this.table = new window.DataTable('inventoryTable', {
            searchId: 'inventorySearch',
            sortId: 'sortSelect',
            paginationId: 'inventoryPagination',
            pageSize: 10,
            renderRow: (med, index) => this.renderRow(med, index)
        });
        this.bindTableEvents();
        await this.loadData();
    }

    async loadData() {
        try {
            const res = await window.api.getMedicines();
            const medicines = await res.json();
            this.table.setData(medicines);
        } catch (error) {
            console.error('Failed to load medicines:', error);
            window.Toast.error('Failed to load medicine inventory');
        }
    }

    renderRow(med, index) {
        const expiryStatus = window.getExpiryStatus(med.expiryDate);
        const stockStatus = window.getStockStatus(med.quantity, med.minStock);

        return `
            <tr data-id="${med.id}">
                <td>${med.id}</td>
                <td>${med.name}</td>
                <td>${med.batchNo}</td>
                <td>${med.quantity}</td>
                <td>${med.minStock}</td>
                <td>${window.formatDate(med.expiryDate)}</td>
                <td>${window.formatCurrency(med.price)}</td>
                <td>
                    <span class="status-badge ${expiryStatus.class}">${expiryStatus.label}</span>
                    <span class="status-badge ${stockStatus.class}" style="margin-left: 4px;">${stockStatus.label}</span>
                </td>
                <td>
                    <div class="action-btns">
                        <button class="action-btn view" data-action="view" data-id="${med.id}" title="View Details">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                        </button>
                        <button class="action-btn edit" data-action="edit" data-id="${med.id}" title="Edit">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                        </button>
                        <button class="action-btn issue" data-action="issue" data-id="${med.id}" title="Issue Medicine" ${med.quantity === 0 ? 'disabled' : ''}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
                        </button>
                        <button class="action-btn delete" data-action="delete" data-id="${med.id}" title="Delete">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }

    openAddModal() {
        window.clearFormErrors('editMedicineForm');
        document.getElementById('editMedicineForm').reset();
        document.getElementById('editMedicineId').value = '';
        const expiryInput = document.getElementById('editExpiryDate');
        if (expiryInput) {
            const today = new Date().toISOString().split('T')[0];
            expiryInput.min = today;
        }
        window.Modal.open('editModal');
        document.querySelector('#editModal .modal-header h3').textContent = 'Add Medicine';
        document.querySelector('#editMedicineForm button[type="submit"]').textContent = 'Save Medicine';
        this.currentMedicine = null;
    }

    async editMedicine(id) {
        try {
            const res = await window.api.getMedicine(id);
            const med = await res.json();
            this.currentMedicine = med;
            window.clearFormErrors('editMedicineForm');
            window.setFormData('editMedicineForm', med);
            document.getElementById('editMedicineId').value = med.id;
            const expiryInput = document.getElementById('editExpiryDate');
            if (expiryInput) {
                const today = new Date().toISOString().split('T')[0];
                expiryInput.min = today;
            }
            window.Modal.open('editModal');
            document.querySelector('#editModal .modal-header h3').textContent = 'Edit Medicine';
            document.querySelector('#editMedicineForm button[type="submit"]').textContent = 'Update Medicine';
        } catch (error) {
            console.error('Failed to load medicine:', error);
            window.Toast.error('Failed to load medicine details');
        }
    }

    async viewMedicine(id) {
        try {
            const res = await window.api.getMedicine(id);
            const med = await res.json();
            const expiryStatus = window.getExpiryStatus(med.expiryDate);
            const stockStatus = window.getStockStatus(med.quantity, med.minStock);
            const daysLeft = window.getDaysUntilExpiry(med.expiryDate);

            const body = document.getElementById('viewModalBody');
            body.innerHTML = `
                <div class="view-detail">
                    <div class="view-field">
                        <span class="view-field-label">Medicine ID</span>
                        <span class="view-field-value">${med.id}</span>
                    </div>
                    <div class="view-field">
                        <span class="view-field-label">Medicine Name</span>
                        <span class="view-field-value">${med.name}</span>
                    </div>
                    <div class="view-field">
                        <span class="view-field-label">Batch Number</span>
                        <span class="view-field-value">${med.batchNo}</span>
                    </div>
                    <div class="view-field">
                        <span class="view-field-label">Quantity</span>
                        <span class="view-field-value">${med.quantity}</span>
                    </div>
                    <div class="view-field">
                        <span class="view-field-label">Minimum Stock</span>
                        <span class="view-field-value">${med.minStock}</span>
                    </div>
                    <div class="view-field">
                        <span class="view-field-label">Expiry Date</span>
                        <span class="view-field-value">${window.formatDate(med.expiryDate)} <span class="status-badge ${expiryStatus.class}">${expiryStatus.label}</span></span>
                    </div>
                    <div class="view-field">
                        <span class="view-field-label">Days to Expiry</span>
                        <span class="view-field-value">${daysLeft !== null ? daysLeft : 'N/A'}</span>
                    </div>
                    <div class="view-field">
                        <span class="view-field-label">Price</span>
                        <span class="view-field-value">${window.formatCurrency(med.price)}</span>
                    </div>
                    <div class="view-field">
                        <span class="view-field-label">Stock Status</span>
                        <span class="view-field-value"><span class="status-badge ${stockStatus.class}">${stockStatus.label}</span></span>
                    </div>
                    <div class="view-field">
                        <span class="view-field-label">Total Value</span>
                        <span class="view-field-value">${window.formatCurrency(med.quantity * med.price)}</span>
                    </div>
                </div>
            `;
            window.Modal.open('viewModal');
        } catch (error) {
            console.error('Failed to load medicine:', error);
            window.Toast.error('Failed to load medicine details');
        }
    }

    async issueMedicine(id) {
        try {
            const res = await window.api.getMedicine(id);
            const med = await res.json();
            this.currentMedicine = med;

            document.getElementById('issueMedicineId').value = med.id;
            document.getElementById('issueMedicineName').value = med.name;
            document.getElementById('issueBatchNo').value = med.batchNo;
            document.getElementById('issueAvailableQty').value = med.quantity;
            document.getElementById('issueQuantity').value = '';
            document.getElementById('issueQuantity').max = med.quantity;
            document.getElementById('issueQuantityError').textContent = '';

            window.Modal.open('issueModal');
        } catch (error) {
            console.error('Failed to load medicine:', error);
            window.Toast.error('Failed to load medicine details');
        }
    }

    async deleteMedicine(id) {
        try {
            const res = await window.api.getMedicine(id);
            const med = await res.json();
            this.currentMedicine = med;

            document.getElementById('deleteMedicineInfo').textContent = `${med.name} (Batch: ${med.batchNo}, ID: ${med.id})`;
            window.Modal.open('deleteModal');
        } catch (error) {
            console.error('Failed to load medicine:', error);
            window.Toast.error('Failed to load medicine details');
        }
    }

    async confirmDelete() {
        if (!this.currentMedicine) return;
        try {
            await window.api.deleteMedicine(this.currentMedicine.id);
            window.Toast.success('Medicine deleted successfully');
            window.Modal.close('deleteModal');
            this.loadData();
        } catch (error) {
            console.error('Failed to delete medicine:', error);
            window.Toast.error('Failed to delete medicine');
        }
    }

    async saveMedicine(event) {
        event.preventDefault();
        const formData = window.getFormData('editMedicineForm');
        const allMedicines = this.table?.getAllData ? this.table.getAllData() : [];
        const isUpdate = !!this.currentMedicine;
        const errors = window.validateMedicineForm(formData, {
            isUpdate,
            currentMedicineId: this.currentMedicine?.id || null,
            allMedicines
        });

        if (Object.keys(errors).length > 0) {
            window.showFormErrors(errors);
            return;
        }

        try {
            if (this.currentMedicine) {
                await window.api.updateMedicine(this.currentMedicine.id, formData);
                window.Toast.success('Medicine updated successfully');
            } else {
                await window.api.createMedicine(formData);
                window.Toast.success('Medicine added successfully');
            }
            window.Modal.close('editModal');
            this.loadData();
            this.refreshAllPages();
        } catch (error) {
            console.error('Failed to save medicine:', error);
            window.Toast.error('Failed to save medicine: ' + (error.message || 'Unknown error'));
        }
    }

    async issueMedicineConfirm(event) {
        event.preventDefault();
        const quantity = parseInt(document.getElementById('issueQuantity').value);
        if (!quantity || quantity < 1) {
            document.getElementById('issueQuantityError').textContent = 'Please enter a valid quantity';
            return;
        }
        if (quantity > this.currentMedicine.quantity) {
            document.getElementById('issueQuantityError').textContent = `Cannot issue more than available (${this.currentMedicine.quantity})`;
            return;
        }

        try {
            await window.api.issueMedicine(this.currentMedicine.id, quantity);
            window.Toast.success(`${quantity} unit(s) of ${this.currentMedicine.name} issued successfully`);
            window.Modal.close('issueModal');
            this.loadData();
            this.refreshAllPages();
        } catch (error) {
            console.error('Failed to issue medicine:', error);
            window.Toast.error('Failed to issue medicine: ' + (error.message || 'Insufficient stock'));
        }
    }

    async stockInMedicine(id) {
        try {
            const res = await window.api.getMedicine(id);
            const med = await res.json();
            this.currentMedicine = med;

            document.getElementById('stockInMedicineId').value = med.id;
            document.getElementById('stockInMedicineName').value = med.name;
            document.getElementById('stockInBatchNo').value = med.batchNo;
            document.getElementById('stockInAvailableQty').value = med.quantity;
            document.getElementById('stockInQuantity').value = '';
            document.getElementById('stockInQuantityError').textContent = '';

            window.Modal.open('stockInModal');
        } catch (error) {
            console.error('Failed to load medicine:', error);
            window.Toast.error('Failed to load medicine details');
        }
    }

    async stockInMedicineConfirm(event) {
        event.preventDefault();
        const quantity = parseInt(document.getElementById('stockInQuantity').value);
        if (!quantity || quantity < 1) {
            document.getElementById('stockInQuantityError').textContent = 'Please enter a valid quantity';
            return;
        }

        try {
            await window.api.stockInMedicine(this.currentMedicine.id, quantity);
            window.Toast.success(`${quantity} unit(s) of ${this.currentMedicine.name} added to stock`);
            window.Modal.close('stockInModal');
            this.loadData();
            this.refreshAllPages();
        } catch (error) {
            console.error('Failed to stock in medicine:', error);
            window.Toast.error('Failed to add stock: ' + (error.message || 'Unknown error'));
        }
    }

    refreshAllPages() {
        if (window.DashboardPageInstance) window.DashboardPageInstance.refresh();
        if (window.StockPageInstance) window.StockPageInstance.refresh();
        if (window.ExpiryPageInstance) window.ExpiryPageInstance.refresh();
        if (window.FEFOPageInstance) window.FEFOPageInstance.refresh();
        if (window.ReportsPageInstance) window.ReportsPageInstance.refresh();
    }

    handleActionClick(event) {
        const btn = event.target.closest('.action-btn');
        if (!btn) return;

        const action = btn.dataset.action;
        const id = parseInt(btn.dataset.id);

        switch (action) {
            case 'view': this.viewMedicine(id); break;
            case 'edit': this.editMedicine(id); break;
            case 'issue': this.issueMedicine(id); break;
            case 'delete': this.deleteMedicine(id); break;
        }
    }

    bindTableEvents() {
        this.table?.container?.addEventListener('click', (e) => this.handleActionClick(e));
    }

    refresh() {
        this.loadData();
    }
}

window.InventoryPage = InventoryPage;