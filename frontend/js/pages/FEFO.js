class FEFOPage {
    constructor() {
        this.medicines = [];
        this.bindEvents();
    }

    bindEvents() {}

    async init() {
        await this.loadData();
    }

    async loadData() {
        try {
            const res = await window.api.getMedicines();
            this.medicines = await res.json();
            this.renderFEFO();
        } catch (error) {
            console.error('Failed to load FEFO data:', error);
            window.Toast.error('Failed to load FEFO data');
        }
    }

    renderFEFO() {
        const tbody = document.getElementById('fefoBody');
        if (!tbody) return;

        const now = new Date();
        now.setHours(0, 0, 0, 0);

        const validMeds = this.medicines.filter(m => {
            const exp = new Date(m.expiryDate);
            exp.setHours(0, 0, 0, 0);
            return exp >= now && m.quantity > 0;
        }).sort((a, b) => new Date(a.expiryDate) - new Date(b.expiryDate));

        if (validMeds.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="empty-state" style="padding: 3rem;">No valid medicines for FEFO issuance</td></tr>';
            return;
        }

        tbody.innerHTML = validMeds.map((med, index) => {
            const daysLeft = window.getDaysUntilExpiry(med.expiryDate);
            const priority = window.getFEFOPriority(daysLeft);
            return `
                <tr>
                    <td><span class="priority-badge ${priority.class}">#${index + 1} ${priority.label}</span></td>
                    <td>${med.name}</td>
                    <td>${med.batchNo}</td>
                    <td>${med.quantity}</td>
                    <td>${window.formatDate(med.expiryDate)}</td>
                    <td>${daysLeft} days</td>
                    <td>
                        <div class="action-btns">
                            <button class="action-btn issue" data-action="issue" data-id="${med.id}" title="Issue Medicine (FEFO)">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>
                            </button>
                            <button class="action-btn view" data-action="view" data-id="${med.id}" title="View Details">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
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
                } else if (action === 'issue' && window.InventoryPageInstance) {
                    window.InventoryPageInstance.issueMedicine(id);
                }
            });
        });
    }

    refresh() {
        this.loadData();
    }
}

window.FEFOPage = FEFOPage;