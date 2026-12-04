class StockPage {
    constructor() {
        this.medicines = [];
        this.currentTab = 'available';
        this.bindEvents();
    }

    bindEvents() {
        document.querySelectorAll('#page-stock .tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.switchTab(e.target.dataset.tab));
        });
    }

    async init() {
        await this.loadData();
    }

    async loadData() {
        try {
            const res = await window.api.getMedicines();
            this.medicines = await res.json();
            this.renderStats();
            this.renderCurrentTab();
        } catch (error) {
            console.error('Failed to load stock data:', error);
            window.Toast.error('Failed to load stock data');
        }
    }

    renderStats() {
        const container = document.getElementById('stockStatsGrid');
        if (!container) return;

        const totalItems = this.medicines.length;
        const totalStock = this.medicines.reduce((sum, m) => sum + m.quantity, 0);
        const inStock = this.medicines.filter(m => m.quantity > m.minStock).length;
        const lowStock = this.medicines.filter(m => m.quantity > 0 && m.quantity <= m.minStock).length;
        const outOfStock = this.medicines.filter(m => m.quantity === 0).length;
        const totalValue = this.medicines.reduce((sum, m) => sum + m.quantity * m.price, 0);

        const stats = [
            { label: 'Total Items', value: totalItems, icon: this.getIcon('box'), type: 'primary' },
            { label: 'Total Units', value: totalStock.toLocaleString(), icon: this.getIcon('package'), type: 'success' },
            { label: 'In Stock', value: inStock, icon: this.getIcon('check-circle'), type: 'success' },
            { label: 'Low Stock', value: lowStock, icon: this.getIcon('alert-triangle'), type: 'warning' },
            { label: 'Out of Stock', value: outOfStock, icon: this.getIcon('x-circle'), type: 'danger' },
            { label: 'Inventory Value', value: window.formatCurrency(totalValue), icon: this.getIcon('dollar-sign'), type: 'info' }
        ];

        container.innerHTML = stats.map(stat => `
            <div class="stat-card">
                <div class="stat-icon ${stat.type}">${stat.icon}</div>
                <div class="stat-content">
                    <div class="stat-value">${stat.value}</div>
                    <div class="stat-label">${stat.label}</div>
                </div>
            </div>
        `).join('');
    }

    switchTab(tab) {
        this.currentTab = tab;
        document.querySelectorAll('#page-stock .tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tab);
        });
        document.querySelectorAll('#page-stock .tab-panel').forEach(panel => {
            panel.classList.toggle('active', panel.id === `tab-${tab}`);
        });
        this.renderCurrentTab();
    }

    renderCurrentTab() {
        switch (this.currentTab) {
            case 'available': this.renderAvailable(); break;
            case 'low-stock': this.renderLowStock(); break;
            case 'critical': this.renderCritical(); break;
            case 'reorder': this.renderReorder(); break;
        }
    }

    renderAvailable() {
        const tbody = document.getElementById('availableStockBody');
        if (!tbody) return;

        const data = this.medicines.filter(m => m.quantity > 0);
        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="empty-state" style="padding: 3rem;">No medicines in stock</td></tr>';
            return;
        }

        tbody.innerHTML = data.map(med => {
            const stockStatus = window.getStockStatus(med.quantity, med.minStock);
            return `
                <tr>
                    <td>${med.id}</td>
                    <td>${med.name}</td>
                    <td>${med.batchNo}</td>
                    <td>${med.quantity}</td>
                    <td>${med.minStock}</td>
                    <td><span class="status-badge ${stockStatus.class}">${stockStatus.label}</span></td>
                    <td>
                        <div class="action-btns">
                            <button class="action-btn edit" data-action="edit" data-id="${med.id}" title="Edit">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                            </button>
                            <button class="action-btn issue" data-action="issue" data-id="${med.id}" title="Issue Medicine">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
                            </button>
                            <button class="action-btn stockin" data-action="stockin" data-id="${med.id}" title="Stock In">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        this.bindTableActions(tbody);
    }

    renderLowStock() {
        const tbody = document.getElementById('lowStockBody');
        if (!tbody) return;

        const data = this.medicines.filter(m => m.quantity > 0 && m.quantity <= m.minStock);
        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="empty-state" style="padding: 3rem;">No low stock medicines</td></tr>';
            return;
        }

        tbody.innerHTML = data.map(med => {
            const deficit = med.minStock - med.quantity;
            return `
                <tr>
                    <td>${med.id}</td>
                    <td>${med.name}</td>
                    <td>${med.batchNo}</td>
                    <td>${med.quantity}</td>
                    <td>${med.minStock}</td>
                    <td><span class="status-badge warning">${deficit}</span></td>
                    <td>
                        <div class="action-btns">
                            <button class="action-btn edit" data-action="edit" data-id="${med.id}" title="Edit">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                            </button>
                            <button class="action-btn issue" data-action="issue" data-id="${med.id}" title="Issue Medicine">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
                            </button>
                            <button class="action-btn stockin" data-action="stockin" data-id="${med.id}" title="Stock In">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        this.bindTableActions(tbody);
    }

    renderCritical() {
        const tbody = document.getElementById('criticalStockBody');
        if (!tbody) return;

        const data = this.medicines.filter(m => m.quantity === 0);
        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="empty-state" style="padding: 3rem;">No critical stock warnings</td></tr>';
            return;
        }

        tbody.innerHTML = data.map(med => `
            <tr>
                <td>${med.id}</td>
                <td>${med.name}</td>
                <td>${med.batchNo}</td>
                <td>0</td>
                <td>${med.minStock}</td>
                                <td><span class="status-badge danger">Out of Stock</span></td>
                                <td>
                                    <div class="action-btns">
                                        <button class="action-btn edit" data-action="edit" data-id="${med.id}" title="Edit">
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                                        </button>
                                        <button class="action-btn stockin" data-action="stockin" data-id="${med.id}" title="Stock In">
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                                        </button>
                                    </div>
                                </td>
            </tr>
        `).join('');

        this.bindTableActions(tbody);
    }

    renderReorder() {
        const tbody = document.getElementById('reorderBody');
        if (!tbody) return;

        const data = this.medicines.filter(m => m.quantity <= m.minStock);
        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="empty-state" style="padding: 3rem;">No reorder suggestions</td></tr>';
            return;
        }

        tbody.innerHTML = data.map(med => {
            const suggestedQty = Math.max(med.minStock * 3 - med.quantity, med.minStock * 2);
            const estCost = suggestedQty * med.price;
            return `
                <tr>
                    <td>${med.id}</td>
                    <td>${med.name}</td>
                    <td>${med.batchNo}</td>
                    <td>${med.quantity}</td>
                    <td>${suggestedQty}</td>
                    <td>${window.formatCurrency(estCost)}</td>
                    <td>
                        <div class="action-btns">
                            <button class="action-btn edit" data-action="edit" data-id="${med.id}" title="Edit">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                            </button>
                            <button class="action-btn stockin" data-action="stockin" data-id="${med.id}" title="Stock In">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        this.bindTableActions(tbody);
    }

    bindTableActions(tbody) {
        tbody.querySelectorAll('.action-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const action = btn.dataset.action;
                const id = parseInt(btn.dataset.id);
                if (action === 'edit' && window.InventoryPageInstance) {
                    window.InventoryPageInstance.editMedicine(id);
                    window.App?.navigateTo('inventory');
                } else if (action === 'issue' && window.InventoryPageInstance) {
                    window.InventoryPageInstance.issueMedicine(id);
                } else if (action === 'stockin' && window.InventoryPageInstance) {
                    window.InventoryPageInstance.stockInMedicine(id);
                }
            });
        });
    }

    getIcon(name) {
        const icons = {
            box: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>',
            package: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 7L9 18 4 13"></path><path d="M20 13L3 13 7 17"></path></svg>',
            'check-circle': '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>',
            'alert-triangle': '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>',
            'x-circle': '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>',
            'dollar-sign': '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>'
        };
        return icons[name] || icons.box;
    }

    refresh() {
        this.loadData();
    }
}

window.StockPage = StockPage;