class ExpiryPage {
    constructor() {
        this.medicines = [];
        this.currentTab = 'expired';
        this.bindEvents();
    }

    bindEvents() {
        document.querySelectorAll('#page-expiry .tab-btn').forEach(btn => {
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
            this.renderSummary();
            this.renderCurrentTab();
        } catch (error) {
            console.error('Failed to load expiry data:', error);
            window.Toast.error('Failed to load expiry data');
        }
    }

    renderSummary() {
        const container = document.getElementById('expirySummary');
        if (!container) return;

        const now = new Date();
        now.setHours(0, 0, 0, 0);

        const expired = this.medicines.filter(m => {
            const exp = new Date(m.expiryDate);
            exp.setHours(0, 0, 0, 0);
            return exp < now;
        }).length;

        const expiring30 = this.medicines.filter(m => {
            const exp = new Date(m.expiryDate);
            exp.setHours(0, 0, 0, 0);
            const diff = Math.ceil((exp - now) / (1000 * 60 * 60 * 24));
            return diff >= 0 && diff <= 30;
        }).length;

        const expiring60 = this.medicines.filter(m => {
            const exp = new Date(m.expiryDate);
            exp.setHours(0, 0, 0, 0);
            const diff = Math.ceil((exp - now) / (1000 * 60 * 60 * 24));
            return diff >= 31 && diff <= 60;
        }).length;

        const expiring90 = this.medicines.filter(m => {
            const exp = new Date(m.expiryDate);
            exp.setHours(0, 0, 0, 0);
            const diff = Math.ceil((exp - now) / (1000 * 60 * 60 * 24));
            return diff >= 61 && diff <= 90;
        }).length;

        const valid = this.medicines.filter(m => {
            const exp = new Date(m.expiryDate);
            exp.setHours(0, 0, 0, 0);
            const diff = Math.ceil((exp - now) / (1000 * 60 * 60 * 24));
            return diff > 90;
        }).length;

        const stats = [
            { label: 'Expired', value: expired, icon: this.getIcon('calendar-x'), type: 'expired' },
            { label: 'Expiring ≤30 Days', value: expiring30, icon: this.getIcon('alert-triangle'), type: 'danger' },
            { label: 'Expiring 31-60 Days', value: expiring60, icon: this.getIcon('clock'), type: 'warning' },
            { label: 'Expiring 61-90 Days', value: expiring90, icon: this.getIcon('calendar'), type: 'info' },
            { label: 'Valid Stock (>90 days)', value: valid, icon: this.getIcon('check-circle'), type: 'valid' }
        ];

        container.innerHTML = stats.map(stat => `
            <div class="expiry-stat ${stat.type}">
                <div class="expiry-stat-icon">${stat.icon}</div>
                <div class="expiry-stat-content">
                    <div class="expiry-stat-value">${stat.value}</div>
                    <div class="expiry-stat-label">${stat.label}</div>
                </div>
            </div>
        `).join('');
    }

    switchTab(tab) {
        this.currentTab = tab;
        document.querySelectorAll('#page-expiry .tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tab);
        });
        document.querySelectorAll('#page-expiry .tab-panel').forEach(panel => {
            panel.classList.toggle('active', panel.id === `tab-${tab}`);
        });
        this.renderCurrentTab();
    }

    renderCurrentTab() {
        switch (this.currentTab) {
            case 'expired': this.renderExpired(); break;
            case 'expiring-30': this.renderExpiring30(); break;
            case 'expiring-60': this.renderExpiring60(); break;
            case 'expiring-90': this.renderExpiring90(); break;
            case 'valid': this.renderValid(); break;
        }
    }

    renderExpired() {
        const tbody = document.getElementById('expiredBody');
        if (!tbody) return;

        const now = new Date();
        now.setHours(0, 0, 0, 0);

        const data = this.medicines.filter(m => {
            const exp = new Date(m.expiryDate);
            exp.setHours(0, 0, 0, 0);
            return exp < now;
        });

        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="empty-state" style="padding: 3rem;">No expired medicines</td></tr>';
            return;
        }

        tbody.innerHTML = data.map(med => {
            const daysExpired = Math.abs(window.getDaysUntilExpiry(med.expiryDate));
            return `
                <tr>
                    <td>${med.id}</td>
                    <td>${med.name}</td>
                    <td>${med.batchNo}</td>
                    <td>${med.quantity}</td>
                    <td>${window.formatDate(med.expiryDate)}</td>
                    <td><span class="status-badge danger">${daysExpired} days ago</span></td>
                    <td>
                        <div class="action-btns">
                            <button class="action-btn view" data-action="view" data-id="${med.id}" title="View">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                            </button>
                            <button class="action-btn delete" data-action="delete" data-id="${med.id}" title="Delete">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        this.bindTableActions(tbody);
    }

    renderExpiring30() {
        const tbody = document.getElementById('expiring30Body');
        if (!tbody) return;

        const now = new Date();
        now.setHours(0, 0, 0, 0);

        const data = this.medicines.filter(m => {
            const exp = new Date(m.expiryDate);
            exp.setHours(0, 0, 0, 0);
            const diff = Math.ceil((exp - now) / (1000 * 60 * 60 * 24));
            return diff >= 0 && diff <= 30;
        }).sort((a, b) => new Date(a.expiryDate) - new Date(b.expiryDate));

        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="empty-state" style="padding: 3rem;">No medicines expiring within 30 days</td></tr>';
            return;
        }

        tbody.innerHTML = data.map(med => {
            const daysLeft = window.getDaysUntilExpiry(med.expiryDate);
            const expiryStatus = window.getExpiryStatus(med.expiryDate);
            return `
                <tr>
                    <td>${med.id}</td>
                    <td>${med.name}</td>
                    <td>${med.batchNo}</td>
                    <td>${med.quantity}</td>
                    <td>${window.formatDate(med.expiryDate)}</td>
                    <td><span class="status-badge ${expiryStatus.class}">${daysLeft} days</span></td>
                    <td>
                        <div class="action-btns">
                            <button class="action-btn view" data-action="view" data-id="${med.id}" title="View">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                            </button>
                            <button class="action-btn issue" data-action="issue" data-id="${med.id}" title="Issue (FEFO)">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
                            </button>
                            <button class="action-btn edit" data-action="edit" data-id="${med.id}" title="Edit">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        this.bindTableActions(tbody);
    }

    renderExpiring60() {
        const tbody = document.getElementById('expiring60Body');
        if (!tbody) return;

        const now = new Date();
        now.setHours(0, 0, 0, 0);

        const data = this.medicines.filter(m => {
            const exp = new Date(m.expiryDate);
            exp.setHours(0, 0, 0, 0);
            const diff = Math.ceil((exp - now) / (1000 * 60 * 60 * 24));
            return diff >= 31 && diff <= 60;
        }).sort((a, b) => new Date(a.expiryDate) - new Date(b.expiryDate));

        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="empty-state" style="padding: 3rem;">No medicines expiring in 31-60 days</td></tr>';
            return;
        }

        tbody.innerHTML = data.map(med => {
            const daysLeft = window.getDaysUntilExpiry(med.expiryDate);
            const expiryStatus = window.getExpiryStatus(med.expiryDate);
            return `
                <tr>
                    <td>${med.id}</td>
                    <td>${med.name}</td>
                    <td>${med.batchNo}</td>
                    <td>${med.quantity}</td>
                    <td>${window.formatDate(med.expiryDate)}</td>
                    <td><span class="status-badge ${expiryStatus.class}">${daysLeft} days</span></td>
                    <td>
                        <div class="action-btns">
                            <button class="action-btn view" data-action="view" data-id="${med.id}" title="View">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                            </button>
                            <button class="action-btn issue" data-action="issue" data-id="${med.id}" title="Issue (FEFO)">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
                            </button>
                            <button class="action-btn edit" data-action="edit" data-id="${med.id}" title="Edit">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        this.bindTableActions(tbody);
    }

    renderExpiring90() {
        const tbody = document.getElementById('expiring90Body');
        if (!tbody) return;

        const now = new Date();
        now.setHours(0, 0, 0, 0);

        const data = this.medicines.filter(m => {
            const exp = new Date(m.expiryDate);
            exp.setHours(0, 0, 0, 0);
            const diff = Math.ceil((exp - now) / (1000 * 60 * 60 * 24));
            return diff >= 61 && diff <= 90;
        }).sort((a, b) => new Date(a.expiryDate) - new Date(b.expiryDate));

        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="empty-state" style="padding: 3rem;">No medicines expiring in 61-90 days</td></tr>';
            return;
        }

        tbody.innerHTML = data.map(med => {
            const daysLeft = window.getDaysUntilExpiry(med.expiryDate);
            const expiryStatus = window.getExpiryStatus(med.expiryDate);
            return `
                <tr>
                    <td>${med.id}</td>
                    <td>${med.name}</td>
                    <td>${med.batchNo}</td>
                    <td>${med.quantity}</td>
                    <td>${window.formatDate(med.expiryDate)}</td>
                    <td><span class="status-badge ${expiryStatus.class}">${daysLeft} days</span></td>
                    <td>
                        <div class="action-btns">
                            <button class="action-btn view" data-action="view" data-id="${med.id}" title="View">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                            </button>
                            <button class="action-btn edit" data-action="edit" data-id="${med.id}" title="Edit">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        this.bindTableActions(tbody);
    }

    renderValid() {
        const tbody = document.getElementById('validBody');
        if (!tbody) return;

        const now = new Date();
        now.setHours(0, 0, 0, 0);

        const data = this.medicines.filter(m => {
            const exp = new Date(m.expiryDate);
            exp.setHours(0, 0, 0, 0);
            const diff = Math.ceil((exp - now) / (1000 * 60 * 60 * 24));
            return diff > 90;
        }).sort((a, b) => new Date(a.expiryDate) - new Date(b.expiryDate));

        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="empty-state" style="padding: 3rem;">No valid medicines</td></tr>';
            return;
        }

        tbody.innerHTML = data.map(med => {
            const daysLeft = window.getDaysUntilExpiry(med.expiryDate);
            const expiryStatus = window.getExpiryStatus(med.expiryDate);
            return `
                <tr>
                    <td>${med.id}</td>
                    <td>${med.name}</td>
                    <td>${med.batchNo}</td>
                    <td>${med.quantity}</td>
                    <td>${window.formatDate(med.expiryDate)}</td>
                    <td><span class="status-badge ${expiryStatus.class}">${daysLeft} days</span></td>
                    <td>
                        <div class="action-btns">
                            <button class="action-btn view" data-action="view" data-id="${med.id}" title="View">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                            </button>
                            <button class="action-btn edit" data-action="edit" data-id="${med.id}" title="Edit">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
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
                if (action === 'view' && window.InventoryPageInstance) {
                    window.InventoryPageInstance.viewMedicine(id);
                } else if (action === 'edit' && window.InventoryPageInstance) {
                    window.InventoryPageInstance.editMedicine(id);
                    window.App?.navigateTo('inventory');
                } else if (action === 'issue' && window.InventoryPageInstance) {
                    window.InventoryPageInstance.issueMedicine(id);
                } else if (action === 'delete' && window.InventoryPageInstance) {
                    window.InventoryPageInstance.deleteMedicine(id);
                }
            });
        });
    }

    getIcon(name) {
        const icons = {
            'calendar-x': '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line><line x1="9" y1="9" x2="15" y2="15"></line><line x1="15" y1="9" x2="9" y2="15"></line></svg>',
            'alert-triangle': '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>',
            'clock': '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>',
            'calendar': '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>',
            'check-circle': '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>'
        };
        return icons[name] || icons['check-circle'];
    }

    refresh() {
        this.loadData();
    }
}

window.ExpiryPage = ExpiryPage;